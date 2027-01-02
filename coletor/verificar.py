"""Portão de qualidade do Globo do Clima: nada é publicado se este programa terminar com erro.

Uso: python3 -I coletor/verificar.py PASTA [--build]
  PASTA    pasta com index.html e os JSON recém-coletados
  --build  confere também a página, as imagens e os limites de peso (use antes de publicar código)
Saída: 0 = pode publicar; 1 = há erro. Avisos não impedem a publicação.
"""
import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone

PASTA = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.getcwd()
BUILD = '--build' in sys.argv
AGORA = datetime.now(timezone.utc)
ERROS, AVISOS = [], []

# Limites de peso (bytes): é o que mantém a página leve em computador modesto.
MAX_CODIGO = 260_000       # index.html + css + js próprios
MAX_ABERTURA = 6_500_000   # JSON baixados ao abrir a página
MAX_PARTE = 260_000        # cada parte de previsao/


def erro(x): ERROS.append(x)
def aviso(x): AVISOS.append(x)
def caminho(nome): return os.path.join(PASTA, nome)


def ler(nome, obrigatorio=True):
    try:
        with open(caminho(nome), encoding='utf-8') as f:
            return json.load(f)
    except Exception as e:
        (erro if obrigatorio else aviso)(f'{nome}: não abre ({type(e).__name__})')
        return None


def data(txt):
    try:
        d = datetime.fromisoformat(str(txt).replace('Z', '+00:00'))
        return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def confere_coleta():
    meta = ler('meta.json')
    if not meta:
        return
    t = data(meta.get('atualizadoEm'))
    if not t or AGORA - t > timedelta(hours=3) or t - AGORA > timedelta(minutes=10):
        erro(f"meta.json: a coleta não é de agora ({meta.get('atualizadoEm')})")
    if (meta.get('fontes', {}).get('MET Norway') or {}).get('ok', 0) < 3000:
        erro('MET Norway respondeu por menos de 3.000 células de previsão')
    if meta.get('eventos', 0) < 50:
        erro('menos de 50 eventos coletados')
    for nome, v in (meta.get('fontes') or {}).items():
        if v.get('mantido'):
            aviso(f"{nome}: sem dado novo, no ar o de {v['mantido']}")
            d = data(v['mantido'])
            if d and AGORA - d > timedelta(days=7):
                aviso(f'{nome}: parado há mais de 7 dias; procurar fonte substituta')
        elif v.get('erro'):
            aviso(f"{nome}: {v['erro']}")
    pub = meta.get('publicar') or []
    if not pub or pub[-1] != 'meta.json':
        erro('publicar: meta.json tem de ser o último da lista')
    for nome in pub:
        if not os.path.exists(caminho(nome)):
            erro(f'publicar: falta o arquivo {nome}')
    estados, agora = ler('estados.json'), ler('agora.json')
    if estados and agora:
        cel = agora.get('cel') or []
        if len(estados) < 4500:
            erro(f'estados.json: só {len(estados)} Estados')
        if any(not 0 <= s.get('c', -1) < len(cel) for s in estados):
            erro('estados.json aponta para células que não existem em agora.json')
        partes = sorted(n for n in os.listdir(caminho('previsao')) if n.endswith('.json')) if os.path.isdir(caminho('previsao')) else []
        esperadas = (len(cel) + 127) // 128
        if len(partes) < esperadas:
            erro(f'previsao/: {len(partes)} partes, esperava {esperadas}')
        for n in partes[:esperadas]:
            p = ler('previsao/' + n)
            if p and p.get('atualizado') != agora.get('atualizado'):
                erro(f'previsao/{n} é de outra coleta')
            if os.path.getsize(caminho('previsao/' + n)) > MAX_PARTE:
                erro(f'previsao/{n} passou de {MAX_PARTE // 1000} KB')
    eventos = ler('eventos.json') or []
    ids = [e.get('id') for e in eventos]
    if len(ids) != len(set(ids)):
        erro('eventos.json: há identificadores repetidos')
    for e in eventos:
        if not (isinstance(e.get('lat'), (int, float)) and -90 <= e['lat'] <= 90 and isinstance(e.get('lng'), (int, float)) and -180 <= e['lng'] <= 180):
            erro(f"evento {e.get('id')}: coordenada inválida")
        if data(e.get('fim')) and data(e['fim']) < AGORA - timedelta(hours=1):
            aviso(f"evento {e.get('id')}: já venceu ({e['fim']})")
        if not e.get('fontes'):
            aviso(f"evento {e.get('id')}: sem fonte")
    leve = ['agora.json', 'estados.json', 'eventos.json', 'sistemas.json', 'espaco.json', 'meta.json', 'mar_vento.json', 'mar_correntes.json', 'rios_vazao.json',
            'navegacao.json', 'ceu.json', 'ar.json', 'indicadores.json', 'focos.json', 'rotas.json', 'rios_geo.json', 'paises.json']
    peso = sum(os.path.getsize(caminho(n)) for n in leve if os.path.exists(caminho(n)))
    if peso > MAX_ABERTURA:
        erro(f'os dados de abertura somam {peso / 1e6:.1f} MB (máximo {MAX_ABERTURA / 1e6:.1f})')


