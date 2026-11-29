#!/usr/bin/env python3
"""Coletor do Globo do Clima.

Gera, na pasta indicada (padrão: diretório pai deste arquivo):
  estados.json   - todos os Estados/províncias do mundo (Natural Earth admin-1)
  agora.json     - 24 h de temperatura, condição, chuva e vento por célula + qualidade do ar
  previsao.json  - 48 h horárias e 9 dias de previsão por célula (carregado sob demanda)
  eventos.json   - catástrofes naturais e alertas oficiais em curso
  sistemas.json  - fenômenos climáticos e órgãos de monitoramento, ligados aos eventos
  espaco.json    - clima espacial (Kp, vento solar, raios X, escalas NOAA) e oval de auroras
  meta.json      - horário da coleta e situação de cada fonte

Fontes: MET Norway (previsão), Open-Meteo (qualidade do ar), INMET, NWS/NOAA, MeteoAlarm,
GDACS, NASA EONET, USGS, NOAA SWPC. Uso: python3 coletar.py [pasta_saida]
"""
import json, math, os, re, sys, time, unicodedata, gzip, io
import urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone, timedelta

OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = 'GloboDoClima/1.0 (painel educativo; claude.ai artifact)'
NOW = datetime.now(timezone.utc)
ISO = NOW.strftime('%Y-%m-%dT%H:%M:%SZ')
STATUS = {}

def log(*a):
    print(time.strftime('%H:%M:%S'), *a, flush=True)

