# Diário de treinos

App web responsivo para acompanhar treinos e a evolução do corpo. É um único arquivo (`index.html`), sem servidor e sem instalação: os dados ficam salvos no navegador (localStorage).

## Funcionalidades

- **Modalidades**: musculação, yoga, crossfit, corrida e as que você criar, cada uma com sua cor.
- **Treinos**: data, modalidade, duração, esforço, atividades (exercício + séries/carga/distância), anotações, calorias, FC média e máxima e minutos em cada zona de FC.
- **Metas**: treinos por semana, minutos por semana (geral ou por modalidade) e metas de medida corporal.
- **Medidas corporais**: peso, gordura, cintura, peito, quadril, braço e coxa.
- **Apple Watch**: anéis (Movimento, Exercício, Em pé), passos, distância, VO₂ máx., calorias (ativas, em repouso e totais), sono (total, fases e horários) e frequência cardíaca (repouso, mínima, média, máxima, caminhando, variabilidade, recuperação). Os dados são digitados ou importados de CSV (nomes de colunas em português ou no formato do Health Auto Export).
- **Tela inicial** com gráficos de minutos por semana, medidas, metas, distribuição por modalidade e resumo do Apple Watch.
- Backup e restauração copiando e colando o conteúdo em JSON.

## Como usar

Abra o `index.html` no navegador. Para publicar, ative o GitHub Pages no repositório (Settings → Pages → branch `main`, pasta raiz).

Os dados ficam só no navegador e no aparelho em que você os registrou. Copie o backup de vez em quando.
