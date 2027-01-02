#!/usr/bin/env python3
"""Coletor do Globo do Clima.

Gera, na pasta indicada (padrão: diretório pai deste arquivo):
  estados.json   - todos os Estados/províncias do mundo (Natural Earth admin-1)
  agora.json     - 48 h de temperatura, condição, chuva, vento, rajada e UV por célula (séries em base 91)
  previsao/NN.json - 48 h horárias e 9 dias de previsão, em partes de 128 células (baixadas sob demanda)
  eventos.json   - catástrofes naturais e alertas oficiais em curso
  sistemas.json  - fenômenos climáticos e órgãos de monitoramento, ligados aos eventos
  espaco.json    - clima espacial (Kp, vento solar, raios X, escalas NOAA) e oval de auroras
  meta.json      - horário da coleta e situação de cada fonte

A coleta é sempre completa e roda uma vez por dia (02:00 de Brasília). Antes de rodar, a pasta de
saída deve ter os JSON publicados: se uma fonte falha, o último valor bom é mantido e marcado.

Fontes: MET Norway (previsão), Open-Meteo (ar, mar, rios), INMET, NWS/NOAA, MeteoAlarm,
GDACS, NASA EONET, USGS, EMSC, NOAA NHC, tsunami.gov, Smithsonian GVP, NASA FIRMS, NOAA SWPC,
Climate Reanalyzer, NOAA GML, NSIDC, NOAA CPC. Uso: python3 coletar.py [pasta_saida] [--limite MIN] [--sistemas] [--estatico]
  --limite MIN  tempo máximo da coleta (padrão: 10 minutos); o que não couber mantém o último valor bom
  --sistemas    só refaz sistemas.json a partir de conteudo/sistemas.json, sem coletar nada
"""
import json, math, os, re, sys, time, unicodedata, gzip, io
import urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone, timedelta

OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = 'GloboDoClima/1.0 (painel educativo; claude.ai artifact)'
NOW = datetime.now(timezone.utc)
ISO = NOW.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
STATUS = {}
LIMITE = float(sys.argv[sys.argv.index('--limite') + 1]) * 60 if '--limite' in sys.argv else 600
INICIO = time.monotonic()
_FASE = [LIMITE]

def prazo(fracao):
    """Até que fração do tempo total a fase atual pode ir."""
    _FASE[0] = LIMITE * fracao

def resta():
    return INICIO + _FASE[0] - time.monotonic()

def pausa(seg):
    time.sleep(max(0, min(seg, resta())))

def log(*a):
    print(time.strftime('%H:%M:%S'), *a, flush=True)

def get(url, tries=3, timeout=60, ua=UA, raw=False):
    last = None
    for i in range(tries):
        if resta() <= 0:
            raise TimeoutError('tempo da coleta esgotado')
        try:
            req = urllib.request.Request(url, headers={'User-Agent': ua, 'Accept-Encoding': 'gzip', 'Accept': 'application/json,*/*'})
            with urllib.request.urlopen(req, timeout=max(1, min(timeout, resta()))) as r:
                partes = []
                while True:
                    parte = r.read(1 << 16)
                    if not parte:
                        break
                    partes.append(parte)
                    if resta() <= 0:
                        raise TimeoutError('tempo da coleta esgotado')
                b = b''.join(partes)
                if r.headers.get('Content-Encoding') == 'gzip':
                    b = gzip.decompress(b)
                return b if raw else json.loads(b.decode('utf-8'))
        except Exception as e:
            last = e
            pausa(1.5 * (i + 1))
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
        if name == 'Federal': states[-1]['n'] = 'Distrito Federal'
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
def antes(name):
    """O que está no ar hoje (baixado antes da coleta); None se não houver."""
    try:
        return json.load(open(os.path.join(OUT, name), encoding='utf-8'))
    except Exception:
        return None

def manter(fonte, velho, motivo=''):
    """Registra que a fonte falhou e que o último valor bom continua no ar."""
    st = STATUS.setdefault(fonte, {})
    st['mantido'] = ((velho or {}).get('atualizado') or '')[:10] if isinstance(velho, dict) else ''
    if motivo: st['motivo'] = str(motivo)[:80]
    log('mantido', fonte, st['mantido'], motivo)

# séries compactas: 1 caractere = 0..90, 2 caracteres = 0..8280 (o decodificador está em js/app.js)
_CH = [chr(35 + i if i < 57 else 36 + i) for i in range(91)]
def e1(L, passo=1):
    return ''.join(_CH[max(0, min(90, int(round((v or 0) / passo))))] for v in L)
