# Globo do Clima: como funciona e como atualizar

As regras de conteúdo, fontes e desempenho estão em `REGRAS.md`. Este arquivo é o manual técnico.

O site é estático: `index.html` lê os arquivos JSON ao lado dele e confere a cada 5 minutos se há coleta nova.
Uma tarefa agendada roda todo dia às 02:00 de Brasília (05:00 UTC) e republica os dados e os textos revisados.

## Estrutura

| Caminho | Conteúdo |
|---|---|
| `index.html`, `css/estilo.css` | página e visual |
| `js/motor.js` | motor gráfico próprio (WebGL2): Terra, atmosfera, marcadores, fluxos, resolução adaptativa |
| `js/app.js` | dados, painéis, fichas, busca, modos completo e leve |
| `lib/` | topojson-client e satellite.js |
| `img/` | Terra (dia, noite, relevo) e nuvens em 2K (leve) e 4K (completo) |
| `conteudo/sistemas.json` | textos dos fenômenos e órgãos: é aqui que se atualizam os fatos |
| `conteudo/ceu_eventos.json` | eclipses e chuvas de meteoros, com fonte |
| `conteudo/referencias.json` | todas as fontes (nível 1) e as que elas citam (nível 2) |
| `coletor/coletar.py` | coletor (no artefato: `coletor/coletar.py.txt`) |
| `coletor/referencias.py`, `coletor/verificar.py` | lista do que ler hoje; portão de qualidade (no artefato, com `.txt`) |

## Passo a passo técnico

1. Baixar os arquivos no ar (menos `img/`) para `W`, uma pasta dentro do diretório de trabalho da sessão, tirando o `.txt` dos programas.
2. `pip install --break-system-packages -q shapely timezonefinder`, esperando terminar.
3. `python3 -I W/coletor/referencias.py W`; abrir as referências e atualizar os arquivos de `conteudo/`.
4. `python3 -I W/coletor/coletar.py W`, em segundo plano, com limite de 25 minutos (costuma levar de 5 a 10).
   Fazer isso depois do passo 3: `sistemas.json` é gerado a partir de `conteudo/sistemas.json`.
5. `python3 -I W/coletor/verificar.py W --build`. Se terminar com erro, não publicar.
6. Publicar em modo `patch` os arquivos de `meta.json` → `publicar`, mais os de `conteudo/` que mudaram.
7. Salvar o build no GitHub.

`python3 coletar.py PASTA --estatico` refaz também a geometria de rotas e rios (só quando necessário).

## Arquivos de dados (todos diários)

| Arquivo | Conteúdo |
|---|---|
| `estados.json` | 4.596 Estados e províncias, fuso e célula de previsão |
| `agora.json` | 48 h de temperatura, condição, chuva, vento, rajada e UV por célula |
| `previsao/NN.json` | horas detalhadas e 9 dias; 128 células por arquivo, baixado só ao abrir um Estado |
| `eventos.json`, `sistemas.json` | desastres e alertas; fenômenos e órgãos ligados a eles |
| `espaco.json`, `ceu.json` | Kp, vento solar, auroras; alertas espaciais, bólidos, asteroides, órbitas |
| `mar_vento.json`, `mar_correntes.json` | vento e pressão no mar (48 h); correntes, ondas, temperatura e maré |
| `rios_vazao.json`, `navegacao.json` | vazão de 48 rios; navios em 28 passagens |
| `ar.json`, `focos.json`, `indicadores.json` | qualidade do ar; focos de calor; indicadores globais |
| `rotas.json`, `rios_geo.json`, `paises.json`, `countries-110m.json`, `estrelas.json` | geometria fixa |
| `meta.json` | horário, situação de cada fonte (`mantido` = data do último valor bom) e a lista `publicar` |

## Séries compactadas

Em `agora.json` e `ar.json`, cada série é um texto em base 91: caracteres 35 a 126, pulando o 92.
Um caractere guarda de 0 a 90; dois guardam de 0 a 8.280. Linha de `agora.json`:
temperatura (décimos de °C + 1000, 2 caracteres), condição (1), chuva (2), vento (2), direção em passos de 4° (1),
rajada (2), UV em passos de 0,2 (1) e, se diferente, a hora inicial.

## Rede

Uma fonte nova precisa ter o endereço liberado em Configurações do ambiente → hosts permitidos.
