# Globo do Clima

Globo 3D do clima, do céu e das catástrofes naturais, com o tempo de 4.596 Estados e províncias. Atualizado todo dia às 02:00 (horário de Brasília).

- Regras de atualização e aprimoramento: [REGRAS.md](REGRAS.md)
- Manual técnico, estrutura e formato dos dados: [coletor/LEIA.md](coletor/LEIA.md)
- Fontes e referências: [conteudo/referencias.json](conteudo/referencias.json)

## Ver no computador

```
python3 -m http.server 8000
```

Abra `http://localhost:8000`. O navegador precisa de WebGL2.

## Atualizar os dados

```
pip install shapely timezonefinder
python3 coletor/coletar.py .
python3 coletor/verificar.py . --build
```

## Ramos

- `main`: código, conteúdo e a última versão revisada.
- `build-diario`: o build completo de cada dia, um commit por dia.

## Créditos

Terra e nuvens: NASA. Limites e rios: Natural Earth. Estrelas: HYG Database (CC BY-SA 4.0). Rotas marítimas: Shipping Lanes, de newzealandpaul. Previsão: MET Norway. As demais fontes estão em `conteudo/referencias.json`. O globo resume avisos oficiais e não substitui a Defesa Civil.
