"""Mantém conteudo/referencias.json completo e diz o que revisar hoje.

Uso: python3 -I coletor/referencias.py PASTA
1. Acrescenta à lista toda fonte citada em sistemas.json e ceu_eventos.json que ainda não esteja lá.
2. Imprime o que abrir hoje: todas as referências vivas, todo dia; as fixas (artigos, catálogos e
   edições encerradas, marcadas com "fixa": true) só quando nunca foram lidas ou a cada 30 dias.
A lista sai em ordem de prioridade: fontes dos textos do site e, depois, as lidas há mais tempo.
O que não couber no limite de 15 minutos do dia fica na frente da fila do dia seguinte.
A leitura em si é feita pela rotina (WebFetch), que então preenche `lida` e `publicada`.
"""
import json
import os
import sys
from datetime import date, timedelta

PASTA = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.getcwd()


def ler(nome):
    with open(os.path.join(PASTA, 'conteudo', nome), encoding='utf-8') as f:
        return json.load(f)


refs, sis, ceu = ler('referencias.json'), ler('sistemas.json'), ler('ceu_eventos.json')
tem = {r['u'] for r in refs['itens']}
novas = 0


def inclui(nome, url, tema):
    global novas
    if url and url not in tem:
        refs['itens'].append({'n': nome, 'u': url, 'nivel': 1, 'tema': tema, 'citada_por': '', 'lida': '', 'publicada': ''})
        tem.add(url)
        novas += 1


for grupo, tema in (('fen', 'Fenômenos'), ('org', 'Órgãos')):
    for e in sis[grupo]:
        for f in e.get('fontes', []):
            inclui(f['n'], f['u'], tema)
        for x in e.get('eventos', []):
            inclui(f"{e['nome']}: {x['texto'][:60]}", x.get('u'), tema)
for e in ceu:
    inclui(e['n'], e.get('u'), 'Céu')
if novas:
    with open(os.path.join(PASTA, 'conteudo', 'referencias.json'), 'w', encoding='utf-8') as f:
        json.dump(refs, f, ensure_ascii=False, indent=1)
print(novas, 'referência(s) nova(s);', len(refs['itens']), 'no total')

principais = {f['u'] for e in sis['fen'] for f in e['fontes']}
limite = (date.today() - timedelta(days=30)).isoformat()
hoje = [r for r in refs['itens'] if not r.get('fixa') or (r.get('lida') or '') < limite]
hoje.sort(key=lambda r: (r['u'] not in principais, r.get('lida') or '', r['nivel']))
print(f"Abrir hoje: {len(hoje)} (as marcadas com * sustentam textos do site: ler por inteiro). A ordem é de prioridade: o que não couber no tempo fica para amanhã.")
for r in hoje:
    print(f"{'*' if r['u'] in principais else '-'} [{r['nivel']}] {r['n']} | {r['u']} | última leitura: {r.get('lida') or 'nunca'}")
