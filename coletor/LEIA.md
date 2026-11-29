# Globo do Clima: como atualizar os dados

O site é estático: `index.html` lê os arquivos JSON ao lado dele e os confere a cada 5 minutos.
Uma tarefa agendada roda o coletor a cada 3 horas e republica só os arquivos de dados.

## Passo a passo (sessão da tarefa agendada)

1. Baixe deste artefato, com read_file (parâmetro `paths`): `coletor/coletar.py.txt` e `coletor/paises_pt.json`.
   Salve como `/home/claude/clima/coletor/coletar.py` e `/home/claude/clima/coletor/paises_pt.json`.
2. `pip install --break-system-packages -q shapely timezonefinder`
3. `python3 /home/claude/clima/coletor/coletar.py /home/claude/clima` (de 4 a 6 minutos).
4. Confira `meta.json`: `fontes."MET Norway".ok` deve ser maior que 3000 e `eventos` maior que 50.
   Se não for, não publique nada (o site continua com os dados anteriores).
5. Publique com publish_files em modo `patch` exatamente os arquivos listados em `meta.json` → `publicar`
   (caminho `as` igual ao nome do arquivo). Nunca envie `index.html`, imagens ou arquivos fora da lista.

## Ciclo das fontes

- Toda coleta: previsão de 4.596 Estados (MET Norway), vento sobre 637 pontos de mar, alertas e catástrofes
  (INMET, NWS, MeteoAlarm, GDACS, NASA EONET, USGS), clima espacial e alertas da NOAA SWPC, bólidos e
  asteroides (NASA JPL), órbitas de satélites, tráfego nas passagens marítimas (IMF PortWatch).
- A cada 6 horas (coletas às 00, 06, 12 e 18 UTC): correntes, ondas e temperatura do mar (Copernicus Marine),
  vazão de 48 grandes rios (GloFAS) e qualidade do ar. São fontes com cota diária; o espaçamento a mantém dentro do limite.
- Geometria fixa (rotas marítimas e rios): `python3 coletar.py PASTA --estatico` só quando quiser regerar.

## Arquivos

| Arquivo | Conteúdo | Frequência |
|---|---|---|
| `estados.json` | 4.596 Estados/províncias, fuso e célula de previsão | fixo |
| `agora.json` | 30 h de temperatura, condição, chuva, vento e direção por célula | 3 h |
| `previsao.json` | 36 h detalhadas e 9 dias por célula | 3 h |
| `eventos.json` | catástrofes naturais e alertas oficiais | 3 h |
| `sistemas.json` | fenômenos climáticos e órgãos, ligados aos eventos | 3 h |
| `espaco.json` | índice Kp, vento solar, raios X, escalas NOAA, auroras | 3 h |
| `ceu.json` | alertas espaciais, bólidos, asteroides, órbitas (TLE) | 3 h |
| `mar_vento.json` | vento, temperatura do ar e pressão sobre o mar (24 h) | 3 h |
| `navegacao.json` | navios por dia em 28 passagens marítimas (45 dias) | 3 h |
| `mar_correntes.json` | correntes, ondas, ondulação e temperatura do mar | 6 h |
| `rios_vazao.json` | vazão diária de 48 rios, 60 dias passados e 14 previstos | 6 h |
| `ar.json` | qualidade do ar (AQI, PM2,5, PM10) | 6 h |
| `rotas.json`, `rios_geo.json` | geometria de rotas marítimas e rios | fixo |
| `meta.json` | horário, situação de cada fonte e lista `publicar` | 3 h |

Os planetas, estrelas, chuvas de meteoros, Sol, Lua, crepúsculos e passagens de satélites são calculados
no navegador, ao vivo. Os alertas de rios, mar agitado, navegação, bólidos, clima espacial e chuvas de
meteoros também são gerados no navegador a partir desses arquivos.

Os textos curados dos fenômenos (listas `FEN` e `ORG` em `coletar.py`) foram verificados em 29/11/2026.
