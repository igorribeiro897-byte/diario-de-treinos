# Diário de treinos

App web responsivo para acompanhar treinos e a evolução do corpo. HTML/CSS/JS puro, sem servidor, sem bibliotecas e sem build: os dados ficam salvos no navegador (localStorage) e, se você quiser, sincronizam entre aparelhos, criptografados.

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
- **Sincronização entre aparelhos (opcional)**: Supabase, com criptografia no aparelho por frase-senha. Detalhes abaixo.
- **Celular**: barra inferior com Início, Treinos, +, Evolução e Watch; metas, modalidades e dados ficam em Ajustes.

## Arquivos

- `index.html`: telas e estilos.
- `app.js`: o app (telas, dados locais, backup) e a interface da sincronização.
- `dados.js`: regras do que sincroniza (ids fixos, modalidades repetidas, exemplos).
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
- Sincronizam: treinos, medidas, metas, modalidades e dias do Apple Watch. Não sincronizam: itens de exemplo, preferências de tela e a data do último backup. Dados antigos de exemplo sem marca bloqueiam o envio até você decidir o que fazer com eles.
- Sem duplicatas: o dia do Watch tem id fixo pela data (`w-AAAA-MM-DD`); modalidades de mesmo nome viram uma só, e treinos e metas passam a apontar para ela; treinos mantêm o próprio id.
- Segurança dos dados: antes da primeira sincronização o app salva um backup .json; um aparelho vazio nunca apaga a nuvem; quando o mesmo item muda em dois aparelhos, o app pergunta qual versão fica.
- Sincroniza ao abrir, ao voltar ao app, ao reconectar e pouco depois de cada gravação. Ajustes mostra "Sincronizado às HH:MM".
- Nomes próprios na origem do github.io (dividida com o minhas-financas): `localStorage` `diario-treinos.*` (`.v1` dados, `.sessao` login, `.sync` controle, `.copia.antesSync` cópia antes da primeira sincronização) e IndexedDB `diario-treinos`. Cada app faz seu próprio login.
- O service worker nunca guarda respostas do Supabase em cache, e o cliente pede `cache: no-store`.

## Publicar uma versão nova

O service worker (`sw.js`) guarda o app para uso offline. Todos os caches dele começam com `diario-treinos-`, e ele só apaga e consulta esses caches: outros apps na mesma origem do github.io (como o minhas-financas) não são afetados. A cada mudança, altere `VERSION` em `sw.js` e `APP_VERSION` em `app.js` (use o mesmo valor; um teste confere). Sem isso, quem já instalou continua vendo a versão antiga.
