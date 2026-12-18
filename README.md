# Diário de treinos

App web responsivo para acompanhar treinos e a evolução do corpo. É um único arquivo (`index.html`), sem servidor e sem instalação: os dados ficam salvos no navegador (localStorage).

## Funcionalidades

- **Modalidades**: musculação, yoga, crossfit, corrida e as que você criar, cada uma com sua cor.
- **Treinos**: data, modalidade, duração, esforço, atividades (exercício + séries/carga/distância), anotações, calorias, FC média e máxima e minutos em cada zona de FC.
- **Metas**: treinos por semana, minutos por semana (geral ou por modalidade) e metas de medida corporal.
- **Medidas corporais**: peso, gordura, cintura, peito, quadril, braço e coxa.
- **Apple Watch**: anéis (Movimento, Exercício, Em pé), passos, distância, VO₂ máx., calorias (ativas, em repouso e totais), sono (total, fases e horários) e frequência cardíaca (repouso, mínima, média, máxima, caminhando, variabilidade, recuperação). Os dados são digitados ou importados de CSV (nomes de colunas em português ou no formato do Health Auto Export).
- **Tela inicial** com gráficos de minutos por semana, medidas, metas, distribuição por modalidade e resumo do Apple Watch.
- **Backup em arquivo .json**: compartilha (Web Share API) ou baixa o arquivo; restaura escolhendo o arquivo. Avisa quando o último backup tem mais de 14 dias.
- **Dados de exemplo marcados**: cada registro de exemplo tem `ex: true`, e "Começar do zero" apaga só esses. Dados salvos antes dessa marcação pedem confirmação e oferecem backup antes de apagar.
- **App instalável (PWA)**: funciona sem internet, tem ícone na Tela de Início, respeita a safe area do iPhone e avisa quando há versão nova.
- **Celular**: barra inferior com Início, Treinos, +, Evolução e Watch; metas, modalidades e dados ficam em Ajustes.

## Como usar

Abra o `index.html` no navegador. É HTML/JS puro, sem servidor e sem build. Publicado pelo GitHub Pages (Settings → Pages → branch `main`, pasta raiz).

Os dados ficam no `localStorage`, na chave `diario-treinos.v1`, só no aparelho em que foram registrados. Ao abrir dados de uma versão antiga, o app os migra sem apagar campos e guarda uma cópia do original em `diario-treinos.v1.antes-v2`.

### Instalar no iPhone

1. No Safari, salve um backup em Ajustes → Seus dados.
2. Compartilhar → Adicionar à Tela de Início.
3. Abra o app instalado e restaure o backup em Ajustes → Restaurar.

O app instalado pode ter um armazenamento separado do Safari.

## Publicar uma versão nova

O service worker (`sw.js`) guarda o app para uso offline. Todos os caches dele começam com `diario-treinos-`, e ele só apaga e consulta esses caches: outros apps na mesma origem do github.io (como o minhas-financas) não são afetados. A cada mudança, altere `VERSION` em `sw.js` e `APP_VERSION` em `index.html` (use o mesmo valor). Sem isso, quem já instalou continua vendo a versão antiga.
