# Globo do Clima: como atualizar os dados

O site é estático: `index.html` lê os arquivos JSON ao lado dele e os confere a cada 5 minutos.
Para manter os dados ao vivo, rode o coletor e republique só os arquivos de dados.

## Passo a passo (sessão da tarefa agendada)

1. Baixe `coletor/coletar.py.txt` (salve como `coletar.py`) e `coletor/paises_pt.json` deste artefato (read_file com `paths`)
   e salve os dois numa pasta `coletor/` dentro de uma pasta de trabalho, por exemplo `/home/claude/clima/coletor/`.
2. Instale as dependências: `pip install --break-system-packages -q shapely timezonefinder`
3. Rode: `python3 coletor/coletar.py /home/claude/clima` (leva de 3 a 5 minutos).
   O script baixa os limites estaduais do Natural Earth (cerca de 40 MB, pelo GitHub) e consulta
   MET Norway, Open-Meteo, INMET, NWS, MeteoAlarm, GDACS, NASA EONET, USGS e NOAA SWPC.
4. Confira `meta.json`: `MET Norway.ok` deve ser maior que 3000. Se a coleta de previsão falhar
   quase toda, não publique (o site continua com os dados anteriores).
5. Republique em modo patch apenas estes arquivos, com o mesmo caminho:
   `agora.json`, `previsao.json`, `eventos.json`, `sistemas.json`, `espaco.json`, `meta.json`
   (e `estados.json` só se ele mudar de tamanho). Não altere `index.html` nem as imagens.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `estados.json` | 4.596 Estados/províncias (Natural Earth admin-1), com fuso horário e célula de previsão |
| `agora.json` | 30 horas de temperatura, condição, chuva e vento por célula, mais qualidade do ar |
| `previsao.json` | 36 horas detalhadas e 9 dias por célula (carregado ao abrir uma ficha) |
| `eventos.json` | catástrofes naturais (USGS, GDACS, EONET) e alertas oficiais (INMET, NWS, MeteoAlarm) |
| `sistemas.json` | fenômenos climáticos (texto curado com fontes) e órgãos, ligados aos eventos |
| `espaco.json` | clima espacial e oval de auroras (NOAA SWPC) |
| `meta.json` | horário da coleta e situação de cada fonte |

Os textos curados dos fenômenos (El Niño, seca, ozônio, gelo marinho, temporada de furacões)
ficam nas listas `FEN` e `ORG` dentro de `coletar.py` e foram verificados em 29/11/2026.
Atualize-os quando sair um boletim novo (por exemplo, a discussão mensal do ENSO da NOAA, na
segunda quinta-feira de cada mês).
