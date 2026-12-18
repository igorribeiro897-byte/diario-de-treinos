# Diário de treinos

App web responsivo para acompanhar treinos e a evolução do corpo. HTML/CSS/JS puro, sem servidor, sem bibliotecas e sem build: os dados ficam salvos no navegador (localStorage) e, se você quiser, sincronizam entre aparelhos, criptografados.

## Funcionalidades

- **Emagrecimento (tela inicial)**: média móvel de 7 dias do peso, variação em 7 e 30 dias, ritmo em kg e % do peso por semana e distância da meta. Gráfico com as pesagens (pontos claros) e a média (linha forte), em 30 dias, 90 dias ou 1 ano. Com poucas pesagens, o app diz o que falta em vez de estimar.
- **Composição corporal**: cintura, massa gorda e massa magra (peso × % de gordura, só quando os dois são do mesmo dia).
- **Peso de hoje**: um campo, aceita vírgula, sugere o último valor; se já houver anotação no dia, só o peso dela muda.
- **Registro rápido de treino**: modalidade (a última usada primeiro), duração e esforço; data, calorias, FC, zonas e anotações ficam em "Mais detalhes".
- **Musculação**: modelos (A, B, C…) com exercícios, séries, repetições e carga em campos separados; mostra a carga anterior e avisa recordes. **CrossFit**: nome do WOD, tipo, resultado e RX/Scaled. Textos antigos de atividades ficam como estavam.
- **Modalidades**: musculação, yoga, crossfit, corrida e as que você criar, cada uma com sua cor.
- **Treinos**: data, modalidade, duração, esforço, atividades (exercício + séries/carga/distância), anotações, calorias, FC média e máxima e minutos em cada zona de FC.
- **Metas**: treinos por semana, minutos por semana (geral ou por modalidade) e metas de medida corporal.
- **Medidas corporais**: peso, gordura, cintura, peito, quadril, braço e coxa.
- **Apple Watch**: anéis (Movimento, Exercício, Em pé), passos, distância, VO₂ máx., calorias (ativas, em repouso e totais), sono (total, fases e horários) e frequência cardíaca (repouso, mínima, média, máxima, caminhando, variabilidade, recuperação). Os dados são digitados ou importados de CSV (nomes de colunas em português ou no formato do Health Auto Export).
- **Colar do Watch** (aba Watch e Início): um atalho do app Atalhos copia os últimos 7 dias do app Saúde (peso, % de gordura, kcal ativas e em repouso, passos, FC em repouso e treinos), e o app mostra uma prévia antes de salvar, com Desfazer. Reimportar não duplica (nem entre iPhone e iPad), o dia de hoje se atualiza, e o que você digitou nunca é trocado. O passo a passo está em [ATALHO.md](ATALHO.md) e na ajuda do app. O CSV também aceita peso, % de gordura e o CSV de treinos do Health Auto Export.
- **Watch só nos treinos** (Ajustes, sincronizado): para quem usa o Apple Watch só para treinar e conta os passos no iPhone. As linhas `ativas` do atalho (por hora) viram sessões de treino: horas seguidas formam uma sessão, um intervalo de 2 horas ou mais sem dados separa duas, e menos de 30 kcal é ignorado com aviso. Na prévia, cada sessão vai para um treino do mesmo dia (um treino: esse; dois: pela ordem, e dá para trocar), para um treino novo com a modalidade escolhida, ou fica guardada para associar depois. Só as kcal vazias do treino são preenchidas; reimportar atualiza sem somar, também entre iPhone e iPad. A aba Watch mostra passos e kcal e FC por treino e esconde anéis, sono, FC em repouso, VFC, VO₂ máx. e calorias do dia, sem apagar nada. Kcal ativas antigas do movimento do dia podem ser convertidas em kcal de treino, com confirmação. No formato em inglês, `543.217` é lido como 543,217 kcal.
- **Dieta** (cartão "Dieta de hoje" no Início): proteína do dia contra a meta (ex.: 85 de 130 g) com barra, favoritos em botões (um toque lança uma porção e mostra Desfazer; os mais usados vêm primeiro), "+ proteína" só com os gramas e nome opcional, aderência em três botões (No plano, Mais ou menos, Fora), Plantão, checklist de suplementos, água opcional (+300 e +500 ml) e "Ver meu plano" (texto colado em Ajustes). A meta em g/dia pode ser sugerida pelo peso médio (1,6 a 2,2 g/kg), mas só é gravada quando você salva. A tela Dieta (aberta pelo cartão) mostra o histórico com edição de dias anteriores, proteína média em 7 e 30 dias, dias que bateram a meta, aderência em plantão e em folga e uma tabela semanal ao lado do peso médio. Dia sem registro é "sem dados", nunca zero. Sem calorias e sem banco de alimentos. No celular o cartão fica no topo do Início.
- **Tela inicial** com gráficos de minutos por semana, medidas, metas, distribuição por modalidade e resumo do Apple Watch.
- **Backup em arquivo .json**: compartilha (Web Share API) ou baixa o arquivo; restaura escolhendo o arquivo. Avisa quando o último backup tem mais de 14 dias.
- **Dados de exemplo marcados**: cada registro de exemplo tem `ex: true`, e "Começar do zero" apaga só esses. Dados salvos antes dessa marcação pedem confirmação e oferecem backup antes de apagar.
- **App instalável (PWA)**: funciona sem internet, tem ícone na Tela de Início, respeita a safe area do iPhone e avisa quando há versão nova.
- **Sincronização entre aparelhos (opcional)**: Supabase, com criptografia no aparelho por frase-senha. Detalhes abaixo.
- **Celular**: barra inferior com Início, Treinos, +, Evolução e Watch; metas, modalidades e dados ficam em Ajustes.

