# Regras de atualização e aprimoramento do Globo do Clima

Estas regras valem para todo o conteúdo do globo. A rotina diária segue os passos na ordem, sem pular nenhum. Última mudança nas regras: 28/12/2026.

## A. Atualização diária, às 02:00 (horário de Brasília)

1. **Uma vez por dia, com até 15 minutos de buscas.** A rotina começa às 02:00 de Brasília. A coleta de dados e a leitura das referências correm ao mesmo tempo e param juntas aos 15 minutos.
2. **Partir do que está no ar.** Baixar a versão publicada (coletor, conteúdo e dados) para uma pasta limpa. Os dados no ar servem de reserva se uma fonte falhar.
3. **Coletar todas as fontes.** Rodar o coletor inteiro, com limite próprio de 10 minutos: previsão, alertas, desastres, mar, rios, ar, navegação, focos de calor, clima espacial, céu e indicadores.
4. **Guardar o último valor bom.** Fonte que falha ou não responde a tempo não apaga nada: o dado anterior continua no ar, com a data dele à vista. Depois de 7 dias parada, procurar uma fonte substituta.
5. **Abrir as referências por prioridade.** Rodar `coletor/referencias.py` e abrir os endereços na ordem da lista: primeiro as que sustentam textos do site, lidas por inteiro, e depois as lidas há mais tempo. O que não couber nos 15 minutos vai para a frente da fila do dia seguinte, até percorrer todas.
6. **Seguir as referências das referências.** Em cada fonte lida, anotar os estudos, dados e boletins que ela cita e incluí-los como fontes de 2º nível, dizendo quem os citou.
7. **Procurar a edição nova.** Para cada fenômeno, buscar o boletim mais recente do órgão responsável (NOAA CPC e NHC, Copernicus, OMM, NSIDC, NASA, INPE, INMET, ANA, Cemaden).
8. **Atualizar os fatos.** Mudar o texto só quando a fonte mudou, seguindo as regras da parte B.
9. **Passar pelo portão de qualidade.** Rodar `coletor/verificar.py`. Se houver um erro, nada é publicado e a versão anterior continua no ar.
10. **Publicar.** Enviar os dados e o conteúdo mudado. Se alguém publicou nesse meio-tempo, conferir a versão nova e tentar mais uma vez.
11. **Guardar no GitHub.** Salvar o build completo do dia no repositório do projeto.
12. **Relatar.** Dizer em poucas linhas o que mudou, quais fontes falharam e o que precisa de atenção.

## B. Fatos e fontes

1. **Fonte primária primeiro.** O número vem de quem mede ou calcula. A imprensa serve para descobrir e conferir, e só entra como fonte quando a página oficial não abre.
2. **Todo fato tem fonte e data.** Cada texto mostra quando foi conferido, e cada número diz a que período se refere.
3. **Ler antes de citar.** Referência que ainda não foi aberta aparece sem data de leitura. Nunca marcar como lida uma página que não abriu.
4. **Conferir a idade da página.** Cópias antigas aparecem em buscas. Só vale o número cuja data de publicação foi vista.
5. **Comparar medidas iguais.** Quando duas fontes divergem, dizer o que cada uma mede. Exemplo: o buraco de ozônio de 2026 é o 7º maior pela área média da NASA e o 3º pelo pico do Copernicus.
6. **Separar medido, previsto e calculado.** Previsão, estimativa e cálculo feito no navegador são sempre identificados assim.
7. **Não exagerar.** Sem adjetivo que a fonte não sustente, e com a incerteza e o caráter provisório quando existirem.
8. **Retirar o que venceu.** Alertas somem ao expirar. Eventos passados viram marcos ou saem. Texto sem conferência há mais de 35 dias gera aviso.
9. **Alerta oficial não se altera.** O globo resume e aponta para o órgão que emitiu. Ele não substitui a Defesa Civil.

## C. Desempenho e animação

1. **Dois modos.** O completo tem mais detalhe, o leve serve a computadores e celulares modestos. Os dois mostram os mesmos dados.
2. **Fluidez antes de enfeite.** Se a navegação perde fluidez, o globo baixa a própria resolução e, se precisar, passa para o modo leve sozinho.
3. **Medir sempre.** Mudança visual só entra depois de medir os quadros por segundo nos dois modos, antes e depois, na mesma máquina. Se piorar mais de 10%, não entra.
4. **Limites de peso.** Código próprio até 260 KB, dados de abertura até 6,5 MB. A previsão detalhada só baixa quando um Estado é aberto.
5. **Animação com sentido.** Todo movimento representa um dado (vento, corrente, vazão, navios, auroras) ou ajuda a navegar. Quem pede menos movimento no sistema é atendido.
6. **Honestidade visual.** Cor interpolada, nuvem ilustrativa e posição simbólica são avisadas na legenda.

## D. Aprimoramento contínuo

1. **Diário:** corrigir fato vencido, endereço quebrado e fonte parada.
2. **Mensal:** rever os textos dos fenômenos com os novos boletins e trocar fonte de imprensa por fonte oficial.
3. **Trimestral:** medir de novo o desempenho, incluir fenômenos do céu do período seguinte e rever estas regras.
4. **Mudança de código** passa por teste nos dois modos, no computador e no celular, e fica registrada no GitHub com o motivo.
5. **Nova fonte de dados** precisa de licença que permita o uso, endereço liberado no ambiente da rotina e reserva para quando falhar.