def e2(L, soma=0):
    return ''.join(_CH[n // 91] + _CH[n % 91] for n in (max(0, min(8280, int(v or 0) + soma)) for v in L))

# nomes em inglês que o USGS e o EMSC usam no fim do local do tremor
_EN = {'Japan': 'Japão', 'Alaska': 'Alasca', 'Russia': 'Rússia', 'Mexico': 'México', 'Papua New Guinea': 'Papua-Nova Guiné', 'Philippines': 'Filipinas', 'New Zealand': 'Nova Zelândia', 'Solomon Islands': 'Ilhas Salomão',
       'Ecuador': 'Equador', 'Colombia': 'Colômbia', 'Greece': 'Grécia', 'Turkey': 'Turquia', 'Iran': 'Irã', 'Pakistan': 'Paquistão', 'Afghanistan': 'Afeganistão', 'India': 'Índia', 'Indonesia': 'Indonésia', 'Italy': 'Itália', 'Iceland': 'Islândia',
       'Spain': 'Espanha', 'Tajikistan': 'Tajiquistão', 'Kyrgyzstan': 'Quirguistão', 'Myanmar': 'Mianmar', 'Burma (Myanmar)': 'Mianmar', 'East Timor': 'Timor-Leste', 'Timor Leste': 'Timor-Leste', 'Panama': 'Panamá', 'Nicaragua': 'Nicarágua',
       'Dominican Republic': 'República Dominicana', 'Puerto Rico': 'Porto Rico', 'Hawaii': 'Havaí', 'California': 'Califórnia', 'CA': 'Califórnia', 'MX': 'México', 'New Caledonia': 'Nova Caledônia', 'South Africa': 'África do Sul', 'Ethiopia': 'Etiópia', 'Bolivia': 'Bolívia',
       'Fiji region': 'região de Fiji', 'south of the Fiji Islands': 'ao sul das Ilhas Fiji', 'Fiji Islands': 'Ilhas Fiji', 'Japan region': 'região do Japão', 'Vanuatu region': 'região de Vanuatu', 'South Sandwich Islands region': 'Ilhas Sandwich do Sul', 'Kuril Islands': 'Ilhas Curilas',
       'south of the Kermadec Islands': 'ao sul das Ilhas Kermadec', 'Kermadec Islands region': 'Ilhas Kermadec', 'Kermadec Islands, New Zealand': 'Ilhas Kermadec', 'Kermadec Islands': 'Ilhas Kermadec', 'Loyalty Islands': 'Ilhas Lealdade', 'north of Svalbard': 'ao norte de Svalbard', 'Tristan da Cunha region': 'região de Tristão da Cunha',
       'Southwest Indian Ridge': 'Dorsal Sudoeste do Índico', 'Southeast Indian Ridge': 'Dorsal Sudeste do Índico', 'Mid-Indian Ridge': 'Dorsal Central do Índico', 'Carlsberg Ridge': 'Dorsal de Carlsberg', 'Pacific-Antarctic Ridge': 'Dorsal Pacífico-Antártica', 'Reykjanes Ridge': 'Dorsal de Reykjanes',
       'western Indian-Antarctic Ridge': 'Dorsal Índico-Antártica ocidental', 'northern Mid-Atlantic Ridge': 'Dorsal Mesoatlântica norte', 'central Mid-Atlantic Ridge': 'Dorsal Mesoatlântica central', 'southern Mid-Atlantic Ridge': 'Dorsal Mesoatlântica sul', 'East Pacific Rise': 'Dorsal do Pacífico Leste',
       'southern East Pacific Rise': 'Dorsal do Pacífico Leste (sul)', 'central East Pacific Rise': 'Dorsal do Pacífico Leste (centro)', 'Easter Island region': 'região da Ilha de Páscoa', 'West Chile Rise': 'Dorsal do Chile', 'Banda Sea': 'Mar de Banda', 'Molucca Sea': 'Mar das Molucas', 'Bismarck Sea': 'Mar de Bismarck',
       'Scotia Sea': 'Mar de Scotia', 'Bouvet Island region': 'região da Ilha Bouvet', 'Azores Islands region': 'região dos Açores', 'Gulf of Alaska': 'Golfo do Alasca', 'Gulf of California': 'Golfo da Califórnia', 'Drake Passage': 'Passagem de Drake', 'Mariana Islands region': 'região das Ilhas Marianas', 'Guam region': 'região de Guam'}
_EN_MIN = {k.lower(): v for k, v in _EN.items()}
def lugar(place):
    """'274 km ESE of Attu Station, Alaska' -> '274 km a leste-sudeste de Attu Station, Alasca'"""
    p = re.sub(r'(\d+) km ([NSEW]+) of ', lambda m: f'{m.group(1)} km a {dirpt(m.group(2))} de ', place or '')
    if p.lower() in _EN_MIN: return _EN_MIN[p.lower()]
    ini, sep, fim = p.rpartition(', ')
    fim = _EN.get(fim, fim).replace(' region', '')
    return ini + sep + fim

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
        place_pt = lugar(place)
        evs = [{'data': t.strftime('%Y-%m-%d'), 'texto': f'Abalo principal M{m:.1f} a {dep:.0f} km de profundidade ({fmt_br(t)}).', 'lat': lat, 'lng': lng, 'local': place_pt}]
        for q in sorted(after, key=lambda q: q['properties']['time'])[-6:]:
            qp = q['properties']; qt = datetime.fromtimestamp(qp['time'] / 1000, timezone.utc)
            evs.append({'data': qt.strftime('%Y-%m-%d'), 'texto': f"Tremor M{qp['mag']:.1f} nas proximidades ({fmt_br(qt)}).", 'lat': q['geometry']['coordinates'][1], 'lng': q['geometry']['coordinates'][0], 'local': lugar(qp.get('place'))})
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
        add({'id': 'eq-' + f['id'], 'titulo': f"Terremoto M{m:.1f} — {short_place(place_pt)}", 'pais': st['pais'] if st and km == 0 else (place_pt.split(',')[-1].strip() or (st['pais'] if st else 'Oceano')), 'categoria': 'Terremoto',
             'severidade': sev, 'tendencia': 'escalando' if len(after) >= 5 else 'estável', 'lat': lat, 'lng': lng, 'local': place_pt,
             'resumo': resumo, 'contexto': ctx.strip(), 'atualizado': datetime.fromtimestamp(p['updated'] / 1000, timezone.utc).astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
             'inicio': t.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'eventos': evs, 'numeros': nums, 'fontes': fontes, 'fonte': 'USGS',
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
             'atualizado': (pdt(p.get('datemodified')) or NOW).astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'inicio': f.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ') if f else ISO,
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
             'atualizado': (pdt(last['date']) or NOW).astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'inicio': f.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ') if f else ISO,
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
                 'contexto': (f"Recomendações do INMET: {instr[:600]}" if instr else ''), 'atualizado': (pdt(a.get('updated_at')) or NOW).astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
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
             'contexto': f"Texto oficial (inglês): {desc}" if desc else '', 'atualizado': (pdt(p0.get('sent')) or NOW).astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
             'inicio': (g['onset'] or NOW).astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'fim': g['ends'].astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ') if g['ends'] else '',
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
             'inicio': (g['onset'] or NOW).astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'fim': g['ends'].astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ') if g['ends'] else '',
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
        # a estimativa por minuto recomeça baixa a cada janela de 3 h: vale o maior entre ela e a última janela fechada
        out['kpAgora'] = max(k1[-1].get('estimated_kp') or 0, series[-1][1]) if k1 and series else None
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
# Os textos ficam em conteudo/sistemas.json: a rotina diária revisa fatos e fontes ali, sem mexer no código.
BASE = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'conteudo', 'sistemas.json'), encoding='utf-8'))
FEN, ORG = BASE['fen'], BASE['org']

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
            r['resumo'] = f"Índice Kp na coleta de {(NOW - timedelta(hours=3)).strftime('%d/%m')}: {str(round(kpn, 1)).replace('.', ',')}. " + r['resumo']
        out.append(r)
    return out

# ---------------------------------------------------------------- águas: oceanos, rios e navegação
PUBLICAR = ['agora.json', 'eventos.json', 'sistemas.json', 'espaco.json', 'meta.json']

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
        rows = [e for e in ts if datetime.strptime(e['time'], '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc) >= start][:49]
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
    res = [None] * len(pts); fails = 0; tide = [None] * len(pts); t0 = None
    for i in range(0, len(pts), 100):
        part = pts[i:i + 100]
        url = ('https://marine-api.open-meteo.com/v1/marine?latitude=' + ','.join(str(p[0]) for p in part) + '&longitude=' + ','.join(str(p[1]) for p in part) +
               '&current=wave_height,wave_direction,wave_period,ocean_current_velocity,ocean_current_direction,sea_surface_temperature,swell_wave_height&hourly=sea_level_height_msl&forecast_days=3&timezone=GMT')
        try:
            js = get(url, timeout=90); js = js if isinstance(js, list) else [js]
            for j, r in enumerate(js):
                c = r.get('current') or {}
                v = [c.get('ocean_current_velocity'), c.get('ocean_current_direction'), c.get('wave_height'), c.get('wave_direction'), c.get('wave_period'), c.get('sea_surface_temperature'), c.get('swell_wave_height')]
                if any(x is not None for x in v):
                    res[i + j] = [None if x is None else round(x, 2) for x in v]
                hh = r.get('hourly') or {}
                sl = hh.get('sea_level_height_msl') or []
                if sl and any(x is not None for x in sl):
                    t0 = t0 or (hh.get('time') or [None])[0]
                    tide[i + j] = [None if x is None else round(x * 100) for x in sl[:72]]
        except Exception:
            fails += 1
        pausa(0.8)
    STATUS['Open-Meteo Marine'] = {'ok': sum(1 for r in res if r), 'mares': sum(1 for r in tide if r), 'lotes_falhos': fails}
    return {'atualizado': ISO, 'pts': [[la, ln] for la, ln in pts], 'v': res, 'mare_t0': (t0 + ':00Z') if t0 else None, 'mare': tide,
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
        pausa(0.8)
    STATUS['GloFAS (rios)'] = {'ok': len(out), 'lotes_falhos': fails}
    return {'atualizado': ISO, 'fonte': 'GloFAS v4 via Open-Meteo Flood API', 'estacoes': out}

def collect_shipping():
    base = 'https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services'
    def pega(url):
        # o ArcGIS responde 200 com {"error": {"code": 429}} quando a cota acaba: espera e tenta de novo
        erro = 'tempo da coleta esgotado'
        for espera in (0, 20, 45, 90):
            if espera and resta() < espera + 20: break
            pausa(espera)
            try:
                j = get(url, tries=1, timeout=60)
                if j.get('features') is not None: return j
                erro = (j.get('error') or {}).get('message') or 'sem dados'
            except Exception as e:
                erro = str(e)
        raise RuntimeError(erro)
    try:
        loc = pega(base + '/PortWatch_chokepoints_database/FeatureServer/0/query?where=1%3D1&outFields=portid,portname,country&outSR=4326&f=json')
        pts = {f['attributes']['portid']: {'nome': f['attributes']['portname'], 'pais': f['attributes'].get('country') or '', 'lat': round(f['geometry']['y'], 3), 'lng': round(f['geometry']['x'], 3)} for f in loc['features']}
        since = (NOW - timedelta(days=45)).strftime('%Y-%m-%d')
        rows = []
        off = 0
        while True:
            q = pega(base + f"/Daily_Chokepoints_Data/FeatureServer/0/query?where=date%3E%3D%27{since}%27&outFields=date,portid,n_total,n_tanker,n_container,n_dry_bulk,n_cargo,capacity&orderByFields=date&resultOffset={off}&resultRecordCount=2000&f=json")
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
SAT_IDS = [(25544, 'Estação Espacial Internacional (ISS)'), (48274, 'Estação Espacial Tiangong (China)'), (20580, 'Telescópio Espacial Hubble'),
           (43013, 'NOAA-20 (satélite meteorológico, focos de calor)'), (37849, 'Suomi NPP (satélite meteorológico)'),
           (25994, 'Terra (observação da Terra, NASA)'), (27424, 'Aqua (observação da Terra, NASA)')]

def collect_sky():
    out = {'atualizado': ISO}
    try:
        al = get('https://services.swpc.noaa.gov/products/alerts.json')
        items = []
        for a in al:
            t = pdt((a.get('issue_datetime') or '').replace(' ', 'T')[:19])
            if not t or NOW - t > timedelta(days=4): continue
            msg = a.get('message') or ''
            head = next((ln.strip() for ln in msg.splitlines() if re.match(r'^(CONTINUED |EXTENDED )?(ALERT|WARNING|WATCH|SUMMARY|CANCEL)', ln.strip())), '')
            if not head:
                head = next((ln.strip() for ln in msg.splitlines() if ln.strip() and not re.match(r'^(Space Weather Message Code|Serial Number|Issue Time)', ln.strip())), a.get('product_id') or '')
            scale = re.search(r'NOAA Scale:\s*([GRS]\d)', msg)
            items.append({'id': a.get('product_id'), 't': t.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'titulo': head[:140], 'escala': scale.group(1) if scale else '', 'texto': re.sub(r'\s+', ' ', msg)[:700]})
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
                try:
                    t = get(f'https://celestrak.org/NORAD/elements/gp.php?CATNR={sid}&FORMAT=tle', raw=True, timeout=30).decode().strip().splitlines()
                    sats.append({'id': sid, 'nome': nm, 'l1': t[1].strip(), 'l2': t[2].strip(), 'data': ISO})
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
               '&current=european_aqi,us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide,dust,uv_index&hourly=us_aqi&forecast_days=3&timezone=GMT')
        try:
            js = get(url, timeout=60); js = js if isinstance(js, list) else [js]
            for k, r in zip(part, js):
                cur = r.get('current') or {}
                v = [None if cur.get(x) is None else round(cur.get(x)) for x in ('us_aqi', 'european_aqi', 'pm2_5', 'pm10', 'ozone', 'nitrogen_dioxide', 'dust')]
                v.append(None if cur.get('uv_index') is None else round(cur['uv_index'], 1))
                serie = ((r.get('hourly') or {}).get('us_aqi') or [])[:72:3]
                if serie and all(x is not None for x in serie): v.append(e2(serie))
                for ci in grid[k]: out[ci] = v
        except Exception:
            fails += 1
        pausa(0.8)
    STATUS['Open-Meteo (ar)'] = {'pontos': len(keys), 'lotes_falhos': fails}
    return {'atualizado': ISO, 't0': NOW.strftime('%Y-%m-%dT00:00Z'), 'campos': ['us_aqi', 'eu_aqi', 'pm2_5', 'pm10', 'o3', 'no2', 'poeira', 'uv', 'serie_aqi_3h'], 'q': {str(k): v for k, v in out.items()}}

# ---------------------------------------------------------------- novas fontes (dez/2026)
def _tag(x, t):
    m = re.search(r'<' + t + r'[^>]*>(.*?)</' + t + '>', x, re.S)
    return m.group(1).strip() if m else ''

def _unhtml(s):
    import html as _h
    s = _h.unescape(_h.unescape(s or ''))
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', s)).strip()

def tsunamis(states, geoms, tree):
    """Boletins dos centros de alerta de tsunami da NOAA (NTWC e PTWC)."""
    n = 0; seen = set()
    for code, centro in (('PAAQ', 'NTWC — Centro Nacional de Alerta de Tsunami (Alasca)'), ('PHEB', 'PTWC — Centro de Alerta de Tsunami do Pacífico (Havaí)')):
        x = get(f'https://www.tsunami.gov/events/xml/{code}Atom.xml', raw=True, timeout=40).decode('utf-8', 'replace')
        for e in re.findall(r'<entry>(.*?)</entry>', x, re.S):
            t = pdt(_tag(e, 'updated'))
            if not t or NOW - t > timedelta(days=3):
                continue
            try:
                lat = float(_tag(e, 'geo:lat')); lng = float(_tag(e, 'geo:long'))
            except ValueError:
                continue
            summ = _tag(e, 'summary')
            cat = (re.search(r'Category:</strong>\s*([^<]+)', summ) or [None, ''])[1].strip()
            mag = re.search(r'Magnitude:\s*</strong>\s*([\d.]+)', summ)
            mag = float(mag.group(1)) if mag else 0
            note = _unhtml((re.search(r'<b>Note:</b>(.*?)<br', summ, re.S) or [None, ''])[1])
            link = re.search(r'href="(https://www\.tsunami\.gov/events/[^"]+\.txt)"', e)
            sev = {'Warning': 4, 'Threat': 4, 'Advisory': 3, 'Watch': 3}.get(cat, 1)
            if sev == 1 and mag < 6.5:
                continue  # boletins informativos de sismos pequenos não entram
            key = (round(lat, 1), round(lng, 1), cat)
            if key in seen: continue
            seen.add(key)
            si, km = locate(lat, lng, states, geoms, tree, 500)
            st = states[si] if si is not None else None
            cat_pt = {'Warning': 'Alerta de tsunami', 'Threat': 'Ameaça de tsunami', 'Advisory': 'Aviso de tsunami', 'Watch': 'Vigilância de tsunami', 'Information': 'Boletim informativo'}.get(cat, cat or 'Boletim')
            reg = _tag(e, 'title')
            danger = 'Sem perigo de tsunami, segundo o centro de alerta.' if 'NO tsunami' in note else (note[:240] if note else '')
            add({'id': f"ts-{code.lower()}-{t.strftime('%Y%m%d%H%M')}", 'titulo': f"{cat_pt} — {reg[:60]}", 'pais': st['pais'] if st else 'Oceano', 'categoria': 'Tsunami',
                 'severidade': sev, 'lat': lat, 'lng': lng, 'local': reg, 'resumo': f"{cat_pt} emitido pelo {centro.split(' — ')[0]} após sismo de magnitude preliminar {mag:.1f}. {danger}".strip(),
                 'contexto': 'Os centros de alerta da NOAA emitem boletins minutos após grandes sismos submarinos. Alerta (warning) pede evacuação de áreas costeiras; aviso (advisory) indica correntes fortes; vigilância (watch) significa que a ameaça ainda está sendo avaliada.',
                 'atualizado': t.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'inicio': t.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
                 'eventos': [{'data': t.strftime('%Y-%m-%d'), 'texto': f"{cat_pt} emitido ({fmt_br(t)})."}],
                 'numeros': [{'r': 'Magnitude preliminar', 'v': f'{mag:.1f}'}, {'r': 'Categoria', 'v': cat_pt}],
                 'fontes': [{'n': centro, 'u': link.group(1) if link else 'https://www.tsunami.gov/'}, {'n': 'tsunami.gov', 'u': 'https://www.tsunami.gov/'}],
                 'fonte': 'NOAA Tsunami', 'atores': [centro.split(' — ')[0]], 'paises': [st['a2']] if st else []})
            n += 1
    STATUS['NOAA Tsunami'] = {'ok': n}

VO_TIPO = {'New Eruptive Activity': ('Nova atividade eruptiva', 3, 'escalando'), 'New Activity/Unrest': ('Nova atividade ou agitação', 2, 'escalando'),
           'Continuing Activity': ('Atividade contínua', 1, 'estável'), 'Continuing Eruptive Activity': ('Erupção em curso', 2, 'estável')}
MESES_EN = {'January': 'janeiro', 'February': 'fevereiro', 'March': 'março', 'April': 'abril', 'May': 'maio', 'June': 'junho', 'July': 'julho', 'August': 'agosto',
            'September': 'setembro', 'October': 'outubro', 'November': 'novembro', 'December': 'dezembro'}
def periodo_pt(p):
    p = re.sub(r'(\d{1,2}) (' + '|'.join(MESES_EN) + r')', lambda m: f"{m.group(1)} de {MESES_EN[m.group(2)]}", p)
    p = re.sub(r' (\d{4})$', r' de \1', p)
    return p.replace('-', ' a ')

def volcanoes(states, geoms, tree):
    """Relatório semanal de atividade vulcânica (Smithsonian GVP / USGS)."""
    x = get('https://volcano.si.edu/news/WeeklyVolcanoRSS.xml', raw=True, timeout=60).decode('latin-1', 'replace')
    old = [v for v in EVS if v['categoria'] == 'Vulcão']
    n = 0
    for it in re.findall(r'<item>(.*?)</item>', x, re.S):
        title = _unhtml(_tag(it, 'title'))
        m = re.match(r'(.+?) \((.+?)\) - Report for (.+?) - (.+)$', title)
        pt = _tag(it, 'georss:point').split()
        if not m or len(pt) != 2:
            continue
        nome, pais_en, periodo, tipo = m.groups()
        lat, lng = float(pt[0]), float(pt[1])
        tipo_pt, sev, tend = VO_TIPO.get(tipo.strip(), (tipo, 2, 'estável'))
        periodo = periodo_pt(periodo)
        desc = _unhtml(_tag(it, 'description'))
        acc = re.search(r'Aviation Color Code (?:was|remained at|was raised to|was lowered to|is)\s+(\w+)', desc)
        acc = acc.group(1).capitalize() if acc else ''
        sev = max(sev, {'Red': 4, 'Orange': 3}.get(acc, 0))
        dup = next((v for v in old if hav(lat, lng, v['lat'], v['lng']) < 30), None)
        guid = _tag(it, 'guid')
        fonte_gvp = {'n': f'Smithsonian GVP — relatório semanal ({periodo})', 'u': guid if guid.startswith('https://') else 'https://volcano.si.edu/reports_weekly.cfm'}
        resumo_pt = f"{tipo_pt} relatada no período de {periodo}" + (f"; código de cor para aviação: {({'Red':'vermelho','Orange':'laranja','Yellow':'amarelo','Green':'verde'}).get(acc, acc)}" if acc else '') + '.'
        if dup:
            dup['severidade'] = max(dup['severidade'], sev); dup['fontes'].append(fonte_gvp)
            dup['contexto'] = (dup.get('contexto', '') + ' Relatório semanal do Smithsonian: ' + resumo_pt).strip()
            continue
        si, km = locate(lat, lng, states, geoms, tree, 300)
        st = states[si] if si is not None else None
        src = re.search(r'Sources?: (.+)$', desc)
        add({'id': 'vo-' + norm(nome).replace(' ', '-'), 'titulo': f"Vulcão {nome}", 'pais': st['pais'] if st else pais_en, 'categoria': 'Vulcão', 'severidade': sev, 'tendencia': tend,
             'lat': lat, 'lng': lng, 'local': (st['n'] + ', ' + st['pais']) if st else pais_en, 'resumo': f"Vulcão {nome}: {resumo_pt}",
             'contexto': 'Trecho do relatório original (em inglês): ' + desc[:600] + ('…' if len(desc) > 600 else ''),
             'atualizado': ISO, 'inicio': ISO, 'eventos': [{'data': NOW.strftime('%Y-%m-%d'), 'texto': f"{tipo_pt} ({periodo})."}],
             'numeros': [{'r': 'Situação', 'v': tipo_pt}] + ([{'r': 'Código de aviação', 'v': acc}] if acc else []),
             'fontes': [fonte_gvp], 'fonte': 'Smithsonian GVP', 'atores': [src.group(1)[:80]] if src else [],
             'estados': [st['id']] if st and km == 0 else [], 'paises': [st['a2']] if st else []})
        n += 1
    STATUS['Smithsonian GVP'] = {'ok': n}

def emsc(states, geoms, tree):
    """Sismos M4,5+ do EMSC (Europa-Mediterrâneo) que o USGS ainda não publicou."""
    d = get('https://www.seismicportal.eu/fdsnws/event/1/query?format=json&minmag=4.5&limit=400&start=' + (NOW - timedelta(days=4)).strftime('%Y-%m-%dT%H:%M:%S'), timeout=60)['features']
    usgs = [(v['lat'], v['lng'], pdt(v['inicio'])) for v in EVS if v['categoria'] == 'Terremoto']
    n = 0
    for f in d:
        p = f['properties']; lat, lng, dep, m = p['lat'], p['lon'], p.get('depth') or 0, p.get('mag') or 0
        t = pdt(p['time'][:19] + 'Z')
        if not t or any(hav(lat, lng, a, b) < 200 and abs((c or t) - t) < timedelta(minutes=5) for a, b, c in usgs):
            continue
        si, km = locate(lat, lng, states, geoms, tree, 300)
        st = states[si] if si is not None else None
        reg = lugar((p.get('flynn_region') or '').title())
        sev = 4 if m >= 7 else 3 if m >= 6 else 2 if m >= 5.5 else 1
        add({'id': 'emsc-' + str(p.get('unid') or f.get('id')), 'titulo': f"Terremoto M{m:.1f} — {reg[:60]}", 'pais': st['pais'] if st else (reg.split(',')[-1].strip() or 'Oceano'), 'categoria': 'Terremoto',
             'severidade': sev, 'lat': lat, 'lng': lng, 'local': reg, 'resumo': f"Terremoto de magnitude {m:.1f} ({p.get('magtype') or ''}) a {dep:.0f} km de profundidade, {reg}. Registrado pelo EMSC; ainda não consta na lista M4,5+ do USGS.",
             'contexto': f"Autoria da localização: {p.get('auth') or 'EMSC'}. O EMSC reúne dados de mais de 80 redes sismológicas e costuma publicar sismos da Europa, do Mediterrâneo e da América Latina antes do USGS.",
             'atualizado': (pdt((p.get('lastupdate') or '')[:19] + 'Z') or t).astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'inicio': t.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
             'eventos': [{'data': t.strftime('%Y-%m-%d'), 'texto': f'Abalo M{m:.1f} a {dep:.0f} km de profundidade ({fmt_br(t)}).', 'lat': lat, 'lng': lng, 'local': reg}],
             'numeros': [{'r': 'Magnitude', 'v': f"{m:.1f} {p.get('magtype') or ''}".strip()}, {'r': 'Profundidade', 'v': f'{dep:.0f} km'}],
             'fontes': [{'n': 'EMSC — página do evento', 'u': f"https://www.emsc-csem.org/Earthquake_information/earthquake.php?id={p.get('source_id')}" if p.get('source_id') else 'https://www.emsc-csem.org/'}],
             'fonte': 'EMSC', 'estados': [st['id']] if st and km == 0 else [], 'paises': [st['a2']] if st else [], 'mag': m})
        n += 1
    STATUS['EMSC'] = {'ok': n, 'recebidos': len(d)}

def nhc(states, geoms, tree):
    """Ciclones ativos no Atlântico e no Pacífico leste/central (NOAA NHC)."""
    d = get('https://www.nhc.noaa.gov/CurrentStorms.json', timeout=40).get('activeStorms') or []
    gd_tc = [v for v in EVS if v['categoria'] == 'Ciclone tropical']
    CL = {'TD': 'Depressão tropical', 'TS': 'Tempestade tropical', 'HU': 'Furacão', 'MH': 'Furacão maior', 'STD': 'Depressão subtropical', 'STS': 'Tempestade subtropical',
          'PTC': 'Potencial ciclone tropical', 'PC': 'Pós-tropical', 'TY': 'Tufão'}
    n = 0
    for s in d:
        try:
            lat, lng = float(s['latitudeNumeric']), float(s['longitudeNumeric'])
        except Exception:
            continue
        kt = int(s.get('intensity') or 0); kmh = round(kt * 1.852)
        cls = CL.get(s.get('classification'), s.get('classification') or 'Ciclone')
        sev = 4 if kt >= 96 else 3 if kt >= 64 else 2
        nome = s.get('name') or ''
        adv = (s.get('publicAdvisory') or {}).get('url') or 'https://www.nhc.noaa.gov/'
        nums = [{'r': 'Vento sustentado', 'v': f'{kmh} km/h ({kt} nós)'}]
        if s.get('pressure'): nums.append({'r': 'Pressão central', 'v': f"{s['pressure']} hPa"})
        if s.get('movementSpeed'): nums.append({'r': 'Deslocamento', 'v': f"{dirpt(s.get('movementDir') or '') if isinstance(s.get('movementDir'), str) else str(s.get('movementDir')) + '°'} a {round(int(s['movementSpeed']) * 1.609)} km/h"})
        dup = next((v for v in gd_tc if norm(nome) and norm(nome) in norm(v['titulo'])), None)
        if dup:
            dup['severidade'] = max(dup['severidade'], sev); dup['numeros'] = nums + dup['numeros']; dup['fontes'].insert(0, {'n': 'NOAA NHC — boletim público', 'u': adv})
            dup['lat'], dup['lng'] = lat, lng
            continue
        si, km = locate(lat, lng, states, geoms, tree, 500)
        st = states[si] if si is not None else None
        add({'id': 'nhc-' + str(s.get('id')), 'titulo': f"{cls} {nome}".strip(), 'pais': st['pais'] if st else 'Oceano', 'categoria': 'Ciclone tropical', 'severidade': sev,
             'lat': lat, 'lng': lng, 'local': (st['n'] + ', ' + st['pais']) if st else 'Oceano', 'resumo': f"{cls} {nome} com ventos de {kmh} km/h, segundo o Centro Nacional de Furacões dos EUA.",
             'contexto': 'Escala Saffir-Simpson: furacão a partir de 119 km/h; furacão maior (categoria 3+) a partir de 178 km/h.', 'atualizado': (pdt(s.get('lastUpdate')) or NOW).astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
             'inicio': ISO, 'numeros': nums, 'fontes': [{'n': 'NOAA NHC — boletim público', 'u': adv}], 'fonte': 'NOAA NHC', 'paises': [st['a2']] if st else []})
        n += 1
    STATUS['NOAA NHC'] = {'ok': n, 'ativos': len(d)}

def collect_fires(states, geoms, tree):
    """Focos de calor das últimas 24 h (NASA FIRMS, VIIRS NOAA-20; MODIS como reserva) agregados por Estado e em grade de 1 grau."""
    from shapely.geometry import Point
    rows, sat = None, ''
    for url, nm in (('https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-20-viirs-c2/csv/J1_VIIRS_C2_Global_24h.csv', 'VIIRS NOAA-20'),
                    ('https://firms.modaps.eosdis.nasa.gov/data/active_fire/suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_Global_24h.csv', 'VIIRS Suomi NPP'),
                    ('https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_Global_24h.csv', 'MODIS')):
        try:
            txt = get(url, raw=True, timeout=180).decode('utf-8', 'replace').splitlines()
            if len(txt) > 100:
                rows, sat = txt, nm; break
        except Exception as e:
            log('FIRMS falhou', nm, str(e)[:60])
    if not rows:
        STATUS['NASA FIRMS'] = {'erro': 'sem dados'}; return None
    hdr = rows[0].split(','); il, io_, ic, ifr = hdr.index('latitude'), hdr.index('longitude'), hdr.index('confidence'), hdr.index('frp')
    grid, per = {}, {}
    total = 0
    for ln in rows[1:]:
        c = ln.split(',')
        if len(c) < len(hdr): continue
        conf = c[ic]
        if conf in ('l', 'low') or (conf.isdigit() and int(conf) < 30):
            continue
        try:
            la, lo, fr = float(c[il]), float(c[io_]), float(c[ifr] or 0)
        except ValueError:
            continue
        total += 1
        k = (math.floor(la) + 0.5, math.floor(lo) + 0.5)
        g = grid.setdefault(k, [0, 0.0]); g[0] += 1; g[1] += fr
        pt = Point(lo, la); si = None
        for i in tree.query(pt):
            if geoms[i].contains(pt):
                si = i; break
        if si is not None:
            p = per.setdefault(si, [0, 0.0]); p[0] += 1; p[1] += fr
    STATUS['NASA FIRMS'] = {'ok': total, 'satelite': sat, 'estados': len(per)}
    top = sorted(per.items(), key=lambda kv: -kv[1][0])
    for si, (cnt, frp) in top[:20]:
        if cnt < 400: break
        st = states[si]
        sev = 3 if cnt >= 3000 else 2 if cnt >= 1000 else 1
        add({'id': f"fc-{st['id']}", 'titulo': f"Focos de calor — {st['n']}, {st['pais']}", 'pais': st['pais'], 'categoria': 'Focos de calor', 'severidade': sev,
             'lat': st['lat'], 'lng': st['lng'], 'local': f"{st['n']}, {st['pais']}",
             'resumo': f"{cnt:,} focos de calor detectados por satélite nas últimas 24 horas em {st['n']} ({sat}).".replace(',', '.'),
             'contexto': 'Focos de calor são pontos com temperatura anormalmente alta vistos pelos satélites; a maioria corresponde a queimadas e incêndios na vegetação, mas também pode incluir indústrias e vulcões. A potência radiativa (FRP) indica a intensidade do fogo.',
             'atualizado': ISO, 'inicio': ISO, 'numeros': [{'r': 'Focos em 24 h', 'v': f"{cnt:,}".replace(',', '.')}, {'r': 'Potência radiativa total', 'v': f"{frp/1000:,.1f} GW".replace(',', 'X').replace('.', ',').replace('X', '.')}],
             'fontes': [{'n': 'NASA FIRMS — mapa de focos', 'u': f"https://firms.modaps.eosdis.nasa.gov/map/#d:24hrs;@{st['lng']:.1f},{st['lat']:.1f},7.0z"}],
             'fonte': 'NASA FIRMS', 'estados': [st['id']], 'paises': [st['a2']]})
    return {'atualizado': ISO, 'satelite': sat, 'total': total,
            'grade': [[k[0], k[1], v[0], round(v[1])] for k, v in sorted(grid.items(), key=lambda kv: -kv[1][0])[:2500]],
            'estados': {states[si]['id']: [v[0], round(v[1])] for si, v in per.items()}}

def _series_last(d, year):
    s = next((x for x in d if x.get('name') == year), None)
    if not s: return None, None
    vals = s['data']; idx = max((i for i, v in enumerate(vals) if v is not None), default=None)
    return idx, vals

def _climate_json(url, nome):
    d = get(url, timeout=90)
    yr = str(NOW.year)
    idx, cur = _series_last(d, yr)
    if idx is None:
        yr = str(NOW.year - 1); idx, cur = _series_last(d, yr)
    clim = next((x['data'] for x in d if x.get('name') == '1991-2020'), None)
    prev = next((x['data'] for x in d if x.get('name') == str(int(yr) - 1)), None)
    rec = None
    for x in d:
        if re.fullmatch(r'\d{4}', x.get('name') or '') and x['name'] != yr and idx < len(x['data']) and x['data'][idx] is not None:
            if rec is None or x['data'][idx] > rec[1]: rec = (x['name'], x['data'][idx])
    data = (datetime(int(yr), 1, 1) + timedelta(days=idx)).strftime('%Y-%m-%d')
    a = max(0, idx - 89)
    return {'nome': nome, 'data': data, 'valor': cur[idx], 'clim': clim[idx] if clim else None, 'anomalia': round(cur[idx] - clim[idx], 2) if clim else None,
            'ano_passado': prev[idx] if prev and idx < len(prev) else None, 'recorde_dia': rec,
            'serie': [cur[i] for i in range(a, idx + 1)], 'serie_clim': [clim[i] for i in range(a, idx + 1)] if clim else []}

def collect_indicators():
    """Indicadores globais do clima: temperatura do ar e do mar, CO2, gelo marinho e El Niño/La Niña."""
    out = {'atualizado': ISO}; ok = []
    try:
        out['temp_ar'] = _climate_json('https://climatereanalyzer.org/clim/t2_daily/json/era5_world_t2_day.json', 'Temperatura média do ar à superfície (mundo, ERA5)'); ok.append('temp_ar')
    except Exception as e: log('ind temp_ar', e)
    try:
        out['temp_mar'] = _climate_json('https://climatereanalyzer.org/clim/sst_daily/json_2clim/oisst2.1_world2_sst_day.json', 'Temperatura da superfície do mar (60°S–60°N, NOAA OISST)'); ok.append('temp_mar')
    except Exception as e: log('ind temp_mar', e)
    try:
        rows = [ln.split(',') for ln in get('https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_daily_mlo.csv', raw=True, timeout=60).decode().splitlines() if ln and not ln.startswith('#')]
        rows = [(f'{int(r[0]):04d}-{int(r[1]):02d}-{int(r[2]):02d}', float(r[4])) for r in rows if len(r) >= 5]
        last = rows[-1]; ly = (datetime.strptime(last[0], '%Y-%m-%d') - timedelta(days=365)).strftime('%Y-%m-%d')
        prev = min(rows, key=lambda r: abs((datetime.strptime(r[0], '%Y-%m-%d') - datetime.strptime(ly, '%Y-%m-%d')).days))
        out['co2'] = {'nome': 'CO₂ na atmosfera (Mauna Loa, Havaí)', 'data': last[0], 'valor': last[1], 'ano_passado': prev[1], 'serie': [r[1] for r in rows[-90:]], 'datas': [rows[-90][0], last[0]]}; ok.append('co2')
    except Exception as e: log('ind co2', e)
    for hemi, nome in (('north', 'Gelo marinho do Ártico'), ('south', 'Gelo marinho da Antártida')):
        try:
            h = hemi[0].upper()
            base = f'https://noaadata.apps.nsidc.org/NOAA/G02135/{hemi}/daily/data/'
            rows = []
            for ln in get(base + f'{h}_seaice_extent_daily_v4.0.csv', raw=True, timeout=90).decode().splitlines()[2:]:
                c = [x.strip() for x in ln.split(',')[:4]]
                try: rows.append((datetime(int(c[0]), int(c[1]), int(c[2])), float(c[3])))
                except Exception: pass
            clim = {}
            for ln in get(base + f'{h}_seaice_extent_climatology_1981-2010_v4.0.csv', raw=True, timeout=60).decode().splitlines()[2:]:
                c = [x.strip() for x in ln.split(',')]
                try: clim[int(c[0])] = float(c[1])
                except Exception: pass
            rows = [r for r in rows if r[1] > 0]
            last = rows[-1]; doy = min(365, last[0].timetuple().tm_yday)
            ly = [r for r in rows if abs((r[0] - (last[0] - timedelta(days=365))).days) <= 1]
            tail = rows[-90:]
            out['gelo_' + hemi[0]] = {'nome': nome, 'data': last[0].strftime('%Y-%m-%d'), 'valor': last[1], 'clim': clim.get(doy), 'anomalia': round(last[1] - clim[doy], 3) if doy in clim else None,
                                      'ano_passado': ly[0][1] if ly else None, 'serie': [r[1] for r in tail], 'serie_clim': [clim.get(min(365, r[0].timetuple().tm_yday)) for r in tail], 'unidade': 'milhões de km²'}
            ok.append('gelo_' + hemi[0])
        except Exception as e: log('ind gelo', hemi, e)
    try:
        txt = get('https://www.cpc.ncep.noaa.gov/data/indices/wksst9120.for', raw=True, timeout=60).decode()
        wk = []
        for ln in txt.splitlines():
            m = re.match(r'\s*(\d{2}[A-Z]{3}\d{4})\s+(.*)', ln)
            if not m: continue
            v = [float(x) for x in re.findall(r'-?\d+\.\d', m.group(2))]
            if len(v) == 8: wk.append((datetime.strptime(m.group(1).title(), '%d%b%Y').strftime('%Y-%m-%d'), v))
        last = wk[-1][1]; a34 = last[5]
        fase = 'El Niño forte' if a34 >= 1.5 else 'El Niño moderado' if a34 >= 1.0 else 'El Niño fraco' if a34 >= 0.5 else 'La Niña forte' if a34 <= -1.5 else 'La Niña moderada' if a34 <= -1.0 else 'La Niña fraca' if a34 <= -0.5 else 'Neutro'
        out['enso'] = {'nome': 'Anomalia semanal no Niño 3.4 (Pacífico equatorial)', 'data': wk[-1][0], 'valor': a34, 'sst': last[4], 'nino12': last[1], 'nino3': last[3], 'nino4': last[7], 'fase': fase,
                       'serie': [w[1][5] for w in wk[-26:]], 'datas': [wk[-26][0], wk[-1][0]]}; ok.append('enso')
    except Exception as e: log('ind enso', e)
    STATUS['Indicadores globais'] = {'ok': len(ok), 'de': 6}
    return out

def space_extra(sp):
    """Previsão do Kp para 3 dias, probabilidade de erupções solares e fluxo de prótons."""
    try:
        f = get('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json')
        rows = f[1:] if f and isinstance(f[0], list) else f
        pr = []
        for r in rows:
            if isinstance(r, dict): t, k, o = r.get('time_tag'), r.get('kp'), r.get('observed')
            else: t, k, o = r[0], r[1], r[2]
            if o == 'predicted': pr.append([t, float(k)])
        sp['kpPrev'] = pr[:24]
    except Exception as e: log('kp prev', e)
    try:
        p = get('https://services.swpc.noaa.gov/json/solar_probabilities.json')
        p = sorted(p, key=lambda x: x.get('date', ''))[-1]
        sp['flares'] = {'data': p.get('date'), 'C': [p.get('c_class_1_day'), p.get('c_class_2_day'), p.get('c_class_3_day')], 'M': [p.get('m_class_1_day'), p.get('m_class_2_day'), p.get('m_class_3_day')],
                        'X': [p.get('x_class_1_day'), p.get('x_class_2_day'), p.get('x_class_3_day')], 'protons': [p.get('10mev_protons_1_day'), p.get('10mev_protons_2_day'), p.get('10mev_protons_3_day')]}
    except Exception as e: log('flares', e)
    try:
        p = get('https://services.swpc.noaa.gov/json/goes/primary/integral-protons-1-day.json')
        p10 = [x for x in p if x.get('energy') == '>=10 MeV']
        if p10: sp['protons'] = {'t': p10[-1]['time_tag'], 'fluxo': round(p10[-1]['flux'], 2), 'max24h': round(max(x['flux'] for x in p10), 2)}
    except Exception as e: log('protons', e)
    return sp

# ---------------------------------------------------------------- principal
FONTE_EV = {'NWS (EUA)': 'NWS'}   # nome no STATUS -> campo `fonte` dos eventos, quando são diferentes

def eventos_mantidos(falhas):
    """Fonte que falhou inteira: continuam no ar os eventos dela que ainda valem (até 3 dias, ou até o fim do alerta)."""
    velhos = antes('eventos.json') or []
    quando = ((antes('meta.json') or {}).get('atualizadoEm') or '')
    tem = {v['id'] for v in EVS}
    for nome in falhas:
        n = 0
        for v in velhos:
            if v.get('fonte') != FONTE_EV.get(nome, nome) or v['id'] in tem:
                continue
            fim = pdt(v.get('fim'))
            if (fim and fim < NOW) or (not fim and NOW - (pdt(v.get('mantido_desde') or quando) or NOW) > timedelta(days=3)):
                continue
            v.setdefault('mantido_desde', quando); EVS.append(v); n += 1
        if n:
            manter(nome, {'atualizado': quando}, f'{n} eventos mantidos')

def so_sistemas():
    """Refaz sistemas.json com os textos revisados, usando os eventos da coleta que já está na pasta."""
    EVS[:] = antes('eventos.json') or []
    sp = antes('espaco.json') or {}
    novo = link_systems(sp)
    iso = (antes('meta.json') or {}).get('atualizadoEm') or ISO
    for r in novo:
        r['atualizado'] = iso
    dump('sistemas.json', novo)

def main():
    if '--sistemas' in sys.argv:
        so_sistemas(); return
    t0 = time.time()
    os.makedirs(OUT, exist_ok=True)
    prazo(.45)   # eventos e alertas
    states, geoms, tree = load_states()
    est = [{k: s[k] for k in ('id', 'n', 'a2', 'pais', 'tipo', 'lat', 'lng', 'tz')} for s in states]
    # GDACS primeiro (usado para cruzar com USGS)
    try:
        gd = get('https://www.gdacs.org/gdacsapi/api/events/geteventlist/EVENTS4APP', timeout=90)['features']
    except Exception as e:
        gd = None
    sem_gdacs, gd = gd is None, gd or []
    for name, fn, args in (('USGS', quakes, (states, geoms, tree, gd)), ('GDACS', gdacs, (states, geoms, tree, gd)), ('NASA EONET', eonet, (states, geoms, tree)),
                           ('INMET', inmet, (states,)), ('NWS (EUA)', nws, (states,)), ('MeteoAlarm', meteoalarm, (states,)),
                           ('NOAA NHC', nhc, (states, geoms, tree)), ('Smithsonian GVP', volcanoes, (states, geoms, tree)), ('EMSC', emsc, (states, geoms, tree)),
                           ('NOAA Tsunami', tsunamis, (states, geoms, tree))):
        try:
            fn(*args)
        except Exception as e:
            import traceback; traceback.print_exc()
            STATUS[name] = {'erro': repr(e)[:100]}
    try:
        focos = collect_fires(states, geoms, tree)
    except Exception as e:
        import traceback; traceback.print_exc(); focos = None; STATUS['NASA FIRMS'] = {'erro': repr(e)[:100]}
    if sem_gdacs: STATUS['GDACS'] = {'erro': 'sem resposta'}
    if not (STATUS.get('MeteoAlarm') or {}).get('feeds'): STATUS['MeteoAlarm'] = {'erro': 'sem resposta'}
    eventos_mantidos([k for k, v in list(STATUS.items()) if v.get('erro')])
    sp = space_extra(space())
    sistemas = link_systems(sp)
    log(len(EVS), 'eventos')
    # previsão nos Estados
    prazo(.85)
    order, cell_of, wx = collect_weather(states)
    for i, s in enumerate(est):
        s['c'] = cell_of[i]
    prazo(1)
    agora, prev, T0 = [], [], None
    for c, w in zip(order, wx):
        if not w:
            agora.append(None); prev.append(None); continue
        H = w['H']; T0 = T0 or w['t0']
        linha = [e2(H['t'], 1000), e1(H['s']), e2(H['p']) if any(H['p']) else '', e2(H['w']), ''.join(_CH[int(d % 360) // 4] for d in H['d']), e2(H['g']) if any(H['g']) else '', e1(H['u'], 2)]
        if w['t0'] != T0: linha.append(w['t0'])
        agora.append(linha)
        prev.append({'t0': w['t0'], 'H': {k: H[k] for k in ('t', 's', 'p', 'w', 'h', 'a', 'u', 'c', 'b')}, 'D': w['D'], 'z': w['alt']})
    pub = list(PUBLICAR)
    def grava(nome, novo, bom, fonte, motivo='poucos dados'):
        """Publica o que veio bom; senão mantém no ar o arquivo anterior."""
        if bom:
            dump(nome, novo); pub.insert(-1, nome); return
        manter(fonte, antes(nome), motivo)
    grava('focos.json', focos, bool(focos), 'NASA FIRMS')
    ind = collect_indicators(); velho = antes('indicadores.json') or {}
    falta = [k for k in ('temp_ar', 'temp_mar', 'co2', 'gelo_n', 'gelo_s', 'enso') if k not in ind]
    for k in falta:
        if k in velho: ind[k] = velho[k]
    if falta: manter('Indicadores globais', velho, 'mantidos: ' + ', '.join(falta))
    grava('indicadores.json', ind, len(ind) > 3, 'Indicadores globais')
    # águas e céu
    try:
        opts = ocean_points(); log(len(opts), 'pontos oceânicos')
    except Exception as e:
        opts = [tuple(p) for p in (antes('mar_vento.json') or {}).get('pts', [])]; STATUS['Oceanos'] = {'erro': str(e)[:80]}
    if opts:
        v = collect_sea_wind(opts); grava('mar_vento.json', v, STATUS['MET Norway (mar)']['ok'] > len(opts) * .8, 'MET Norway (mar)')
        m = collect_marine(opts); velho = antes('mar_correntes.json') or {}
        if velho.get('pts') == m['pts']:
            for i, r in enumerate(m['v']):
                if r is None: m['v'][i] = velho['v'][i]
        grava('mar_correntes.json', m, STATUS['Open-Meteo Marine']['ok'] > 100, 'Open-Meteo Marine')
    n = collect_shipping(); grava('navegacao.json', n, len(n['passagens']) >= 20, 'IMF PortWatch', STATUS['IMF PortWatch'].get('erro', 'poucas passagens'))
    c = collect_sky(); velho = antes('ceu.json') or {}
    for k in ('alertas', 'bolidos', 'asteroides', 'satelites'):
        if not c.get(k) and velho.get(k) and k != 'alertas': c[k] = velho[k]; manter('Céu (SWPC, JPL, TLE)', velho, k)
    grava('ceu.json', c, bool(c.get('satelites')), 'Céu (SWPC, JPL, TLE)')
    r = collect_rivers(); velho = antes('rios_vazao.json') or {}
    tem = {x['id'] for x in r['estacoes']}
    grava('rios_vazao.json', r, len(tem) >= 30, 'GloFAS (rios)')
    a = collect_air_slow(order); velho = antes('ar.json') or {}
    if a['q'] and velho.get('q'):
        for k, v in velho['q'].items(): a['q'].setdefault(k, v[:8])
    grava('ar.json', a, len(a['q']) > 1000, 'Open-Meteo (ar)')
    if '--estatico' in sys.argv or not os.path.exists(os.path.join(OUT, 'rotas.json')):
        try:
            build_static_geo(); pub += ['rotas.json', 'rios_geo.json']
        except Exception as e:
            STATUS['Geometria estática'] = {'erro': str(e)[:80]}
    dump('estados.json', est); pub.insert(-1, 'estados.json')
    dump('agora.json', {'atualizado': ISO, 't0': T0, 'sym': SYM, 'cel': agora})
    os.makedirs(os.path.join(OUT, 'previsao'), exist_ok=True)
    for k in range(0, len(prev), 128):
        nome = f'previsao/{k // 128:02d}.json'
        with open(os.path.join(OUT, nome), 'w', encoding='utf-8') as f:
            json.dump({'atualizado': ISO, 'sym': SYM, 'de': k, 'cel': prev[k:k + 128]}, f, ensure_ascii=False, separators=(',', ':'))
        pub.insert(-1, nome)
    log('gravada a previsão em', (len(prev) + 127) // 128, 'partes')
    velho = antes('espaco.json') or {}
    for k in ('kp', 'aurora', 'kpPrev', 'flares', 'manchas', 'protons', 'vento', 'campo', 'raiosx', 'escalas'):
        if not sp.get(k) and velho.get(k): sp[k] = velho[k]; manter('NOAA SWPC', velho, k)
    # o INMET repete na lista de amanhã os avisos já em vigor: fica um de cada
    EVS[:] = list({v['id']: v for v in EVS}.values())
    EVS.sort(key=lambda v: (-v['severidade'], v['id']))
    dump('eventos.json', EVS)
    dump('sistemas.json', sistemas)
    dump('espaco.json', sp)
    dump('meta.json', {'atualizadoEm': ISO, 'duracao_s': round(time.time() - t0), 'completa': True, 'fontes': STATUS, 'eventos': len(EVS), 'estados': len(est), 'celulas': len(order),
                       'publicar': pub})
    log('pronto em', round(time.time() - t0), 's')

if __name__ == '__main__':
    main()