## Arquivos

- `index.html`: telas e estilos.
- `app.js`: o app (telas, dados locais, backup) e a interface da sincronização.
- `dados.js`: regras do que sincroniza (versão do formato, preservação do desconhecido, ids fixos, modalidades e modelos repetidos, exemplos).
- `calc.js`: cálculos de emagrecimento, composição corporal e cargas.
- `dieta.js`: cálculos da dieta (proteína do dia, médias, meta, aderência, semanas, sugestão de meta).
- `importa.js`: leitura do texto do Atalhos e do CSV, e regras da importação do Apple Watch (ids fixos, valores importados marcados em `imp`, junção com treino digitado, tipos da Apple → modalidades).
- `ATALHO.md`: como montar o atalho do iPhone.
- `sync.js`: cliente do Supabase, criptografia e motor de sincronização (adaptado do app minhas-financas).
- `sw.js`, `manifest.webmanifest`, `icons/`: app instalável e offline.
- `tests/`: testes com dados fictícios. Rode `npm test` (Node 20 ou mais novo, sem dependências).

## Como usar

Abra o `index.html` no navegador. É HTML/JS puro, sem servidor e sem build. Publicado pelo GitHub Pages (Settings → Pages → branch `main`, pasta raiz).

Os dados ficam no `localStorage`, na chave `diario-treinos.v1`, só no aparelho em que foram registrados. Ao abrir dados de uma versão antiga, o app os migra sem apagar campos e guarda uma cópia do original em `diario-treinos.v1.antes-v2`.

### Instalar no iPhone

1. No Safari, salve um backup em Ajustes → Seus dados.
2. Compartilhar → Adicionar à Tela de Início.
3. Abra o app instalado e restaure o backup em Ajustes → Restaurar.

O app instalado pode ter um armazenamento separado do Safari.

## Sincronização entre aparelhos

Opcional: sem entrar, o app funciona como antes, só no aparelho, com ou sem internet.