def confere_conteudo():
    sis, refs, ceu = ler('conteudo/sistemas.json'), ler('conteudo/referencias.json'), ler('conteudo/ceu_eventos.json')
    if not (sis and refs and ceu):
        return
    urls = {r['u'] for r in refs['itens']}
    for r in refs['itens']:
        if not str(r.get('u', '')).startswith('https://') or r.get('nivel') not in (1, 2):
            erro(f"referência inválida: {r.get('n')}")
        if r.get('nivel') == 2 and not r.get('citada_por'):
            erro(f"referência de 2º nível sem dizer quem a cita: {r.get('n')}")
    if len(urls) != len(refs['itens']):
        erro('referencias.json: há endereços repetidos')
    for e in sis['fen'] + sis['org']:
        if not e.get('fontes'):
            erro(f"{e['id']}: sem fonte")
        for f in e.get('fontes', []):
            if f['u'] not in urls:
                erro(f"{e['id']}: a fonte {f['u']} não está em referencias.json")
        for x in e.get('eventos', []):
            if not re.fullmatch(r'\d{4}-\d\d-\d\d', x.get('data', '')):
                erro(f"{e['id']}: marco com data inválida ({x.get('data')})")
    for e in sis['fen']:
        d = data(e.get('verificado'))
        if not d:
            erro(f"{e['id']}: falta a data de conferência do texto")
        elif AGORA - d > timedelta(days=35):
            aviso(f"{e['id']}: texto conferido há mais de 35 dias")
    for e in ceu:
        if not data(e.get('t')) or not str(e.get('u', '')).startswith('https://'):
            erro(f"ceu_eventos.json: {e.get('n')} sem data ou sem fonte")
    if sum(1 for e in ceu if data(e.get('t')) and data(e['t']) > AGORA) < 3:
        aviso('ceu_eventos.json: menos de 3 fenômenos futuros; incluir os do próximo ano')


def confere_build():
    proprios = ['index.html', 'css/estilo.css', 'js/motor.js', 'js/app.js']
    for n in proprios + ['lib/topojson-client.min.js', 'lib/satellite.min.js', 'img/terra-mini.jpg', 'estrelas.json', 'REGRAS.md', 'coletor/coletar.py', 'coletor/paises_pt.json']:
        if not os.path.exists(caminho(n)):
            erro(f'build: falta {n}')
    peso = sum(os.path.getsize(caminho(n)) for n in proprios if os.path.exists(caminho(n)))
    if peso > MAX_CODIGO:
        erro(f'o código da página tem {peso // 1000} KB (máximo {MAX_CODIGO // 1000})')
    html = open(caminho('index.html'), encoding='utf-8').read()
    if not html.startswith('<!DOCTYPE html>'):
        erro('index.html tem de começar por <!DOCTYPE html>')
    for m in re.findall(r'(?:src|href)="((?:js|css|lib|img)/[^"]+)"', html):
        if not os.path.exists(caminho(m)):
            erro(f'index.html pede {m}, que não existe')


confere_coleta()
confere_conteudo()
if BUILD:
    confere_build()
for a in AVISOS: print('AVISO', a)
for e in ERROS: print('ERRO ', e)
print(f'{len(ERROS)} erro(s), {len(AVISOS)} aviso(s):', 'NÃO PUBLICAR' if ERROS else 'pode publicar')
sys.exit(1 if ERROS else 0)