def get(url, tries=3, timeout=60, ua=UA, raw=False):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': ua, 'Accept-Encoding': 'gzip', 'Accept': 'application/json,*/*'})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                b = r.read()
                if r.headers.get('Content-Encoding') == 'gzip':
                    b = gzip.decompress(b)
                return b if raw else json.loads(b.decode('utf-8'))
        except Exception as e:
            last = e
            time.sleep(1.5 * (i + 1))
    raise last

PT = {}
try:
    PT = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'paises_pt.json'), encoding='utf-8'))
except Exception:
    pass
def cpt(a2, fallback=''):
    return PT.get(a2 or '', fallback or a2 or '')

def norm(s):
    s = unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

def hav(a, b, c, d):
    p = math.pi / 180
    x = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 12742 * math.asin(min(1, math.sqrt(x)))

def dump(name, obj):
    path = os.path.join(OUT, name)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    log('gravado', name, round(os.path.getsize(path) / 1024), 'KB')

# ---------------------------------------------------------------- Estados
def load_states():
    from shapely.geometry import shape
    from shapely.strtree import STRtree
    cache = os.path.join('/tmp', 'ne_adm1.geojson')
    if not os.path.exists(cache) or os.path.getsize(cache) < 1e7:
        log('baixando limites estaduais (Natural Earth)…')
        b = get('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson', raw=True, timeout=180)
        open(cache, 'wb').write(b)
    d = json.load(open(cache, encoding='utf-8'))
    from timezonefinder import TimezoneFinder
    tf = TimezoneFinder()
    states, geoms = [], []
    for f in d['features']:
        p = f['properties']
        if p.get('latitude') is None:
            continue
        g = shape(f['geometry'])
        lat, lng = float(p['latitude']), float(p['longitude'])
        tz = tf.timezone_at(lng=lng, lat=lat) or tf.closest_timezone_at(lng=lng, lat=lat) or 'UTC'
        name = p.get('name_pt') or p.get('name') or p.get('gn_name') or '?'
        states.append({'id': p['adm1_code'], 'n': name, 'a2': p.get('iso_a2') if p.get('iso_a2') not in (None, '-1', '-99') else '',
                       'pais': p.get('admin') or '', 'tipo': p.get('type') or p.get('type_en') or '', 'tipo_en': p.get('type_en') or '',
                       'lat': round(lat, 3), 'lng': round(lng, 3), 'tz': tz, 'postal': p.get('postal') or '',
                       'area': round(p.get('area_sqkm') or 0), 'alt': [x for x in {p.get('name'), p.get('name_en'), p.get('name_local'), p.get('woe_name'), p.get('gn_name')} if x and x != name][:3]})
        geoms.append(g)
    # correções de código de país que o Natural Earth deixa vazios
    fix = {'France': 'FR', 'Norway': 'NO', 'Kosovo': 'XK', 'Somaliland': 'SO', 'Northern Cyprus': 'CY'}
    for s in states:
        if not s['a2'] and s['pais'] in fix:
            s['a2'] = fix[s['pais']]
        s['pais'] = cpt(s['a2'], s['pais'])
    tree = STRtree(geoms)
    log(len(states), 'Estados carregados')
    return states, geoms, tree

def locate(lat, lng, states, geoms, tree, maxkm=350):
    """Estado que contém o ponto; se no mar, o mais próximo até maxkm."""
    from shapely.geometry import Point
    pt = Point(lng, lat)
    for i in tree.query(pt):
        if geoms[i].contains(pt):
            return i, 0
    i = tree.nearest(pt)
    if i is None:
        return None, None
    km = hav(lat, lng, *(lambda c: (c.y, c.x))(geoms[i].representative_point())) if geoms[i].area > 50 else hav(lat, lng, states[i]['lat'], states[i]['lng'])
    try:
        from shapely.ops import nearest_points
        q = nearest_points(geoms[i], pt)[0]
        km = hav(lat, lng, q.y, q.x)
    except Exception:
        pass
    return (i, km) if km <= maxkm else (None, km)

# ---------------------------------------------------------------- Tempo (MET Norway)
SYM = []
def sym_idx(code):
    if not code:
        return -1
    if code not in SYM:
        SYM.append(code)
    return SYM.index(code)

def met_cell(lat, lng):
    url = f'https://api.met.no/weatherapi/locationforecast/2.0/complete?lat={lat:.2f}&lon={lng:.2f}'
    return get(url, tries=3, timeout=40)

def tz_offset(tzname, when):
    try:
        from zoneinfo import ZoneInfo
        return int(when.astimezone(ZoneInfo(tzname)).utcoffset().total_seconds() // 60)
    except Exception:
        return 0

def pack_weather(js, tzname):
    ts = js['properties']['timeseries']
    start = NOW.replace(minute=0, second=0, microsecond=0)
    H = {k: [] for k in ('t', 's', 'p', 'w', 'h', 'c', 'u', 'a', 'd', 'g', 'f', 'b')}
    t0 = None
    rows = []
    for e in ts:
        t = datetime.strptime(e['time'], '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)
        rows.append((t, e['data']))
    hourly = [(t, d) for t, d in rows if t >= start - timedelta(hours=1)]
    for t, d in hourly[:48]:
        if t0 is None:
            t0 = t
        ins = d['instant']['details']
        n1 = d.get('next_1_hours') or d.get('next_6_hours') or {}
        H['t'].append(round(ins.get('air_temperature', 0) * 10))
        H['s'].append(sym_idx((n1.get('summary') or {}).get('symbol_code')))
        H['p'].append(round(((n1.get('details') or {}).get('precipitation_amount') or 0) * 10))
        H['w'].append(round((ins.get('wind_speed') or 0) * 10))
        H['h'].append(round(ins.get('relative_humidity') or 0))
        H['c'].append(round(ins.get('cloud_area_fraction') or 0))
        H['u'].append(round((ins.get('ultraviolet_index_clear_sky') or 0) * 10))
        H['a'].append(round((ins.get('apparent_air_temperature', ins.get('air_temperature', 0))) * 10))
        H['d'].append(round(ins.get('wind_from_direction') or 0))
        H['g'].append(round((ins.get('wind_speed_of_gust') or 0) * 10))
        H['f'].append(round(ins.get('fog_area_fraction') or 0))
        H['b'].append(round((ins.get('air_pressure_at_sea_level') or 0) * 10))
    # resumo diário no fuso local
    off = tz_offset(tzname, NOW)
    days = {}
    for t, d in rows:
        lt = t + timedelta(minutes=off)
        key = lt.strftime('%Y-%m-%d')
        dd = days.setdefault(key, {'tx': -999, 'tn': 999, 'p': 0.0, 'pc': 0, 'w': 0, 'u': 0, 's': None, 'sh': 99, 'n': 0, 'h': []})
        ins = d['instant']['details']
        tt = ins.get('air_temperature')
        if tt is not None:
            dd['tx'] = max(dd['tx'], tt); dd['tn'] = min(dd['tn'], tt)
        n6 = (d.get('next_6_hours') or {}).get('details') or {}
        if 'air_temperature_max' in n6:
            dd['tx'] = max(dd['tx'], n6['air_temperature_max']); dd['tn'] = min(dd['tn'], n6['air_temperature_min'])
        dd['w'] = max(dd['w'], ins.get('wind_speed') or 0)
        dd['u'] = max(dd['u'], ins.get('ultraviolet_index_clear_sky') or 0)
        dd['h'].append(lt.hour)
        # chuva: soma de next_1_hours quando há série horária; senão next_6_hours a cada 6 h
        n1 = d.get('next_1_hours')
        if n1:
            dd['p'] += (n1.get('details') or {}).get('precipitation_amount') or 0
        elif d.get('next_6_hours'):
            dd['p'] += n6.get('precipitation_amount') or 0
        # símbolo representativo: o mais próximo de 12 h local
        sc = ((d.get('next_6_hours') or d.get('next_1_hours') or {}).get('summary') or {}).get('symbol_code')
        if sc and abs(lt.hour - 12) < dd['sh']:
            dd['sh'] = abs(lt.hour - 12); dd['s'] = sc
        dd['n'] += 1
    D = []
    for k in sorted(days)[:9]:
        v = days[k]
        if v['tx'] == -999:
            continue
        D.append([k, round(v['tx'] * 10), round(v['tn'] * 10), round(v['p'] * 10), sym_idx(v['s']), round(v['w'] * 10), round(v['u'] * 10)])
    # Dias parciais (hoje cedo demais / último dia incompleto) ficam marcados pelo número de amostras
    return {'t0': t0.strftime('%Y-%m-%dT%H:%MZ') if t0 else ISO, 'H': H, 'D': D, 'alt': js['geometry']['coordinates'][2] if len(js['geometry']['coordinates']) > 2 else None}

def collect_weather(states):
    cells, cell_of = {}, []
    for s in states:
        key = (round(s['lat'] * 2) / 2, round(s['lng'] * 2) / 2)
        if key not in cells:
            cells[key] = {'lat': s['lat'], 'lng': s['lng'], 'tz': s['tz'], 'idx': len(cells)}
        cell_of.append(cells[key]['idx'])
    order = sorted(cells.values(), key=lambda c: c['idx'])
    log(len(order), 'células de previsão (MET Norway)')
    res = [None] * len(order)
    fails = 0
    def job(c):
        return c['idx'], pack_weather(met_cell(c['lat'], c['lng']), c['tz'])
    with ThreadPoolExecutor(max_workers=10) as ex:
        futs = [ex.submit(job, c) for c in order]
        for n, f in enumerate(as_completed(futs)):
            try:
                i, v = f.result(); res[i] = v
            except Exception:
                fails += 1
            if n % 500 == 0:
                log('  previsão', n, '/', len(order))
    STATUS['MET Norway'] = {'ok': len(order) - fails, 'falhas': fails}
    return order, cell_of, res

def collect_air(order):
    """Qualidade do ar atual (Open-Meteo / CAMS) em grade de 2 graus, atribuída às células."""
    grid = {}
    for c in order:
        k = (round(c['lat'] / 2) * 2, round(c['lng'] / 2) * 2)
        grid.setdefault(k, []).append(c['idx'])
    keys = list(grid)
    out = {}
    fails = 0
    for i in range(0, len(keys), 100):
        part = keys[i:i + 100]
        lat = ','.join(str(k[0]) for k in part); lng = ','.join(str(k[1]) for k in part)
        url = f'https://air-quality-api.open-meteo.com/v1/air-quality?latitude={lat}&longitude={lng}&current=european_aqi,us_aqi,pm2_5,pm10&timezone=GMT'
        try:
            js = get(url, timeout=60)
            js = js if isinstance(js, list) else [js]
            for k, r in zip(part, js):
                cur = r.get('current') or {}
                v = [cur.get('us_aqi'), cur.get('european_aqi'), cur.get('pm2_5'), cur.get('pm10')]
                for ci in grid[k]:
                    out[ci] = [None if x is None else round(x) for x in v]
        except Exception as e:
            fails += 1
        time.sleep(0.6)
    STATUS['Open-Meteo (ar)'] = {'ok': len(keys) - fails * 100, 'pontos': len(keys)}
    return out

# ---------------------------------------------------------------- Eventos
REG = lambda lat, lng: ('Américas' if lng < -25 else 'Europa' if (lat > 35 and lng < 45) else 'Oriente Médio' if (12 < lat < 42 and 25 <= lng < 63) else 'África' if (lat <= 37 and lng < 52) else 'Ásia-Pacífico') if lat > -60 else 'Antártida'
EVS = []

def add(ev):
    ev.setdefault('eventos', []); ev.setdefault('numeros', []); ev.setdefault('arcos', []); ev.setdefault('fontes', [])
    ev.setdefault('atores', []); ev.setdefault('estados', []); ev.setdefault('paises', []); ev.setdefault('tendencia', 'estável')
    ev.setdefault('regiao', REG(ev['lat'], ev['lng']))
    ev['lat'] = round(ev['lat'], 3); ev['lng'] = round(ev['lng'], 3)
    EVS.append(ev)

def fmt_br(dt):
    try:
        return dt.astimezone(timezone(timedelta(hours=-3))).strftime('%d/%m %H:%M') + ' (Brasília)'
    except Exception:
        return ''

def pdt(s):
    if not s:
        return None
    s = s.replace('Z', '+00:00')
    for f in ('%Y-%m-%dT%H:%M:%S%z', '%Y-%m-%dT%H:%M:%S.%f%z', '%Y-%m-%d %H:%M', '%Y-%m-%dT%H:%M:%S'):
        try:
            d = datetime.strptime(s, f)
            return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
        except Exception:
            pass
    return None

def quakes(states, geoms, tree, gd):
    try:
        w = get('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson')['features']
        sig = get('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_month.geojson')['features']
        day = get('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson')['features']
    except Exception as e:
        STATUS['USGS'] = {'erro': str(e)[:80]}; return
    seen = {}
    for f in sig + w:
        seen[f['id']] = f
    allq = list(seen.values())
    STATUS['USGS'] = {'ok': len(allq)}
    for f in sorted(allq, key=lambda f: -f['properties']['mag']):
        p = f['properties']; lng, lat, dep = f['geometry']['coordinates']
        m = p['mag'] or 0
        t = datetime.fromtimestamp(p['time'] / 1000, timezone.utc)
        sev = 4 if m >= 7 else 3 if m >= 6 else 2 if m >= 5.5 else 1
        al = (p.get('alert') or '').lower()
        sev = max(sev, {'red': 4, 'orange': 3, 'yellow': 2}.get(al, 0))
        if (p.get('mmi') or 0) >= 6 or (p.get('felt') or 0) >= 10000:
            sev = max(sev, 2)
        # alerta GDACS correspondente
        g = next((x for x in gd if x['properties']['eventtype'] == 'EQ' and abs((pdt(x['properties']['fromdate']) or t) - t) < timedelta(minutes=30) and hav(lat, lng, x['geometry']['coordinates'][1], x['geometry']['coordinates'][0]) < 120), None)
        if g:
            sev = max(sev, {'Red': 4, 'Orange': 3}.get(g['properties']['alertlevel'], 0)); g['_used'] = True
        si, km = locate(lat, lng, states, geoms, tree, 300)
        st = states[si] if si is not None else None
        after = [q for q in day if q['id'] != f['id'] and hav(lat, lng, q['geometry']['coordinates'][1], q['geometry']['coordinates'][0]) < 150]
        place = p.get('place') or ''
        place_pt = re.sub(r'(\d+) km ([NSEW]+) of ', lambda mm: f"{mm.group(1)} km a {dirpt(mm.group(2))} de ", place)
        evs = [{'data': t.strftime('%Y-%m-%d'), 'texto': f'Abalo principal M{m:.1f} a {dep:.0f} km de profundidade ({fmt_br(t)}).', 'lat': lat, 'lng': lng, 'local': place_pt}]
        for q in sorted(after, key=lambda q: q['properties']['time'])[-6:]:
            qp = q['properties']; qt = datetime.fromtimestamp(qp['time'] / 1000, timezone.utc)
            evs.append({'data': qt.strftime('%Y-%m-%d'), 'texto': f"Tremor M{qp['mag']:.1f} nas proximidades ({fmt_br(qt)}).", 'lat': q['geometry']['coordinates'][1], 'lng': q['geometry']['coordinates'][0], 'local': qp.get('place') or ''})
        nums = [{'r': 'Magnitude', 'v': f'{m:.1f} {p.get("magType") or ""}'.strip()}, {'r': 'Profundidade', 'v': f'{dep:.0f} km'}]
        if p.get('felt'): nums.append({'r': 'Relatos de quem sentiu', 'v': f"{p['felt']:,}".replace(',', '.')})
        if p.get('mmi'): nums.append({'r': 'Intensidade máx. (MMI)', 'v': f"{p['mmi']:.1f}"})
        if p.get('tsunami'): nums.append({'r': 'Região oceânica', 'v': 'ver tsunami.gov'})
        if after: nums.append({'r': 'Tremores M2,5+ em 24 h (150 km)', 'v': str(len(after))})
        prof = 'raso' if dep < 70 else 'intermediário' if dep < 300 else 'profundo'
        resumo = f"Terremoto de magnitude {m:.1f}, foco {prof} ({dep:.0f} km), {place_pt}."
        ctx = ('Sismos rasos tendem a causar mais danos na superfície; os profundos são sentidos em área maior, porém com menos intensidade. ' if m >= 5.5 else '') + \
              (f"Nível de alerta PAGER do USGS: {({'green':'verde','yellow':'amarelo','orange':'laranja','red':'vermelho'}).get(al, al)}. " if al else '') + \
              (f"Alerta GDACS: {g['properties']['alertlevel']}. " if g else '') + \
              ('O epicentro fica no mar' + (f', a {km:.0f} km da costa mais próxima.' if km else '.') if st is None or km else '')
        fontes = [{'n': 'USGS — página do evento', 'u': p['url']}]
        if g: fontes.append({'n': 'GDACS — relatório', 'u': g['properties']['url']['report']})
        add({'id': 'eq-' + f['id'], 'titulo': f"Terremoto M{m:.1f} — {short_place(place_pt)}", 'pais': st['pais'] if st and km == 0 else ((p.get('place') or '').split(',')[-1].strip() or (st['pais'] if st else 'Oceano')), 'categoria': 'Terremoto',
             'severidade': sev, 'tendencia': 'escalando' if len(after) >= 5 else 'estável', 'lat': lat, 'lng': lng, 'local': place_pt,
             'resumo': resumo, 'contexto': ctx.strip(), 'atualizado': datetime.fromtimestamp(p['updated'] / 1000, timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
             'inicio': t.strftime('%Y-%m-%dT%H:%M:%SZ'), 'eventos': evs, 'numeros': nums, 'fontes': fontes, 'fonte': 'USGS',
             'estados': [st['id']] if st and km == 0 else [], 'paises': [st['a2']] if st else [], 'mag': m})

def dirpt(d):
    return {'N': 'norte', 'S': 'sul', 'E': 'leste', 'W': 'oeste', 'NE': 'nordeste', 'NW': 'noroeste', 'SE': 'sudeste', 'SW': 'sudoeste',
            'NNE': 'norte-nordeste', 'ENE': 'leste-nordeste', 'ESE': 'leste-sudeste', 'SSE': 'sul-sudeste', 'SSW': 'sul-sudoeste', 'WSW': 'oeste-sudoeste', 'WNW': 'oeste-noroeste', 'NNW': 'norte-noroeste'}.get(d, d)

def short_place(s):
    s = re.sub(r'^\d+ km a [a-z\-]+ de ', '', s)
    return s[:60]

def country_of(st, fallback=''):
    if st:
        return st['pais']
    return (fallback or '').split(',')[-1].strip() or 'Oceano'

CATS = {'TC': 'Ciclone tropical', 'FL': 'Inundação', 'DR': 'Seca', 'VO': 'Vulcão', 'WF': 'Incêndio florestal', 'EQ': 'Terremoto'}

def gdacs(states, geoms, tree, gd):
    n = 0
    for x in gd:
        p = x['properties']
        if p['eventtype'] == 'EQ' or x.get('_used'):
            continue
        if p.get('iscurrent') == 'false':
            continue
        lng, lat = x['geometry']['coordinates'][:2]
        lvl = p.get('alertlevel', 'Green')
        et = p['eventtype']
        sev = {'Red': 4, 'Orange': 3}.get(lvl, 2 if et in ('TC', 'FL', 'DR', 'VO') else 1)
        si, km = locate(lat, lng, states, geoms, tree, 400)
        st = states[si] if si is not None else None
        sd = p.get('severitydata') or {}
        countries = [c.get('iso2') for c in (p.get('affectedcountries') or []) if c.get('iso2')]
        f, t = pdt(p.get('fromdate')), pdt(p.get('todate'))
        name = p.get('eventname') or ''
        cat = CATS.get(et, et)
        cn = ', '.join(cpt(c) for c in countries[:3]) or (st['pais'] if st else (p.get('country') or ''))
        loc = (st['n'] + ', ' + st['pais']) if st else cn
        title = {'TC': f"Ciclone {name}".strip() if name else 'Ciclone tropical', 'FL': f"Inundação — {loc}", 'DR': f"Seca — {cn}",
                 'VO': f"Vulcão {name}".strip() if name else f"Vulcão — {loc}", 'WF': f"Incêndio — {loc}"}.get(et, p.get('name'))
        dur = (t - f).days if f and t else 0
        nums = []
        if sd.get('severitytext'): nums.append({'r': 'Medida GDACS', 'v': sd['severitytext'][:40]})
        if dur: nums.append({'r': 'Duração', 'v': f'{dur} dias'})
        nums.append({'r': 'Alerta GDACS', 'v': {'Red': 'Vermelho', 'Orange': 'Laranja', 'Green': 'Verde'}.get(lvl, lvl)})
        if len(countries) > 1: nums.append({'r': 'Países afetados', 'v': str(len(countries))})
        lvl_pt = {'Red': 'vermelho (impacto humanitário grave provável)', 'Orange': 'laranja (impacto moderado possível)', 'Green': 'verde (impacto limitado esperado)'}.get(lvl, lvl)
        resumo = f"{cat} monitorado pelo GDACS com alerta {lvl_pt}." + (f" {sd['severitytext']}." if sd.get('severitytext') else '')
        ctx = f"Em curso desde {f.strftime('%d/%m/%Y') if f else '?'}" + (f"; última atualização do episódio em {t.strftime('%d/%m/%Y')}" if t else '') + '. ' + \
              'O GDACS (Comissão Europeia/ONU) combina modelos de impacto e população exposta para classificar o risco humanitário.'
        add({'id': f"gd-{et.lower()}-{p['eventid']}", 'titulo': title, 'pais': cn or country_of(st), 'categoria': cat, 'severidade': sev,
             'tendencia': 'escalando' if p.get('alertscore', 0) and p.get('episodealertscore', 0) and p['episodealertscore'] > p['alertscore'] else 'estável',
             'lat': lat, 'lng': lng, 'local': (st['n'] + ', ' + st['pais']) if st else (p.get('country') or ''), 'resumo': resumo, 'contexto': ctx,
             'atualizado': (pdt(p.get('datemodified')) or NOW).strftime('%Y-%m-%dT%H:%M:%SZ'), 'inicio': f.strftime('%Y-%m-%dT%H:%M:%SZ') if f else ISO,
             'eventos': [{'data': f.strftime('%Y-%m-%d'), 'texto': 'Início do evento registrado pelo GDACS.'}] if f else [], 'numeros': nums,
             'fontes': [{'n': 'GDACS — relatório', 'u': p['url']['report']}], 'fonte': 'GDACS', 'nome': name,
             'estados': [st['id']] if st and km == 0 and et != 'TC' else [], 'paises': countries or ([st['a2']] if st else [])})
        n += 1
    STATUS['GDACS'] = {'ok': n}

def eonet(states, geoms, tree):
    try:
        e = get('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=30')['events']
    except Exception as ex:
        STATUS['NASA EONET'] = {'erro': str(ex)[:80]}; return
    CAT = {'wildfires': 'Incêndio florestal', 'volcanoes': 'Vulcão', 'severeStorms': 'Tempestade severa', 'seaLakeIce': 'Gelo marinho / iceberg',
           'floods': 'Inundação', 'drought': 'Seca', 'dustHaze': 'Poeira e fumaça', 'landslides': 'Deslizamento', 'snow': 'Neve extrema',
           'tempExtremes': 'Temperatura extrema', 'waterColor': 'Alteração da cor da água', 'earthquakes': 'Terremoto', 'manmade': 'Origem humana'}
    n = 0
    for ev in e:
        cid = ev['categories'][0]['id']
        geo = [g for g in ev['geometry'] if g.get('type') == 'Point']
        if not geo:
            continue
        last = geo[-1]; lng, lat = last['coordinates'][:2]
        cat = CAT.get(cid, ev['categories'][0]['title'])
        # evitar duplicar o que o GDACS já cobre
        if any(x['categoria'] == cat and hav(lat, lng, x['lat'], x['lng']) < (600 if cid == 'severeStorms' else 60) for x in EVS):
            continue
        si, km = locate(lat, lng, states, geoms, tree, 300)
        st = states[si] if si is not None else None
        mag = last.get('magnitudeValue')
        sev = {'severeStorms': 3, 'volcanoes': 2, 'floods': 2, 'drought': 2}.get(cid, 1)
        if cid == 'wildfires' and mag and last.get('magnitudeUnit') == 'acres' and mag > 20000: sev = 2
        if cid == 'severeStorms' and mag and mag >= 100: sev = 4
        title = ev['title']
        title = re.sub(r'^Wildfire ', 'Incêndio ', title); title = re.sub(r'^Tropical Storm ', 'Tempestade tropical ', title)
        title = re.sub(r'^(Super )?Typhoon ', lambda m: ('Supertufão ' if m.group(1) else 'Tufão '), title); title = re.sub(r'^Hurricane ', 'Furacão ', title)
        title = re.sub(r'^Tropical Cyclone ', 'Ciclone tropical ', title); title = re.sub(r'^Iceberg ', 'Iceberg ', title)
        evs, arcs = [], []
        for a, b in zip(geo, geo[1:]):
            arcs.append({'de': [a['coordinates'][1], a['coordinates'][0]], 'para': [b['coordinates'][1], b['coordinates'][0]], 'r': 'Trajetória registrada'})
        for g in geo[-8:]:
            d = pdt(g['date'])
            mtxt = f" — {g['magnitudeValue']:,.0f} {({'acres':'acres','kts':'nós','NM^2':'milhas náuticas²'}).get(g.get('magnitudeUnit'), g.get('magnitudeUnit') or '')}".replace(',', '.') if g.get('magnitudeValue') else ''
            evs.append({'data': d.strftime('%Y-%m-%d') if d else '', 'texto': f"Posição registrada pela NASA{mtxt}.", 'lat': g['coordinates'][1], 'lng': g['coordinates'][0], 'local': ev.get('description') or title})
        nums = []
        if mag: nums.append({'r': {'acres': 'Área queimada', 'kts': 'Vento máximo', 'NM^2': 'Área'}.get(last.get('magnitudeUnit'), 'Medida'), 'v': f"{mag:,.0f} {({'acres':'acres','kts':'nós','NM^2':'mn²'}).get(last.get('magnitudeUnit'), last.get('magnitudeUnit') or '')}".replace(',', '.')})
        if len(geo) > 1: nums.append({'r': 'Registros de posição', 'v': str(len(geo))})
        f = pdt(geo[0]['date'])
        resumo = f"{cat} em curso, acompanhado pelo observatório de eventos naturais da NASA (EONET)." + (f" {ev['description']}." if ev.get('description') else '')
        fontes = [{'n': 'NASA EONET', 'u': ev['link']}] + [{'n': s['id'], 'u': s['url']} for s in ev.get('sources', []) if s.get('url', '').startswith('https://')][:3]
        add({'id': ev['id'], 'titulo': title, 'pais': country_of(st), 'categoria': cat, 'severidade': sev, 'lat': lat, 'lng': lng,
             'local': (st['n'] + ', ' + st['pais']) if st else (ev.get('description') or 'Oceano'), 'resumo': resumo,
             'contexto': f"Primeiro registro em {f.strftime('%d/%m/%Y') if f else '?'}; o EONET agrega satélites e agências como fontes primárias.",
             'atualizado': (pdt(last['date']) or NOW).strftime('%Y-%m-%dT%H:%M:%SZ'), 'inicio': f.strftime('%Y-%m-%dT%H:%M:%SZ') if f else ISO,
             'eventos': evs, 'arcos': arcs[-30:], 'numeros': nums, 'fontes': fontes, 'fonte': 'NASA EONET',
             'estados': [st['id']] if st and km == 0 else [], 'paises': [st['a2']] if st else []})
        n += 1
    STATUS['NASA EONET'] = {'ok': n, 'recebidos': len(e)}

# ----- alertas oficiais
INMET_SEV = {'Perigo Potencial': 2, 'Perigo': 3, 'Grande Perigo': 4}

def inmet(states):
    try:
        d = get('https://apiprevmet3.inmet.gov.br/avisos/ativos', tries=4, timeout=90, ua='Mozilla/5.0 (GloboDoClima)')
    except Exception as e:
        STATUS['INMET'] = {'erro': str(e)[:80]}; return
    br = {norm(s['n']): s for s in states if s['a2'] == 'BR'}
    for s in states:
        if s['a2'] == 'BR':
            for a in s['alt']: br.setdefault(norm(a), s)
    n = 0
    from shapely.geometry import shape
    for grp in ('hoje', 'futuro'):
        for a in d.get(grp, []):
            try:
                poly = shape(json.loads(a['poligono'])) if a.get('poligono') else None
            except Exception:
                poly = None
            ests = [br[norm(x)] for x in (a.get('estados') or '').split(',') if norm(x) in br]
            if poly is not None:
                c = poly.representative_point(); lat, lng = c.y, c.x
            elif ests:
                lat = sum(s['lat'] for s in ests) / len(ests); lng = sum(s['lng'] for s in ests) / len(ests)
            else:
                continue
            sev = INMET_SEV.get(a.get('severidade'), 2)
            ini, fim = pdt(a.get('inicio')), pdt(a.get('fim'))
            ini = ini.replace(tzinfo=timezone(timedelta(hours=-3))) if ini else None
            fim = fim.replace(tzinfo=timezone(timedelta(hours=-3))) if fim else None
            if fim and fim < NOW:
                continue
            j = lambda v: ' '.join(map(str, v)) if isinstance(v, list) else str(v or '')
            riscos = re.sub(r"[\[\]']", '', j(a.get('riscos'))).strip()
            instr = re.sub(r"[\[\]']", '', j(a.get('instrucoes'))).strip()
            nm = len([x for x in (a.get('geocodes') or '').split(',') if x.strip()])
            arcs = []
            evs = [{'data': ini.strftime('%Y-%m-%d') if ini else '', 'texto': f"Vigência: {a.get('inicio','')} até {a.get('fim','')} (horário de Brasília)."}]
            for s in ests[:12]:
                evs.append({'data': ini.strftime('%Y-%m-%d') if ini else '', 'texto': f"Área de aviso inclui {s['n']}.", 'lat': s['lat'], 'lng': s['lng'], 'local': s['n']})
            ring = []
            if poly is not None:
                g = poly if poly.geom_type == 'Polygon' else max(poly.geoms, key=lambda q: q.area)
                cs = list(g.exterior.coords)
                step = max(1, len(cs) // 40)
                ring = [[round(y, 2), round(x, 2)] for x, y in cs[::step]]
            add({'id': f"inmet-{a['id_aviso']}-{a.get('id_sequencia','1')}", 'titulo': f"{a.get('descricao')} — aviso INMET", 'pais': 'Brasil', 'categoria': 'Alerta meteorológico',
                 'severidade': sev, 'lat': lat, 'lng': lng, 'local': ', '.join(s['n'] for s in ests[:6]) + ('…' if len(ests) > 6 else ''),
                 'resumo': f"{a.get('severidade')} ({a.get('descricao')}) para {nm} municípios em {len(ests)} estado{'s' if len(ests) != 1 else ''}." + (f" {riscos[:220]}" if riscos else ''),
                 'contexto': (f"Recomendações do INMET: {instr[:600]}" if instr else ''), 'atualizado': (pdt(a.get('updated_at')) or NOW).strftime('%Y-%m-%dT%H:%M:%SZ'),
                 'inicio': ini.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ') if ini else ISO, 'fim': fim.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ') if fim else '',
                 'eventos': evs, 'numeros': [{'r': 'Municípios', 'v': str(nm)}, {'r': 'Estados', 'v': str(len(ests))}, {'r': 'Nível', 'v': a.get('severidade') or ''}],
                 'fontes': [{'n': 'INMET — Alert-AS', 'u': f"https://alertas2.inmet.gov.br/{a['id_aviso']}"}], 'fonte': 'INMET', 'cor': a.get('aviso_cor'),
                 'estados': [s['id'] for s in ests], 'paises': ['BR'], 'area': ring, 'quando': 'hoje' if grp == 'hoje' else 'próximos dias'})
            n += 1
    STATUS['INMET'] = {'ok': n}

NWS_EV = {'Small Craft Advisory': None, 'Gale Warning': None, 'Gale Watch': None, 'Storm Warning': None, 'Heavy Freezing Spray Warning': None,
          'Hazardous Seas Warning': None, 'Hurricane Force Wind Warning': None, 'Special Marine Warning': None, 'Marine Weather Statement': None, 'Low Water Advisory': None}
NWS_PT = {'Winter Storm Warning': 'Tempestade de inverno (aviso)', 'Winter Storm Watch': 'Tempestade de inverno (vigilância)', 'Winter Weather Advisory': 'Tempo de inverno',
          'Blizzard Warning': 'Nevasca', 'Wind Advisory': 'Ventos fortes', 'High Wind Warning': 'Ventania (aviso)', 'High Wind Watch': 'Ventania (vigilância)',
          'Dense Fog Advisory': 'Nevoeiro denso', 'Flood Warning': 'Inundação (aviso)', 'Flood Watch': 'Inundação (vigilância)', 'Flood Advisory': 'Inundação (comunicado)',
          'Flash Flood Warning': 'Inundação repentina', 'Coastal Flood Advisory': 'Inundação costeira', 'Coastal Flood Warning': 'Inundação costeira (aviso)', 'Coastal Flood Watch': 'Inundação costeira (vigilância)',
          'High Surf Advisory': 'Mar agitado / ressaca', 'High Surf Warning': 'Ressaca forte', 'Freeze Warning': 'Geada (aviso)', 'Frost Advisory': 'Geada',
          'Extreme Cold Warning': 'Frio extremo', 'Cold Weather Advisory': 'Frio intenso', 'Heat Advisory': 'Calor', 'Excessive Heat Warning': 'Calor extremo', 'Extreme Heat Warning': 'Calor extremo',
          'Red Flag Warning': 'Risco de incêndio (bandeira vermelha)', 'Fire Weather Watch': 'Risco de incêndio (vigilância)', 'Lake Effect Snow Warning': 'Neve de efeito lago',
          'Special Weather Statement': 'Boletim especial', 'Tornado Warning': 'Tornado (aviso)', 'Tornado Watch': 'Tornado (vigilância)', 'Severe Thunderstorm Warning': 'Tempestade severa (aviso)',
          'Severe Thunderstorm Watch': 'Tempestade severa (vigilância)', 'Ice Storm Warning': 'Chuva congelada', 'Avalanche Warning': 'Avalanche', 'Dust Storm Warning': 'Tempestade de poeira',
          'Air Quality Alert': 'Qualidade do ar', 'Rip Current Statement': 'Correntes de retorno', 'Beach Hazards Statement': 'Riscos na praia', 'Hydrologic Outlook': 'Panorama hidrológico',
          'Freezing Fog Advisory': 'Nevoeiro congelante', 'Wind Chill Warning': 'Sensação térmica extrema', 'Wind Chill Advisory': 'Sensação térmica baixa', 'Lakeshore Flood Advisory': 'Inundação na orla de lago'}
NWS_SEV = {'Extreme': 4, 'Severe': 3, 'Moderate': 2, 'Minor': 1}

def nws(states):
    try:
        d = get('https://api.weather.gov/alerts/active?status=actual&message_type=alert,update', ua=UA + ' contato@exemplo.invalid')['features']
    except Exception as e:
        STATUS['NWS (EUA)'] = {'erro': str(e)[:80]}; return
    us = {s['postal']: s for s in states if s['a2'] == 'US'}
    groups = {}
    for f in d:
        p = f['properties']
        if p['event'] in NWS_EV:
            continue
        ugc = (p.get('geocode') or {}).get('UGC') or []
        land = [u for u in ugc if u[:2] in us and not re.match(r'^(PZ|PK|AM|AN|GM|LM|LS|LH|LO|LE|PH|PM|PS)Z', u)]
        if not land:
            continue
        exp = pdt(p.get('ends') or p.get('expires'))
        if exp and exp < NOW:
            continue
        for st in sorted({u[:2] for u in land}):
            key = (p['event'], st)
            g = groups.setdefault(key, {'items': [], 'sev': 0, 'areas': set(), 'ends': None, 'onset': None, 'sender': set()})
            g['items'].append(p); g['sev'] = max(g['sev'], NWS_SEV.get(p.get('severity'), 1))
            g['areas'].update(a.strip() for a in (p.get('areaDesc') or '').split(';'))
            g['sender'].add(p.get('senderName') or 'NWS')
            e = pdt(p.get('ends') or p.get('expires')); o = pdt(p.get('onset') or p.get('effective'))
            if e and (not g['ends'] or e > g['ends']): g['ends'] = e
            if o and (not g['onset'] or o < g['onset']): g['onset'] = o
    n = 0
    for (ev, pc), g in groups.items():
        s = us[pc]; p0 = max(g['items'], key=lambda q: NWS_SEV.get(q.get('severity'), 1))
        pt = NWS_PT.get(ev, ev)
        desc = re.sub(r'\s+', ' ', (p0.get('description') or ''))[:420]
        add({'id': 'nws-' + norm(ev).replace(' ', '-') + '-' + pc.lower(), 'titulo': f"{pt} — {s['n']}", 'pais': 'Estados Unidos', 'categoria': 'Alerta meteorológico',
             'severidade': g['sev'], 'lat': s['lat'], 'lng': s['lng'], 'local': f"{len(g['areas'])} zona(s) em {s['n']}",
             'resumo': f"{len(g['items'])} alerta(s) “{ev}” do Serviço Nacional de Meteorologia dos EUA em {s['n']}." + (f" Válido até {fmt_br(g['ends'])}." if g['ends'] else ''),
             'contexto': f"Texto oficial (inglês): {desc}" if desc else '', 'atualizado': (pdt(p0.get('sent')) or NOW).strftime('%Y-%m-%dT%H:%M:%SZ'),
             'inicio': (g['onset'] or NOW).strftime('%Y-%m-%dT%H:%M:%SZ'), 'fim': g['ends'].strftime('%Y-%m-%dT%H:%M:%SZ') if g['ends'] else '',
             'eventos': [{'data': (g['onset'] or NOW).strftime('%Y-%m-%d'), 'texto': f"Zonas: {', '.join(sorted(g['areas'])[:14])}{'…' if len(g['areas']) > 14 else ''}."}],
             'numeros': [{'r': 'Alertas', 'v': str(len(g['items']))}, {'r': 'Zonas', 'v': str(len(g['areas']))}, {'r': 'Gravidade NWS', 'v': p0.get('severity') or ''}],
             'atores': sorted(g['sender']), 'fontes': [{'n': 'NWS — alertas ativos em ' + s['n'], 'u': f"https://alerts.weather.gov/search?area={pc}"}], 'fonte': 'NWS',
             'estados': [s['id']], 'paises': ['US']})
        n += 1
    STATUS['NWS (EUA)'] = {'ok': n, 'alertas': len(d)}

MA_FEEDS = {'austria': 'AT', 'belgium': 'BE', 'bosnia-herzegovina': 'BA', 'bulgaria': 'BG', 'croatia': 'HR', 'cyprus': 'CY', 'czechia': 'CZ', 'denmark': 'DK', 'estonia': 'EE',
            'finland': 'FI', 'france': 'FR', 'germany': 'DE', 'greece': 'GR', 'hungary': 'HU', 'iceland': 'IS', 'ireland': 'IE', 'israel': 'IL', 'italy': 'IT', 'latvia': 'LV',
            'lithuania': 'LT', 'luxembourg': 'LU', 'malta': 'MT', 'moldova': 'MD', 'montenegro': 'ME', 'netherlands': 'NL', 'norway': 'NO', 'poland': 'PL', 'portugal': 'PT',
            'republic-of-north-macedonia': 'MK', 'romania': 'RO', 'serbia': 'RS', 'slovakia': 'SK', 'slovenia': 'SI', 'spain': 'ES', 'sweden': 'SE', 'switzerland': 'CH',
            'united-kingdom': 'GB', 'ukraine': 'UA'}
MA_TYPE = {'1': 'Vento', '2': 'Neve/gelo', '3': 'Tempestade', '4': 'Nevoeiro', '5': 'Calor extremo', '6': 'Frio extremo', '7': 'Evento costeiro',
           '8': 'Incêndio florestal', '9': 'Avalanche', '10': 'Chuva', '12': 'Inundação', '13': 'Chuva e inundação'}

def meteoalarm(states):
    by_c = {}
    for s in states:
        by_c.setdefault(s['a2'], []).append(s)
    def fetch(slug):
        return slug, get(f'https://feeds.meteoalarm.org/api/v1/warnings/feeds-{slug}', tries=2, timeout=40)
    groups = {}
    ok = 0
    with ThreadPoolExecutor(max_workers=6) as ex:
        for fut in as_completed([ex.submit(fetch, s) for s in MA_FEEDS]):
            try:
                slug, js = fut.result(); ok += 1
            except Exception:
                continue
            a2 = MA_FEEDS[slug]
            sts = by_c.get(a2, [])
            idx = {}
            for s in sts:
                for nm in [s['n']] + s['alt']:
                    idx[norm(nm)] = s
            for w in js.get('warnings', []):
                infos = (w.get('alert') or {}).get('info') or []
                if not infos:
                    continue
                pt = next((i for i in infos if (i.get('language') or '').lower().startswith('pt')), None)
                en = next((i for i in infos if (i.get('language') or '').lower().startswith('en')), infos[0])
                info = pt or en
                exp = pdt(info.get('expires'))
                if exp and exp < NOW:
                    continue
                par = {x['valueName']: x['value'] for x in info.get('parameter', [])}
                lvl = (par.get('awareness_level') or '1;').split(';')[0].strip()
                typ = (par.get('awareness_type') or '0;').split(';')[0].strip()
                sev = {'2': 2, '3': 3, '4': 4}.get(lvl)
                if not sev:
                    continue
                import html as _h
                areas = [_h.unescape(a.get('areaDesc', '')) for a in info.get('area', [])]
                hit = []
                for ar in areas:
                    k = norm(ar)
                    s = idx.get(k) or next((v for kk, v in idx.items() if kk and (kk in k or k in kk) and len(min(kk, k, key=len)) > 3), None)
                    if s and s not in hit:
                        hit.append(s)
                key = (a2, MA_TYPE.get(typ, 'Outro'))
                g = groups.setdefault(key, {'sev': 0, 'areas': set(), 'sts': [], 'n': 0, 'sender': info.get('senderName') or '', 'ends': None, 'onset': None, 'web': info.get('web') or '', 'desc': ''})
                g['sev'] = max(g['sev'], sev); g['areas'].update(areas); g['n'] += 1
                for s in hit:
                    if s not in g['sts']: g['sts'].append(s)
                e, o = pdt(info.get('expires')), pdt(info.get('onset') or info.get('effective'))
                if e and (not g['ends'] or e > g['ends']): g['ends'] = e
                if o and (not g['onset'] or o < g['onset']): g['onset'] = o
                if sev >= g['sev'] and en.get('description'): g['desc'] = en.get('description')
    n = 0
    for (a2, typ), g in groups.items():
        sts = g['sts']
        pts = sts or [s for s in by_c.get(a2, [])][:1]
        if not pts:
            continue
        lat = sum(s['lat'] for s in pts) / len(pts); lng = sum(s['lng'] for s in pts) / len(pts)
        cname = cpt(a2, (by_c.get(a2) or [{'pais': a2}])[0]['pais'])
        lvl = {2: 'amarelo', 3: 'laranja', 4: 'vermelho'}[g['sev']]
        add({'id': f"ma-{a2.lower()}-{norm(typ).replace(' ', '-')}", 'titulo': f"{typ} — alerta {lvl} ({cname})", 'pais': cname, 'categoria': 'Alerta meteorológico',
             'severidade': g['sev'], 'lat': lat, 'lng': lng, 'local': ', '.join(sorted(g['areas'])[:5]) + ('…' if len(g['areas']) > 5 else ''),
             'resumo': f"{g['n']} aviso(s) de {typ.lower()} em {len(g['areas'])} área(s), nível máximo {lvl}, emitidos por {g['sender']}." + (f" Até {fmt_br(g['ends'])}." if g['ends'] else ''),
             'contexto': ('Texto oficial: ' + re.sub(r'\s+', ' ', g['desc'])[:420]) if g['desc'] else '', 'atualizado': ISO,
             'inicio': (g['onset'] or NOW).strftime('%Y-%m-%dT%H:%M:%SZ'), 'fim': g['ends'].strftime('%Y-%m-%dT%H:%M:%SZ') if g['ends'] else '',
             'eventos': [{'data': (g['onset'] or NOW).strftime('%Y-%m-%d'), 'texto': 'Áreas: ' + ', '.join(sorted(g['areas'])[:16]) + ('…' if len(g['areas']) > 16 else '') + '.'}] +
                        [{'data': (g['onset'] or NOW).strftime('%Y-%m-%d'), 'texto': f'Aviso cobre {s["n"]}.', 'lat': s['lat'], 'lng': s['lng'], 'local': s['n']} for s in sts[:10]],
             'numeros': [{'r': 'Avisos', 'v': str(g['n'])}, {'r': 'Áreas', 'v': str(len(g['areas']))}, {'r': 'Nível', 'v': lvl.capitalize()}],
             'atores': [g['sender']] if g['sender'] else [], 'fontes': [{'n': 'MeteoAlarm', 'u': 'https://meteoalarm.org/pt/live/'}] + ([{'n': g['sender'] or 'Serviço nacional', 'u': g['web']}] if g['web'].startswith('https://') else []),
             'fonte': 'MeteoAlarm', 'estados': [s['id'] for s in sts], 'paises': [a2]})
        n += 1
    STATUS['MeteoAlarm'] = {'ok': n, 'feeds': ok}

# ---------------------------------------------------------------- clima espacial
def space():
    out = {'atualizado': ISO}
    try:
        kp = get('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json')
        rows = kp[1:] if kp and isinstance(kp[0], list) else kp
        series = []
        for r in rows:
            if isinstance(r, dict):
                series.append([r.get('time_tag'), float(r.get('Kp') or r.get('kp_index') or 0)])
            else:
                series.append([r[0], float(r[1])])
        out['kp'] = series[-56:]
        k1 = get('https://services.swpc.noaa.gov/json/planetary_k_index_1m.json')
        out['kpAgora'] = k1[-1].get('estimated_kp') if k1 else None
    except Exception as e:
        out['kpErro'] = str(e)[:60]
    for key, url in (('vento', 'https://services.swpc.noaa.gov/products/summary/solar-wind-speed.json'), ('campo', 'https://services.swpc.noaa.gov/products/summary/solar-wind-mag-field.json'),
                     ('raiosx', 'https://services.swpc.noaa.gov/json/goes/primary/xray-flares-latest.json'), ('escalas', 'https://services.swpc.noaa.gov/products/noaa-scales.json')):
        try:
            v = get(url); out[key] = v[0] if isinstance(v, list) and v else v
        except Exception:
            pass
    try:
        ss = get('https://services.swpc.noaa.gov/json/solar-cycle/sunspots.json')
        out['manchas'] = ss[-13:]
    except Exception:
        pass
    try:
        ov = get('https://services.swpc.noaa.gov/json/ovation_aurora_latest.json', timeout=90)
        pts = [[c[1], c[0] if c[0] <= 180 else c[0] - 360, c[2]] for c in ov['coordinates'] if c[2] >= 8 and (c[0] % 2 == 0)]
        out['aurora'] = {'previsao': ov.get('Forecast Time'), 'pts': pts}
    except Exception:
        pass
    STATUS['NOAA SWPC'] = {'ok': 1 if 'kp' in out else 0}
    return out

# ---------------------------------------------------------------- sistemas (fenômenos e órgãos)
FEN = [
 {'id': 'el-nino', 'sigla': 'EL NIÑO', 'nome': 'El Niño 2026–2027', 'tipo': 'Fenômeno climático', 'lat': -2, 'lng': -125, 'local': 'Pacífico Equatorial (região Niño 3.4)', 'prio': 1,
  'resumo': 'El Niño forte e ainda em intensificação: índice Niño-3.4 em +2,5 °C e anomalias acima de 4 °C no Pacífico leste (NOAA/CPC, 12 nov 2026).',
  'papel': 'Probabilidade acima de 79% de El Niño forte a muito forte até jan–mar 2027 e cerca de 60% de chance de evento histórico em out–dez e nov–jan. No Brasil, o Painel El Niño (INMET e órgãos federais) indica chuva acima da normal no Sul e em partes do Sudeste e Centro-Oeste, e abaixo da normal em grande parte do Norte e em áreas do Nordeste entre nov/2026 e jan/2027.',
  'eventos': [{'data': '2026-06-11', 'texto': 'NOAA declara condições de El Niño no Pacífico Equatorial.'}, {'data': '2026-10-08', 'texto': 'Boletim do CPC: Niño-3.4 em +2,1 °C; evento forte a muito forte provável.'},
              {'data': '2026-10-30', 'texto': 'Painel El Niño nº 5 (INMET): agravamento da seca no Norte e Nordeste e risco de cheias no Sul.'}, {'data': '2026-11-12', 'texto': 'CPC: Niño-3.4 em +2,5 °C, anomalias acima de 4 °C no leste do Pacífico.'}],
  'fontes': [{'n': 'NOAA CPC — discussão ENSO (nov/2026)', 'u': 'https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_disc_nov2026/ensodisc.shtml'}, {'n': 'INMET — Painel El Niño, boletim de outubro', 'u': 'https://portal.inmet.gov.br/noticias/painel-el-nino-boletim-de-outubro-e-divulgado'}],
  'liga': {'cat': ['Seca', 'Inundação'], 'a2': ['BR', 'PE', 'EC', 'ID', 'AU', 'AR', 'UY', 'PH', 'PG']}},
 {'id': 'seca-norte-nordeste', 'sigla': 'SECA BR', 'nome': 'Seca no Norte e Nordeste do Brasil', 'tipo': 'Fenômeno climático', 'lat': -6.5, 'lng': -45, 'local': 'Norte e Nordeste do Brasil', 'prio': 1,
  'resumo': 'O Nordeste registra a situação de seca mais grave do país e, no Norte, a área com seca grave dobrou de 4% para 8% entre agosto e setembro de 2026 (Painel El Niño nº 5).',
  'papel': 'O El Niño tende a reduzir as chuvas no norte das regiões Norte e Nordeste no verão e no outono de 2027, com risco de rios em níveis baixos e incêndios de vegetação, segundo Cemaden e INMET.',
  'eventos': [{'data': '2026-09-30', 'texto': 'Monitor de Secas: seca grave (S2) em 8% da área do Norte.'}, {'data': '2026-10-30', 'texto': 'Painel El Niño nº 5 aponta agravamento da estiagem no Norte e Nordeste.'}],
  'fontes': [{'n': 'INMET — Painel El Niño nº 5 (PDF)', 'u': 'https://portal.inmet.gov.br/uploads/notastecnicas/Painel-El-Ni%C3%B1o-5-edi%C3%A7%C3%A3o1.pdf'}, {'n': 'Monitor de Secas (ANA)', 'u': 'https://monitordesecas.ana.gov.br'}],
  'liga': {'fonte': ['INMET'], 'txt': ['Baixa Umidade', 'Seca', 'Incêndio']}},
 {'id': 'furacoes-atlantico-2026', 'sigla': 'ATL 2026', 'nome': 'Temporada de furacões do Atlântico 2026', 'tipo': 'Indicador climático', 'lat': 24, 'lng': -58, 'local': 'Atlântico Norte', 'prio': 2,
  'resumo': 'Temporada muito fraca: 10 tempestades nomeadas e um único furacão, Isaias, em outubro; termina oficialmente em 30 de novembro.',
  'papel': 'A energia ciclônica acumulada (ACE) era de 19,7 em 4 de novembro, cerca de 83% abaixo da média; o El Niño aumentou o cisalhamento do vento e inibiu a formação de furacões.',
  'eventos': [{'data': '2026-10-06', 'texto': 'Isaias se forma; único furacão da temporada, com ventos máximos de 105 nós.'}, {'data': '2026-11-04', 'texto': 'ACE de 19,7, entre as menores da era moderna.'}, {'data': '2026-11-30', 'texto': 'Fim oficial da temporada.'}],
  'fontes': [{'n': 'NOAA NHC — resumo da temporada', 'u': 'https://www.nhc.noaa.gov/data/tcr/'}, {'n': 'FOX10 — temporada entre as menos ativas', 'u': 'https://www.fox10tv.com/2026/11/04/2026-atlantic-hurricane-season-among-least-active-when-measured-by-ace/'}],
  'liga': {'cat': ['Ciclone tropical', 'Tempestade severa'], 'box': [0, 60, -100, -10]}},
 {'id': 'ozonio-antartico', 'sigla': 'O₃', 'nome': 'Buraco na camada de ozônio (Antártida)', 'tipo': 'Indicador climático', 'lat': -82, 'lng': 20, 'local': 'Estratosfera sobre a Antártida', 'prio': 2,
  'resumo': 'O buraco de 2026 foi o 7º maior em 48 anos de medições: média de 25 milhões de km² entre 7 de setembro e 13 de outubro (NASA/NOAA).',
  'papel': 'O máximo diário, 27,1 milhões de km², ocorreu em 18 de setembro, impulsionado por um vórtice polar incomumente forte. A camada segue no caminho da recuperação até o fim do século graças ao Protocolo de Montreal.',
  'eventos': [{'data': '2026-09-18', 'texto': 'Maior extensão do ano: 27,1 milhões de km².'}, {'data': '2026-11-04', 'texto': 'NASA e NOAA classificam o buraco como o 7º maior desde 1979.'}],
  'fontes': [{'n': 'NASA — 2026 Ozone Hole', 'u': 'https://science.nasa.gov/earth/2026-ozone-hole/'}, {'n': 'NASA Ozone Watch', 'u': 'https://ozonewatch.gsfc.nasa.gov/meteorology/'}], 'liga': {}},
 {'id': 'gelo-artico', 'sigla': 'GELO N', 'nome': 'Gelo marinho do Ártico', 'tipo': 'Indicador climático', 'lat': 84, 'lng': -30, 'local': 'Oceano Ártico', 'prio': 2,
  'resumo': 'Mínimo anual de 4,60 milhões de km² em 12 de setembro de 2026, empatado como o 10º menor em 48 anos de satélite (NASA/NSIDC).',
  'papel': 'Em outubro, a extensão média foi de 7,1 milhões de km², 8,5% abaixo da média de 1991–2020 (Copernicus). O máximo de inverno de 2026 empatou com 2025 como o menor da era de satélites.',
  'eventos': [{'data': '2026-03-15', 'texto': 'Máximo de inverno: 14,29 milhões de km², empatado como recorde de baixa.'}, {'data': '2026-09-12', 'texto': 'Mínimo anual: 4,60 milhões de km².'}, {'data': '2026-10-31', 'texto': 'Outubro termina 8,5% abaixo da média.'}],
  'fontes': [{'n': 'NASA — Arctic sea ice 2026 minimum', 'u': 'https://science.nasa.gov/science-research/earth-science/climate-science/sea-ice/arctic-sea-ice-2026-min/'}, {'n': 'Copernicus — gelo marinho, out/2026', 'u': 'https://climate.copernicus.eu/sea-ice-cover-october-2026'}],
  'liga': {'cat': ['Gelo marinho / iceberg'], 'box': [50, 90, -180, 180]}},
 {'id': 'gelo-antartico', 'sigla': 'GELO S', 'nome': 'Gelo marinho da Antártida', 'tipo': 'Indicador climático', 'lat': -66, 'lng': -40, 'local': 'Oceano Austral', 'prio': 2,
  'resumo': 'Pico de inverno de 17,59 milhões de km² em 14 de setembro de 2026, o terceiro menor já registrado (dados provisórios do NSIDC).',
  'papel': 'A sequência de máximos baixos desde 2023 indica uma mudança no comportamento do gelo antártico, antes relativamente estável.',
  'eventos': [{'data': '2026-09-14', 'texto': 'Máximo anual: 17,59 milhões de km² (3º menor).'}],
  'fontes': [{'n': 'Carbon Brief — Antarctic third-lowest peak', 'u': 'https://www.carbonbrief.org/concerning-low-sea-ice-persists-as-antarctic-hits-third-lowest-winter-peak'}],
  'liga': {'cat': ['Gelo marinho / iceberg'], 'box': [-90, -50, -180, 180]}},
]
ORG = [
 {'id': 'omm', 'sigla': 'OMM', 'nome': 'Organização Meteorológica Mundial', 'tipo': 'Organização internacional', 'lat': 46.2228, 'lng': 6.1376, 'local': 'Genebra, Suíça', 'prio': 1,
  'resumo': 'Agência da ONU para tempo, clima e água. Atualização de 2026: média global de jan–set 1,47 °C acima do nível pré-industrial; 2026 ficará entre os quatro anos mais quentes.',
  'papel': 'Coordena os serviços meteorológicos nacionais e os centros regionais de ciclones; o relatório final do Estado do Clima 2026 sai em março de 2027.',
  'eventos': [{'data': '2026-11-09', 'texto': 'Estado do Clima 2026 apresentado na COP31, em Antália: nível do mar e calor oceânico em recorde.'}],
  'fontes': [{'n': 'OMM — State of the Climate Update COP31', 'u': 'https://wmo.int/resources/publication-series/state-of-climate-update-cop/state-of-climate-update-cop31'}], 'liga': {'sev': 4}},
 {'id': 'inmet', 'sigla': 'INMET', 'nome': 'Instituto Nacional de Meteorologia', 'tipo': 'Serviço meteorológico', 'lat': -15.789, 'lng': -47.925, 'local': 'Brasília, Brasil', 'prio': 1,
  'resumo': 'Serviço meteorológico oficial do Brasil; emite os avisos de tempo severo (Alert-AS) por município.', 'papel': 'Avisos amarelo (perigo potencial), laranja (perigo) e vermelho (grande perigo); coordena o Painel El Niño com outros órgãos federais.',
  'fontes': [{'n': 'INMET — Alert-AS', 'u': 'https://alertas2.inmet.gov.br/'}], 'liga': {'fonte': ['INMET']}},
 {'id': 'cemaden', 'sigla': 'CEMADEN', 'nome': 'Centro Nacional de Monitoramento e Alertas de Desastres Naturais', 'tipo': 'Defesa civil', 'lat': -23.157, 'lng': -45.791, 'local': 'São José dos Campos, Brasil', 'prio': 2,
  'resumo': 'Monitora riscos de deslizamentos, enxurradas e secas em mais de mil municípios brasileiros e alerta a Defesa Civil.', 'papel': 'Integra o Painel El Niño e publica notas técnicas sobre impactos de secas e chuvas extremas.',
  'fontes': [{'n': 'Cemaden', 'u': 'https://www.gov.br/cemaden/pt-br'}], 'liga': {'a2': ['BR'], 'sevmin': 2}},
 {'id': 'cptec', 'sigla': 'CPTEC', 'nome': 'Centro de Previsão de Tempo e Estudos Climáticos (INPE)', 'tipo': 'Serviço meteorológico', 'lat': -22.68, 'lng': -45.0, 'local': 'Cachoeira Paulista, Brasil', 'prio': 3,
  'resumo': 'Centro de modelagem numérica e previsão climática do INPE.', 'papel': 'Produz previsões sazonais e monitoramento de queimadas por satélite para a América do Sul.',
  'fontes': [{'n': 'CPTEC/INPE', 'u': 'https://www.cptec.inpe.br/'}], 'liga': {'a2': ['BR'], 'cat': ['Incêndio florestal', 'Seca']}},
 {'id': 'nws', 'sigla': 'NWS', 'nome': 'Serviço Nacional de Meteorologia dos EUA (NOAA)', 'tipo': 'Serviço meteorológico', 'lat': 38.992, 'lng': -77.031, 'local': 'Silver Spring, EUA', 'prio': 1,
  'resumo': 'Emite avisos e vigilâncias de tempo severo para os 50 estados e territórios norte-americanos.', 'papel': 'Alertas “Warning” indicam perigo em curso; “Watch”, condições favoráveis; “Advisory”, transtornos menores.',
  'fontes': [{'n': 'weather.gov — alertas', 'u': 'https://alerts.weather.gov/'}], 'liga': {'fonte': ['NWS']}},
 {'id': 'nhc', 'sigla': 'NHC', 'nome': 'Centro Nacional de Furacões', 'tipo': 'Centro de ciclones', 'lat': 25.754, 'lng': -80.384, 'local': 'Miami, EUA', 'prio': 2,
  'resumo': 'Centro meteorológico regional da OMM para ciclones no Atlântico Norte e no Pacífico Nordeste.', 'papel': 'Nomeia e acompanha ciclones, emite trajetórias e cones de previsão.',
  'fontes': [{'n': 'NHC', 'u': 'https://www.nhc.noaa.gov/'}], 'liga': {'cat': ['Ciclone tropical', 'Tempestade severa'], 'box': [0, 60, -180, -10]}},
 {'id': 'jtwc', 'sigla': 'JTWC', 'nome': 'Centro Conjunto de Alerta de Tufões', 'tipo': 'Centro de ciclones', 'lat': 21.35, 'lng': -157.95, 'local': 'Pearl Harbor, Havaí', 'prio': 3,
  'resumo': 'Acompanha ciclones no Pacífico Oeste, Índico e Hemisfério Sul.', 'papel': 'Emite avisos de tufões e ciclones para forças e governos aliados.',
  'fontes': [{'n': 'JTWC', 'u': 'https://www.metoc.navy.mil/jtwc/jtwc.html'}], 'liga': {'cat': ['Ciclone tropical', 'Tempestade severa'], 'box': [-60, 60, 30, 180]}},
 {'id': 'jma', 'sigla': 'JMA', 'nome': 'Agência Meteorológica do Japão', 'tipo': 'Serviço meteorológico', 'lat': 35.69, 'lng': 139.75, 'local': 'Tóquio, Japão', 'prio': 2,
  'resumo': 'Centro regional da OMM para tufões no Pacífico Noroeste e autoridade japonesa para terremotos e tsunamis.', 'papel': 'Nomeia os tufões do Pacífico Oeste e opera o sistema de alerta sísmico antecipado.',
  'fontes': [{'n': 'JMA', 'u': 'https://www.jma.go.jp/jma/indexe.html'}], 'liga': {'a2': ['JP'], 'cat2': ['Ciclone tropical'], 'box': [0, 60, 100, 180]}},
 {'id': 'imd', 'sigla': 'IMD', 'nome': 'Departamento Meteorológico da Índia', 'tipo': 'Centro de ciclones', 'lat': 28.59, 'lng': 77.22, 'local': 'Nova Délhi, Índia', 'prio': 3,
  'resumo': 'Centro regional da OMM para ciclones no norte do Índico (golfo de Bengala e mar Arábico).', 'papel': 'Previsão de monções, ondas de calor e ciclones no sul da Ásia.',
  'fontes': [{'n': 'IMD', 'u': 'https://mausam.imd.gov.in/'}], 'liga': {'a2': ['IN', 'BD', 'LK', 'MM', 'PK'], 'box2': [0, 30, 45, 100]}},
 {'id': 'meteo-france-reuniao', 'sigla': 'RSMC RE', 'nome': 'Météo-France — Centro de Ciclones de La Réunion', 'tipo': 'Centro de ciclones', 'lat': -20.9, 'lng': 55.53, 'local': 'Saint-Denis, La Réunion', 'prio': 3,
  'resumo': 'Centro regional da OMM para ciclones no sudoeste do Índico (Madagascar, Moçambique, Mascarenhas).', 'papel': 'A temporada de ciclones da região vai de novembro a abril.',
  'fontes': [{'n': 'Météo-France La Réunion', 'u': 'https://meteofrance.re/fr/cyclone'}], 'liga': {'box': [-40, 0, 30, 90], 'cat': ['Ciclone tropical', 'Tempestade severa']}},
 {'id': 'bom', 'sigla': 'BoM', 'nome': 'Bureau of Meteorology', 'tipo': 'Serviço meteorológico', 'lat': -37.81, 'lng': 144.97, 'local': 'Melbourne, Austrália', 'prio': 3,
  'resumo': 'Serviço meteorológico australiano; acompanha incêndios, ciclones e o ENSO.', 'papel': 'Emite avisos de incêndio e de ciclones para a Austrália e o Pacífico Sul.',
  'fontes': [{'n': 'BoM', 'u': 'https://www.bom.gov.au/'}], 'liga': {'a2': ['AU']}},
 {'id': 'ecmwf', 'sigla': 'ECMWF', 'nome': 'Centro Europeu de Previsões Meteorológicas a Médio Prazo / Copernicus', 'tipo': 'Organização internacional', 'lat': 51.42, 'lng': -0.95, 'local': 'Reading, Reino Unido', 'prio': 2,
  'resumo': 'Opera o modelo global de referência e o serviço climático Copernicus (C3S), com boletins mensais de temperatura e gelo marinho.', 'papel': 'Os dados do ECMWF alimentam boa parte das previsões de 9 dias exibidas aqui, via MET Norway.',
  'fontes': [{'n': 'Copernicus Climate Change Service', 'u': 'https://climate.copernicus.eu/'}], 'liga': {'sev': 4}},
 {'id': 'meteoalarm', 'sigla': 'MeteoAlarm', 'nome': 'MeteoAlarm (EUMETNET)', 'tipo': 'Serviço meteorológico', 'lat': 50.85, 'lng': 4.35, 'local': 'Bruxelas, Bélgica', 'prio': 2,
  'resumo': 'Reúne os avisos oficiais de tempo severo de 38 serviços meteorológicos europeus num só padrão de cores.', 'papel': 'Amarelo: potencialmente perigoso; laranja: perigoso; vermelho: muito perigoso.',
  'fontes': [{'n': 'MeteoAlarm', 'u': 'https://meteoalarm.org/'}], 'liga': {'fonte': ['MeteoAlarm']}},
 {'id': 'usgs', 'sigla': 'USGS', 'nome': 'Serviço Geológico dos EUA — Centro Nacional de Informação Sísmica', 'tipo': 'Monitoramento sísmico', 'lat': 39.75, 'lng': -105.22, 'local': 'Golden, Colorado, EUA', 'prio': 1,
  'resumo': 'Detecta e publica terremotos do mundo inteiro em minutos, com estimativas de impacto (PAGER).', 'papel': 'Fonte dos sismos M4,5+ desta semana e dos significativos do mês.',
  'fontes': [{'n': 'USGS Earthquake Hazards', 'u': 'https://earthquake.usgs.gov/earthquakes/map/'}], 'liga': {'cat': ['Terremoto']}},
 {'id': 'ptwc', 'sigla': 'PTWC', 'nome': 'Centro de Alerta de Tsunamis do Pacífico', 'tipo': 'Monitoramento sísmico', 'lat': 21.32, 'lng': -158.0, 'local': 'Ewa Beach, Havaí', 'prio': 3,
  'resumo': 'Avalia o potencial de tsunami de grandes terremotos no Pacífico e no Caribe.', 'papel': 'Emite boletins de ameaça de tsunami para governos da bacia do Pacífico.',
  'fontes': [{'n': 'tsunami.gov', 'u': 'https://www.tsunami.gov/'}], 'liga': {'cat': ['Terremoto'], 'magmin': 6.5}},
 {'id': 'gvp', 'sigla': 'GVP', 'nome': 'Programa Global de Vulcanismo (Smithsonian)', 'tipo': 'Vulcanologia', 'lat': 38.891, 'lng': -77.026, 'local': 'Washington, EUA', 'prio': 2,
  'resumo': 'Catálogo de referência dos vulcões ativos do Holoceno e do relatório semanal de atividade vulcânica (com o USGS).', 'papel': 'Consolida boletins dos observatórios vulcânicos nacionais.',
  'fontes': [{'n': 'Smithsonian GVP — relatório semanal', 'u': 'https://volcano.si.edu/reports_weekly.cfm'}], 'liga': {'cat': ['Vulcão']}},
 {'id': 'eonet', 'sigla': 'EONET', 'nome': 'NASA — Observatório de Eventos Naturais da Terra', 'tipo': 'Organização internacional', 'lat': 38.99, 'lng': -76.85, 'local': 'Goddard, Greenbelt, EUA', 'prio': 3,
  'resumo': 'Agrega incêndios, tempestades, vulcões e icebergs observados por satélite.', 'papel': 'Fonte de trajetórias de tempestades e de icebergs neste globo.',
  'fontes': [{'n': 'NASA EONET', 'u': 'https://eonet.gsfc.nasa.gov/'}], 'liga': {'fonte': ['NASA EONET']}},
 {'id': 'gdacs', 'sigla': 'GDACS', 'nome': 'Sistema Global de Alerta e Coordenação de Desastres', 'tipo': 'Organização internacional', 'lat': 45.81, 'lng': 8.61, 'local': 'JRC, Ispra, Itália', 'prio': 2,
  'resumo': 'Parceria ONU–Comissão Europeia que classifica desastres em verde, laranja e vermelho segundo o impacto humanitário esperado.', 'papel': 'Fonte dos ciclones, inundações, secas e incêndios monitorados.',
  'fontes': [{'n': 'GDACS', 'u': 'https://www.gdacs.org/'}], 'liga': {'fonte': ['GDACS']}},
 {'id': 'swpc', 'sigla': 'SWPC', 'nome': 'Centro de Previsão do Clima Espacial (NOAA)', 'tipo': 'Clima espacial', 'lat': 39.99, 'lng': -105.26, 'local': 'Boulder, EUA', 'prio': 2,
  'resumo': 'Monitora o Sol, o vento solar e as tempestades geomagnéticas que produzem auroras e afetam satélites, GPS e redes elétricas.', 'papel': 'Fonte do índice Kp, das escalas R/S/G e da previsão de auroras exibida no globo.',
  'fontes': [{'n': 'NOAA SWPC', 'u': 'https://www.swpc.noaa.gov/'}], 'liga': {}},
 {'id': 'portwatch', 'sigla': 'PortWatch', 'nome': 'IMF PortWatch — tráfego marítimo por satélite (AIS)', 'tipo': 'Navegação', 'lat': 38.899, 'lng': -77.044, 'local': 'FMI, Washington, EUA', 'prio': 2,
  'resumo': 'Conta diariamente os navios que cruzam os principais estreitos e canais do mundo a partir de sinais AIS captados por satélite.', 'papel': 'Fonte do fluxo de navios (petroleiros, porta-contêineres, graneleiros) nas passagens marítimas exibidas no globo.',
  'fontes': [{'n': 'IMF PortWatch', 'u': 'https://portwatch.imf.org/'}], 'liga': {}},
 {'id': 'glofas', 'sigla': 'GloFAS', 'nome': 'Sistema Global de Alerta de Cheias (Copernicus)', 'tipo': 'Hidrologia', 'lat': 45.81, 'lng': 8.63, 'local': 'JRC/ECMWF, Ispra, Itália', 'prio': 2,
  'resumo': 'Modelo hidrológico global que estima a vazão diária dos rios e prevê cheias até 30 dias à frente.', 'papel': 'Fonte das vazões dos 50 grandes rios monitorados (via Open-Meteo Flood API).',
  'fontes': [{'n': 'GloFAS', 'u': 'https://global-flood.emergency.copernicus.eu/'}], 'liga': {}},
 {'id': 'cmems', 'sigla': 'CMEMS', 'nome': 'Copernicus Marine — correntes, ondas e temperatura do mar', 'tipo': 'Oceanografia', 'lat': 43.6, 'lng': 1.44, 'local': 'Mercator Ocean, Toulouse, França', 'prio': 2,
  'resumo': 'Análises e previsões oceânicas globais: correntes de superfície, temperatura da superfície do mar e ondas.', 'papel': 'Fonte das correntes oceânicas e da temperatura do mar (via Open-Meteo Marine).',
  'fontes': [{'n': 'Copernicus Marine Service', 'u': 'https://marine.copernicus.eu/'}], 'liga': {}},
 {'id': 'cneos', 'sigla': 'CNEOS', 'nome': 'NASA/JPL — Centro de Estudos de Objetos Próximos da Terra', 'tipo': 'Astronomia', 'lat': 34.2, 'lng': -118.17, 'local': 'Pasadena, EUA', 'prio': 2,
  'resumo': 'Calcula órbitas e aproximações de asteroides e cometas e registra bólidos (meteoros muito brilhantes) detectados por sensores do governo dos EUA.', 'papel': 'Fonte das aproximações de asteroides dos próximos 60 dias e dos bólidos do último ano.',
  'fontes': [{'n': 'CNEOS — aproximações', 'u': 'https://cneos.jpl.nasa.gov/ca/'}, {'n': 'CNEOS — bólidos', 'u': 'https://cneos.jpl.nasa.gov/fireballs/'}], 'liga': {}},
 {'id': 'smn-ar', 'sigla': 'SMN', 'nome': 'Servicio Meteorológico Nacional (Argentina)', 'tipo': 'Serviço meteorológico', 'lat': -34.58, 'lng': -58.48, 'local': 'Buenos Aires, Argentina', 'prio': 3,
  'resumo': 'Serviço meteorológico argentino; emite alertas por província.', 'papel': 'Avisos de tempestades, ondas de calor e Zonda.',
  'fontes': [{'n': 'SMN Argentina — alertas', 'u': 'https://www.smn.gob.ar/alertas'}], 'liga': {'a2': ['AR']}},
]

def _inbox(b, v):
    return b[0] <= v['lat'] <= b[1] and b[2] <= v['lng'] <= b[3]

def _match(L, v):
    P = set(v.get('paises') or [])
    if 'txt' in L:
        return (v.get('fonte') in L.get('fonte', []) and any(t.lower() in v['titulo'].lower() for t in L['txt'])) or (v['categoria'] == 'Seca' and 'BR' in P)
    if 'fonte' in L and v.get('fonte') in L['fonte']:
        return True
    if 'cat' in L and v['categoria'] in L['cat']:
        ok = True
        if 'box' in L: ok = _inbox(L['box'], v)
        if 'a2' in L: ok = ok and bool(P & set(L['a2']))
        if 'magmin' in L: ok = ok and v.get('mag', 0) >= L['magmin']
        if ok: return True
    if 'a2' in L and 'cat' not in L and P & set(L['a2']) and v['severidade'] >= L.get('sevmin', 1):
        return True
    if 'cat2' in L and v['categoria'] in L['cat2'] and _inbox(L['box'], v):
        return True
    if 'box2' in L and v['categoria'] in ('Ciclone tropical', 'Tempestade severa') and _inbox(L['box2'], v):
        return True
    if 'sev' in L and v['severidade'] >= L['sev']:
        return True
    return False

def link_systems(sp):
    out = []
    for e in FEN + ORG:
        L = e.get('liga') or {}
        ids = [v['id'] for v in EVS if L and _match(L, v)]
        r = {k: v for k, v in e.items() if k != 'liga'}
        r['crises'] = ids[:80]
        r['atualizado'] = ISO
        r.setdefault('eventos', []); r.setdefault('presencas', [])
        if e['id'] == 'swpc' and sp.get('kp'):
            kpn = sp.get('kpAgora') or sp['kp'][-1][1]
            r['resumo'] = f"Índice Kp estimado agora: {kpn:.1f}. " + r['resumo']
        out.append(r)
    return out

# ---------------------------------------------------------------- águas: oceanos, rios e navegação
SLOW = ('--tudo' in sys.argv) or (NOW.hour % 6 == 0) or os.environ.get('COLETA_COMPLETA') == '1'
PUBLICAR = ['agora.json', 'previsao.json', 'eventos.json', 'sistemas.json', 'espaco.json', 'ceu.json', 'mar_vento.json', 'navegacao.json', 'meta.json']

def ocean_points():
    from shapely.geometry import shape, Point
    from shapely.ops import unary_union
    d = get('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson', timeout=60)
    land = unary_union([shape(f['geometry']) for f in d['features']]).buffer(0.6)
    pts = []
    lat = -67.5
    while lat <= 75:
        lng = -180 + (3.75 if int((lat + 67.5) / 7.5) % 2 else 0)
        while lng < 180:
            if not land.contains(Point(lng, lat)):
                pts.append((round(lat, 2), round(lng, 2)))
            lng += 7.5
        lat += 7.5
    return pts

def collect_sea_wind(pts):
    """Vento, temperatura do ar e pressão sobre o mar (MET Norway) a cada coleta."""
    def job(i, la, ln):
        js = get(f'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat={la:.2f}&lon={ln:.2f}', tries=2, timeout=40)
        ts = js['properties']['timeseries']
        start = NOW.replace(minute=0, second=0, microsecond=0) - timedelta(hours=1)
        rows = [e for e in ts if datetime.strptime(e['time'], '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc) >= start][:24]
        ser = [[round(r['data']['instant']['details'].get('wind_speed', 0) * 10), round(r['data']['instant']['details'].get('wind_from_direction', 0)),
                round(r['data']['instant']['details'].get('air_temperature', 0) * 10)] for r in rows]
        p = rows[0]['data']['instant']['details'].get('air_pressure_at_sea_level') if rows else None
        return i, {'t0': rows[0]['time'][:16] + 'Z' if rows else ISO, 's': ser, 'b': round(p) if p else None}
    out = [None] * len(pts); fails = 0
    with ThreadPoolExecutor(max_workers=10) as ex:
        futs = [ex.submit(job, i, la, ln) for i, (la, ln) in enumerate(pts)]
        for f in as_completed(futs):
            try:
                i, v = f.result(); out[i] = v
            except Exception:
                fails += 1
    STATUS['MET Norway (mar)'] = {'ok': len(pts) - fails, 'falhas': fails}
    return {'atualizado': ISO, 'pts': [[la, ln] for la, ln in pts], 'v': out}

def collect_marine(pts):
    """Correntes oceânicas, ondas e temperatura da superfície do mar (Open-Meteo Marine / Copernicus)."""
    res = [None] * len(pts); fails = 0
    for i in range(0, len(pts), 100):
        part = pts[i:i + 100]
        url = ('https://marine-api.open-meteo.com/v1/marine?latitude=' + ','.join(str(p[0]) for p in part) + '&longitude=' + ','.join(str(p[1]) for p in part) +
               '&current=wave_height,wave_direction,wave_period,ocean_current_velocity,ocean_current_direction,sea_surface_temperature,swell_wave_height&timezone=GMT')
        try:
            js = get(url, timeout=90); js = js if isinstance(js, list) else [js]
            for j, r in enumerate(js):
                c = r.get('current') or {}
                v = [c.get('ocean_current_velocity'), c.get('ocean_current_direction'), c.get('wave_height'), c.get('wave_direction'), c.get('wave_period'), c.get('sea_surface_temperature'), c.get('swell_wave_height')]
                if any(x is not None for x in v):
                    res[i + j] = [None if x is None else round(x, 2) for x in v]
        except Exception:
            fails += 1
        time.sleep(0.8)
    STATUS['Open-Meteo Marine'] = {'ok': sum(1 for r in res if r), 'lotes_falhos': fails}
    return {'atualizado': ISO, 'pts': [[la, ln] for la, ln in pts], 'v': res,
            'campos': ['corrente_kmh', 'corrente_para_graus', 'onda_m', 'onda_de_graus', 'periodo_s', 'tsm_c', 'swell_m']}

RIOS = [
 ('Amazonas', 'Óbidos (PA)', -2.12, -55.31, 'BR'), ('Negro', 'Manaus (AM)', -3.06, -60.25, 'BR'), ('Solimões', 'Manacapuru (AM)', -3.31, -60.61, 'BR'), ('Madeira', 'Porto Velho (RO)', -9.04, -64.22, 'BR'), 
 ('Xingu', 'Altamira (PA)', -3.2, -52.2, 'BR'), ('Tapajós', 'Itaituba (PA)', -4.48, -56.28, 'BR'), ('São Francisco', 'Juazeiro (BA)', -9.41, -40.5, 'BR'),
 ('Paraná', 'Foz do Iguaçu (PR)', -25.71, -54.69, 'BR'), ('Grande', 'Igarapava (SP/MG)', -20.14, -48.07, 'BR'), ('Paranaíba', 'Itumbiara (GO/MG)', -18.41, -49.21, 'BR'), ('Paraguai', 'Ladário (MS)', -19.0, -57.59, 'BR'),
 ('Uruguai', 'Uruguaiana (RS)', -29.45, -56.89, 'BR'), ('Jacuí', 'Rio Pardo (RS)', -29.99, -52.37, 'BR'), ('Iguaçu', 'União da Vitória (PR)', -26.23, -51.08, 'BR'), 
 ('Paraná', 'Rosário (Argentina)', -32.85, -60.72, 'AR'), ('Orinoco', 'Ciudad Bolívar (Venezuela)', 8.34, -63.25, 'VE'), ('Magdalena', 'Calamar (Colômbia)', 10.35, -74.92, 'CO'), 
 ('Mississippi', 'Vicksburg (EUA)', 32.02, -91.11, 'US'), ('Missouri', 'Hermann (EUA)', 38.71, -91.44, 'US'), ('Ohio', 'Cairo (EUA)', 36.9, -89.17, 'US'), ('Colúmbia', 'The Dalles (EUA)', 45.61, -121.17, 'US'),
 ('São Lourenço', 'Québec (Canadá)', 46.9, -70.9, 'CA'), ('Mackenzie', 'Tsiigehtchic (Canadá)', 67.55, -133.95, 'CA'), ('Yukon', 'Pilot Station (EUA)', 61.93, -162.88, 'US'),
 ('Nilo', 'Cartum (Sudão)', 15.6, 32.53, 'SD'), ('Nilo', 'Assuã (Egito)', 24.39, 32.89, 'EG'), ('Congo', 'Kinshasa (RD Congo)', -4.6, 15.0, 'CD'), ('Níger', 'Niamey (Níger)', 13.2, 2.3, 'NE'), 
 ('Zambeze', 'Tete (Moçambique)', -16.16, 33.59, 'MZ'), ('Danúbio', 'Ceatal Izmail (Romênia)', 45.2, 28.7, 'RO'), ('Reno', 'Lobith (Países Baixos)', 51.86, 5.81, 'NL'), ('Elba', 'Neu Darchau (Alemanha)', 53.23, 10.89, 'DE'),
 ('Pó', 'Pontelagoscuro (Itália)', 44.99, 11.71, 'IT'), ('Volga', 'Volgogrado (Rússia)', 48.6, 44.5, 'RU'), ('Ob', 'Salekhard (Rússia)', 66.6, 66.8, 'RU'), ('Ienissei', 'Igarka (Rússia)', 67.4, 86.5, 'RU'),
 ('Lena', 'Kyusyur (Rússia)', 71.0, 127.5, 'RU'), ('Amur', 'Khabarovsk (Rússia)', 48.8, 135.4, 'RU'), ('Yangtzé', 'Datong (China)', 30.77, 117.62, 'CN'), ('Amarelo', 'Lijin (China)', 37.7, 118.6, 'CN'), 
 ('Mekong', 'Pakse (Laos)', 15.0, 105.8, 'LA'), ('Ganges', 'Farakka (Índia)', 24.8, 87.9, 'IN'), ('Brahmaputra', 'Bahadurabad (Bangladesh)', 25.1, 89.7, 'BD'), ('Indo', 'Kotri (Paquistão)', 25.67, 68.31, 'PK'), 
 ('Irrawaddy', 'Pyay (Mianmar)', 18.8, 95.2, 'MM'), ('Eufrates', 'Hit (Iraque)', 33.6, 42.8, 'IQ'), ('Murray', 'Euston (Austrália)', -34.58, 142.75, 'AU'), ('Orange', 'Vioolsdrif (África do Sul)', -28.76, 17.72, 'ZA'),
]

def collect_rivers():
    out = []; fails = 0
    for i in range(0, len(RIOS), 25):
        part = RIOS[i:i + 25]
        url = ('https://flood-api.open-meteo.com/v1/flood?latitude=' + ','.join(str(r[2]) for r in part) + '&longitude=' + ','.join(str(r[3]) for r in part) +
               '&daily=river_discharge,river_discharge_max,river_discharge_min&past_days=60&forecast_days=14')
        try:
            js = get(url, timeout=90); js = js if isinstance(js, list) else [js]
            for r, j in zip(part, js):
                d = j.get('daily') or {}
                q = d.get('river_discharge') or []
                if not q or max([x or 0 for x in q]) < 30:
                    continue
                out.append({'id': 'rio-' + norm(r[0] + ' ' + r[1]).replace(' ', '-'), 'rio': r[0], 'local': r[1], 'lat': r[2], 'lng': r[3], 'a2': r[4], 'd0': (d.get('time') or [''])[0],
                            'q': [None if x is None else round(x) for x in q], 'qmax': [None if x is None else round(x) for x in (d.get('river_discharge_max') or [])],
                            'qmin': [None if x is None else round(x) for x in (d.get('river_discharge_min') or [])], 'hoje': 60})
        except Exception:
            fails += 1
        time.sleep(0.8)
    STATUS['GloFAS (rios)'] = {'ok': len(out), 'lotes_falhos': fails}
    return {'atualizado': ISO, 'fonte': 'GloFAS v4 via Open-Meteo Flood API', 'estacoes': out}

def collect_shipping():
    base = 'https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services'
    try:
        loc = get(base + '/PortWatch_chokepoints_database/FeatureServer/0/query?where=1%3D1&outFields=portid,portname,country&outSR=4326&f=json', timeout=60)
        pts = {f['attributes']['portid']: {'nome': f['attributes']['portname'], 'pais': f['attributes'].get('country') or '', 'lat': round(f['geometry']['y'], 3), 'lng': round(f['geometry']['x'], 3)} for f in loc['features']}
        since = (NOW - timedelta(days=45)).strftime('%Y-%m-%d')
        rows = []
        off = 0
        while True:
            q = get(base + f"/Daily_Chokepoints_Data/FeatureServer/0/query?where=date%3E%3D%27{since}%27&outFields=date,portid,n_total,n_tanker,n_container,n_dry_bulk,n_cargo,capacity&orderByFields=date&resultOffset={off}&resultRecordCount=2000&f=json", timeout=60)
            fs = q.get('features') or []
            rows += [f['attributes'] for f in fs]
            if len(fs) < 2000: break
            off += 2000
        by = {}
        for r in rows:
            by.setdefault(r['portid'], []).append(r)
        out = []
        for pid, info in pts.items():
            rs = sorted(by.get(pid, []), key=lambda r: r['date'])
            if not rs: continue
            out.append({'id': 'pass-' + pid, **info, 'dias': [r['date'] for r in rs], 'total': [r['n_total'] for r in rs], 'petroleiros': [r['n_tanker'] for r in rs],
                        'conteineres': [r['n_container'] for r in rs], 'graneleiros': [r['n_dry_bulk'] for r in rs], 'capacidade': [r['capacity'] for r in rs]})
        STATUS['IMF PortWatch'] = {'ok': len(out)}
        return {'atualizado': ISO, 'fonte': 'IMF PortWatch (AIS)', 'passagens': out}
    except Exception as e:
        STATUS['IMF PortWatch'] = {'erro': str(e)[:80]}
        return {'atualizado': ISO, 'passagens': []}

def build_static_geo():
    """Rotas marítimas e rios (geometria fixa, gerada uma vez)."""
    from shapely.geometry import shape
    lanes = get('https://raw.githubusercontent.com/newzealandpaul/Shipping-Lanes/main/data/Shipping_Lanes_v1.geojson', timeout=120)
    L = []
    for f in lanes['features']:
        g = shape(f['geometry']).simplify(0.15)
        typ = (f.get('properties') or {}).get('Type') or 'Major'
        for part in (g.geoms if g.geom_type.startswith('Multi') else [g]):
            cs = [[round(y, 2), round(x, 2)] for x, y in part.coords]
            if len(cs) > 1: L.append({'t': typ, 'p': cs})
    rv = get('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_rivers_lake_centerlines.geojson', timeout=120)
    R = []
    for f in rv['features']:
        pr = f['properties']
        if (pr.get('featurecla') or '').lower().startswith('lake'): continue
        g = shape(f['geometry']).simplify(0.04)
        for part in (g.geoms if g.geom_type.startswith('Multi') else [g]):
            cs = [[round(y, 2), round(x, 2)] for x, y in part.coords]
            if len(cs) > 1: R.append({'n': pr.get('name_pt') or pr.get('name') or '', 'r': pr.get('scalerank', 9), 'p': cs})
    dump('rotas.json', L); dump('rios_geo.json', R)

# ---------------------------------------------------------------- céu: alertas espaciais, bólidos, asteroides, satélites
SAT_IDS = [(25544, 'Estação Espacial Internacional (ISS)'), (48274, 'Estação Espacial Tiangong (China)'), (20580, 'Telescópio Espacial Hubble')]

def collect_sky():
    out = {'atualizado': ISO}
    try:
        al = get('https://services.swpc.noaa.gov/products/alerts.json')
        items = []
        for a in al:
            t = pdt((a.get('issue_datetime') or '').replace(' ', 'T')[:19])
            if not t or NOW - t > timedelta(days=4): continue
            msg = a.get('message') or ''
            head = next((ln.strip() for ln in msg.splitlines() if re.match(r'^(ALERT|WARNING|WATCH|SUMMARY|EXTENDED WARNING|CANCEL)', ln.strip())), '')
            scale = re.search(r'NOAA Scale:\s*([GRS]\d)', msg)
            items.append({'id': a.get('product_id'), 't': t.strftime('%Y-%m-%dT%H:%M:%SZ'), 'titulo': head[:140], 'escala': scale.group(1) if scale else '', 'texto': re.sub(r'\s+', ' ', msg)[:700]})
        out['alertas'] = sorted(items, key=lambda x: x['t'], reverse=True)[:30]
    except Exception as e:
        STATUS['NOAA SWPC alertas'] = {'erro': str(e)[:60]}
    try:
        fb = get('https://ssd-api.jpl.nasa.gov/fireball.api?date-min=' + (NOW - timedelta(days=365)).strftime('%Y-%m-%d') + '&req-loc=true')
        F = fb['fields']; rows = []
        for r in fb.get('data', []):
            d = dict(zip(F, r))
            la = float(d['lat']) * (-1 if d['lat-dir'] == 'S' else 1); lo = float(d['lon']) * (-1 if d['lon-dir'] == 'W' else 1)
            rows.append({'t': d['date'], 'lat': la, 'lng': lo, 'energia': float(d['energy']) if d.get('energy') else None, 'impacto_kt': float(d['impact-e']) if d.get('impact-e') else None,
                         'alt_km': float(d['alt']) if d.get('alt') else None, 'vel_kms': float(d['vel']) if d.get('vel') else None})
        out['bolidos'] = rows[:40]
    except Exception as e:
        STATUS['NASA JPL bólidos'] = {'erro': str(e)[:60]}
    try:
        cad = get('https://ssd-api.jpl.nasa.gov/cad.api?dist-max=0.05&date-min=' + (NOW - timedelta(days=3)).strftime('%Y-%m-%d') + '&date-max=%2B60&sort=date&diameter=true')
        F = cad['fields']; rows = []
        for r in cad.get('data', []):
            d = dict(zip(F, r))
            rows.append({'nome': d['des'], 't': d['cd'], 'dist_au': float(d['dist']), 'dist_ld': round(float(d['dist']) * 389.17, 2), 'vel_kms': round(float(d['v_rel']), 1), 'h': float(d['h']) if d.get('h') else None,
                         'diam_km': float(d['diameter']) if d.get('diameter') else None})
        out['asteroides'] = rows
    except Exception as e:
        STATUS['NASA JPL asteroides'] = {'erro': str(e)[:60]}
    sats = []
    for sid, nm in SAT_IDS:
        try:
            j = get(f'https://tle.ivanstanojevic.me/api/tle/{sid}', tries=2, timeout=30)
            sats.append({'id': sid, 'nome': nm, 'l1': j['line1'], 'l2': j['line2'], 'data': j.get('date')})
        except Exception:
            try:
                j = get(f'https://api.wheretheiss.at/v1/satellites/{sid}/tles', tries=1, timeout=30)
                sats.append({'id': sid, 'nome': nm, 'l1': j['line1'], 'l2': j['line2'], 'data': ISO})
            except Exception:
                pass
    out['satelites'] = sats
    STATUS['Céu (SWPC, JPL, TLE)'] = {'alertas': len(out.get('alertas', [])), 'bolidos': len(out.get('bolidos', [])), 'asteroides': len(out.get('asteroides', [])), 'satelites': len(sats)}
    return out

def collect_air_slow(order):
    """Qualidade do ar em grade de 4 graus (economiza a cota da API)."""
    grid = {}
    for c in order:
        k = (round(c['lat'] / 4) * 4, round(c['lng'] / 4) * 4)
        grid.setdefault(k, []).append(c['idx'])
    keys = list(grid); out = {}; fails = 0
    for i in range(0, len(keys), 100):
        part = keys[i:i + 100]
        url = ('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + ','.join(str(k[0]) for k in part) + '&longitude=' + ','.join(str(k[1]) for k in part) +
               '&current=european_aqi,us_aqi,pm2_5,pm10&timezone=GMT')
        try:
            js = get(url, timeout=60); js = js if isinstance(js, list) else [js]
            for k, r in zip(part, js):
                cur = r.get('current') or {}
                v = [None if cur.get(x) is None else round(cur.get(x)) for x in ('us_aqi', 'european_aqi', 'pm2_5', 'pm10')]
                for ci in grid[k]: out[ci] = v
        except Exception:
            fails += 1
        time.sleep(0.8)
    STATUS['Open-Meteo (ar)'] = {'pontos': len(keys), 'lotes_falhos': fails}
    return {'atualizado': ISO, 'q': {str(k): v for k, v in out.items()}}

# ---------------------------------------------------------------- principal
def main():
    t0 = time.time()
    os.makedirs(OUT, exist_ok=True)
    states, geoms, tree = load_states()
    est = [{k: s[k] for k in ('id', 'n', 'a2', 'pais', 'tipo', 'lat', 'lng', 'tz')} for s in states]
    # GDACS primeiro (usado para cruzar com USGS)
    try:
        gd = get('https://www.gdacs.org/gdacsapi/api/events/geteventlist/EVENTS4APP', timeout=90)['features']
    except Exception as e:
        gd = []; STATUS['GDACS'] = {'erro': str(e)[:80]}
    for name, fn, args in (('USGS', quakes, (states, geoms, tree, gd)), ('GDACS', gdacs, (states, geoms, tree, gd)), ('NASA EONET', eonet, (states, geoms, tree)),
                           ('INMET', inmet, (states,)), ('NWS (EUA)', nws, (states,)), ('MeteoAlarm', meteoalarm, (states,))):
        try:
            fn(*args)
        except Exception as e:
            import traceback; traceback.print_exc()
            STATUS[name] = {'erro': repr(e)[:100]}
    sp = space()
    sistemas = link_systems(sp)
    log(len(EVS), 'eventos')
    # previsão nos Estados
    order, cell_of, wx = collect_weather(states)
    for i, s in enumerate(est):
        s['c'] = cell_of[i]
    agora, prev = [], []
    for c, w in zip(order, wx):
        if not w:
            agora.append(None); prev.append(None); continue
        H = w['H']
        agora.append({'t0': w['t0'], 't': H['t'][:30], 's': H['s'][:30], 'p': H['p'][:30], 'w': H['w'][:30], 'd': H['d'][:30], 'g': H['g'][:30]})
        HH = {k: H[k][:36] for k in ('t', 's', 'p', 'w', 'h', 'a', 'u', 'd', 'g')}
        now1 = {k: (H[k][0] if H[k] else None) for k in ('c', 'd', 'g', 'f', 'b')}
        prev.append({'t0': w['t0'], 'H': HH, 'N': now1, 'D': w['D'], 'z': w['alt']})
    pub = list(PUBLICAR)
    # águas e céu
    try:
        opts = ocean_points(); log(len(opts), 'pontos oceânicos')
    except Exception as e:
        opts = []; STATUS['Oceanos'] = {'erro': str(e)[:80]}
    if opts:
        dump('mar_vento.json', collect_sea_wind(opts))
    else:
        pub.remove('mar_vento.json')
    dump('navegacao.json', collect_shipping())
    dump('ceu.json', collect_sky())
    if SLOW:
        log('coleta completa: correntes, rios e qualidade do ar')
        if opts:
            m = collect_marine(opts)
            if STATUS['Open-Meteo Marine']['ok'] > 100: dump('mar_correntes.json', m); pub.append('mar_correntes.json')
        r = collect_rivers()
        if r['estacoes']: dump('rios_vazao.json', r); pub.append('rios_vazao.json')
        a = collect_air_slow(order)
        if a['q']: dump('ar.json', a); pub.append('ar.json')
    if '--estatico' in sys.argv or not os.path.exists(os.path.join(OUT, 'rotas.json')):
        try:
            build_static_geo()
            if '--estatico' in sys.argv: pub += ['rotas.json', 'rios_geo.json']
        except Exception as e:
            STATUS['Geometria estática'] = {'erro': str(e)[:80]}
    dump('estados.json', est)
    dump('agora.json', {'atualizado': ISO, 'sym': SYM, 'cel': agora})
    dump('previsao.json', {'atualizado': ISO, 'sym': SYM, 'cel': prev})
    EVS.sort(key=lambda v: (-v['severidade'], v['id']))
    dump('eventos.json', EVS)
    dump('sistemas.json', sistemas)
    dump('espaco.json', sp)
    dump('meta.json', {'atualizadoEm': ISO, 'duracao_s': round(time.time() - t0), 'completa': SLOW, 'fontes': STATUS, 'eventos': len(EVS), 'estados': len(est), 'celulas': len(order),
                       'publicar': pub})
    log('pronto em', round(time.time() - t0), 's')

if __name__ == '__main__':
    main()