- Usa o mesmo projeto Supabase e a mesma conta do app minhas-financas, numa tabela própria, `treinos` (uma linha por conta, com controle de versão `rev`). Não há tela de cadastro: os cadastros do projeto ficam desligados. No código só existe a chave *publishable*, que é pública por natureza; quem protege os dados é o login, as regras de acesso (RLS) da tabela e a criptografia.
- Os dados são criptografados no aparelho (AES-256-GCM, chave derivada da frase-senha com PBKDF2-SHA256, 600 mil iterações, identificador `diario-treinos|v1|` + id da conta). A frase-senha nunca sai do aparelho e nunca é salva; a chave fica no IndexedDB `diario-treinos`, sem poder ser exportada. **Esqueceu a frase-senha, não há como abrir os dados da nuvem**; os backups .json continuam valendo.
- Sincronizam: treinos, medidas, metas, modalidades, modelos de treino, dias do Apple Watch, a escolha de modalidade de cada tipo de treino da Apple (`mapaWatch`), refeições, favoritos, suplementos, ajustes da dieta, os dias da dieta, as sessões de treino do Watch, os ajustes gerais (como "Watch só nos treinos") e qualquer lista ou campo que uma versão futura crie. Não sincronizam: itens de exemplo, preferências de tela e a data do último backup. Dados antigos de exemplo sem marca bloqueiam o envio até você decidir o que fazer com eles.
- Proteção entre versões: o app nunca descarta listas nem campos que não conhece, e grava a versão do formato (`fmt`). Se a nuvem tiver formato mais novo, este aparelho não grava e pede para atualizar. Se um aparelho com versão antiga (antes do formato 2) gravar sem os modelos ou campos novos, a versão atual os recupera da última sincronização e devolve à nuvem.
- Sem duplicatas: o dia do Watch tem id fixo pela data (`w-AAAA-MM-DD`), e a medida do dia também (`m-AAAA-MM-DD`; duas anotações do mesmo dia se juntam quando não se contradizem); modalidades de mesmo nome viram uma só, e treinos e metas passam a apontar para ela; treinos mantêm o próprio id. Treino importado do Apple Watch tem id fixo pelo início e tipo (`aw-AAAAMMDDHHMM-tipo`). Cada refeição tem id próprio; aderência, plantão, suplementos e água ficam num registro por dia com id fixo (`d-AAAA-MM-DD`). Sessão de treino do Watch tem id fixo pelo início (`ws-AAAAMMDD-HHMM`), e o treino criado a partir dela também (`tw-AAAAMMDD-HHMM`). A refeição guarda nome e gramas no momento do lançamento, então editar um favorito não muda refeições antigas.
- Segurança dos dados: antes da primeira sincronização o app salva um backup .json; um aparelho vazio nunca apaga a nuvem; quando o mesmo item muda em dois aparelhos, o app pergunta qual versão fica. A exceção são os valores importados do Apple Watch: se iPhone e iPad importaram o mesmo dia em horas diferentes, fica a importação mais recente, e o que foi digitado vence o importado, sem pergunta. No dia da dieta, mudanças em campos diferentes nos dois aparelhos se juntam sem pergunta, e a água é guardada por aparelho e somada; só pergunta quando o mesmo campo (ex.: aderência) recebeu valores diferentes nos dois.
- Sincroniza ao abrir, ao voltar ao app, ao reconectar e pouco depois de cada gravação. Ajustes mostra "Sincronizado às HH:MM".
- Nomes próprios na origem do github.io (dividida com o minhas-financas): `localStorage` `diario-treinos.*` (`.v1` dados, `.sessao` login, `.sync` controle, `.copia.antesSync` cópia antes da primeira sincronização) e IndexedDB `diario-treinos`. Cada app faz seu próprio login.
- O service worker nunca guarda respostas do Supabase em cache, e o cliente pede `cache: no-store`.

## Publicar uma versão nova

O service worker (`sw.js`) guarda o app para uso offline. Todos os caches dele começam com `diario-treinos-`, e ele só apaga e consulta esses caches: outros apps na mesma origem do github.io (como o minhas-financas) não são afetados. A cada mudança, altere `VERSION` em `sw.js` e `APP_VERSION` em `app.js` (use o mesmo valor; um teste confere). Sem isso, quem já instalou continua vendo a versão antiga.
