# Atalho do iPhone para importar o Apple Watch

Este guia monta, no app **Atalhos** do iPhone, um atalho que lê os **últimos 7 dias** do app Saúde e **copia um texto**. Depois, no Diário de treinos, você toca em **Colar do Watch** (na aba Watch ou no Início), confere a prévia e salva.

Comece pela **Parte 1**, a versão mínima com peso, passos e kcal ativas. Os treinos ficam para a **Parte 3**.

> **O que confirmei e o que não confirmei.** Confirmei o nome em português da ação **Buscar Amostras de Saúde** (MacMagazine e um projeto no GitHub). Confirmei **Repetir com Cada** e a variável **Repetir Item** no guia oficial da Apple em português.
> Não achei confirmação oficial em português para: **Texto**, **Adicionar à Variável**, **Combinar Texto**, **Copiar para a Área de Transferência**, **Mostrar Mais**, **Agrupar por**, **Fonte**, **Data de Início** e **Valor**. Nesses nomes, uso a tradução mais provável e ponho o nome em inglês entre parênteses. Se no seu iPhone o nome for um pouco diferente, procure pelo nome em inglês na busca de ações. O resumo está em [O que não consegui confirmar](#o-que-não-consegui-confirmar).

## O texto que o app entende

Cada registro é uma linha, com os campos separados por ponto e vírgula:

```
peso;2026-12-18;82,4
gordura;2026-12-18;22,1
ativas;2026-12-18;540
repouso;2026-12-18;1700
passos;2026-12-18;9120
fcr;2026-12-18;58
treino;2026-12-18 07:30;Treino de força tradicional;55;420;;128;165
```

- **Nomes das linhas:** `peso` (kg), `gordura` (%), `ativas` (kcal ativas), `repouso` (kcal em repouso), `passos`, `fcr` (FC em repouso, bpm) e `treino`.
- **Linha de treino**, nesta ordem: início, tipo, duração (min), kcal ativas, distância (km), FC média e FC máxima. Campo vazio fica vazio, como a distância acima (`;;`).
- **Data:** pode ser `2026-12-18`, `18/12/2026` ou `18 de dez. de 2026`, com ou sem a hora. Você **não precisa formatar a data** no atalho.
- **Números e unidades:** vírgula ou ponto decimal, e unidades como “kg”, “kcal” e “bpm” no fim. A gordura pode vir como `22,1` ou `0,221`.
- **Calorias:** a vírgula é sempre decimal (`8,512` = 8,5 kcal) e o que começa com `0,` ou `0.` também. O caso ambíguo é o ponto seguido de 3 dígitos, como `1.702`, que pode ser 1.702 kcal ou 1,7 kcal. Nele, o app decide pelo resto do texto (se outras linhas usam vírgula decimal, o ponto é de milhar) e avisa na prévia. Para não haver dúvida, **arredonde as calorias no atalho** (bloco 2, passo 12).
- **Somas:** linhas do mesmo dia são somadas com as casas decimais, e o app arredonda só no fim.
- **Linhas desconhecidas** não quebram nada: são ignoradas e aparecem contadas na prévia.

O que acontece ao importar:

- **Reimportar não duplica**, nem no mesmo aparelho, nem entre iPhone e iPad.
- **O dia de hoje é parcial:** importe de novo mais tarde e os números de hoje são atualizados.
- **O que você digitou nunca é trocado.** Se o peso importado for diferente do que você anotou no dia, fica o seu, e a prévia avisa.
- **Treino do Watch no mesmo dia e modalidade de um treino que você registrou:** a prévia sugere juntar. Ficam seus exercícios, WOD, esforço e anotações, e entram só kcal, FC e duração que estiverem vazias.
- Antes de salvar você vê a prévia. Depois de salvar, o botão **Desfazer** aparece por alguns segundos.

---

## Parte 1 — versão mínima: peso, passos e kcal ativas

O atalho tem três blocos iguais, um por tipo de dado. No fim, ele junta as linhas e copia o texto.

### Criar o atalho

1. Abra o app **Atalhos**.
2. Na aba **Atalhos**, toque em **+** (canto superior direito).
3. Toque no nome, no topo, e escreva **Diário: Watch**.

### Bloco 1: passos

4. Toque em **Adicionar Ação** ou no campo de busca embaixo. Digite **Buscar Amostras de Saúde** e toque na ação.
5. Na ação, toque no tipo de dado, em azul, e escolha **Passos**.
6. Confira o filtro de data. Ele deve dizer **Data de Início (Start Date) está nos últimos 7 dias**.
   - Se não houver filtro, toque em **Adicionar Filtro** e monte esse. Algumas fontes dizem que, sem filtro, a ação já busca os últimos 7 dias.
7. Toque em **Mostrar Mais** (Show More) e ajuste:
   - **Agrupar por (Group By): Dia** — cada dia vira uma linha.
   - **Preencher Ausentes (Fill Missing):** desligado.
   - **Limite (Limit):** desligado.
8. Para evitar soma dupla: se aparecer um filtro **Fonte (Source)**, adicione **Fonte é** o seu Apple Watch. Veja [Como evitar soma dupla](#como-evitar-soma-dupla-do-iphone-e-do-watch).
9. Busque **Repetir com Cada** e toque nela. Ela fica logo abaixo e recebe as amostras da ação anterior.
10. Dentro do Repetir, entre **Repetir com Cada** e **Fim da Repetição**, adicione a ação **Texto** e monte nela:
    - Escreva `passos;`.
    - Toque em **Repetir Item** na barra de variáveis, acima do teclado. Toque na variável que entrou e escolha **Data de Início** (Start Date).
    - Escreva `;`.
    - Insira **Repetir Item** de novo, toque nela e escolha **Valor** (Value).
    - O Texto fica assim: `passos;[Data de Início];[Valor]`, sem espaços.
11. Ainda dentro do Repetir, abaixo do Texto, adicione **Adicionar à Variável** (Add to Variable). Ponha o **Texto** na variável e dê a ela o nome **Linhas**.

### Bloco 2: kcal ativas

12. Abaixo de **Fim da Repetição**, repita os passos 4 a 11 com estas mudanças:
    - No tipo de dado, escolha **Energia Ativa** (Active Energy).
    - **Arredonde antes do Texto:** dentro do Repetir, antes da ação Texto, adicione **Arredondar Número** (Round Number). Na entrada, ponha **Repetir Item** e toque nela para escolher **Valor**; em arredondar para, escolha **Unidades** (Ones Place). As calorias de cada dia ficam inteiras, como `540`, e não sobra nenhum `1.702` ambíguo.
    - No Texto, escreva `ativas;`, depois **Repetir Item** → **Data de Início**, `;` e, no lugar de **Valor**, a variável **Número Arredondado** (Rounded Number).
    - Use a mesma variável **Linhas**.
    - Arredonde só com **Agrupar por: Dia** ligado: assim cada linha já é o total do dia. Sem agrupar, cada amostra pequena seria arredondada antes da soma e o total ficaria errado; nesse caso, não arredonde e deixe o app somar com as casas decimais.

### Bloco 3: peso

13. Repita os passos 4 a 11 mais uma vez, com estas mudanças:
    - No tipo de dado, escolha **Peso** (Weight, ou Body Mass em algumas versões).
    - **Não agrupe por dia:** deixe **Agrupar por** desligado. Cada pesagem vira uma linha, e o app fica com a última de cada dia.
    - No Texto, escreva `peso;` no início.

### Copiar o texto

14. Depois do último **Fim da Repetição**, adicione **Combinar Texto** (Combine Text):
    - Na entrada, ponha a variável **Linhas**.
    - Em separador, escolha **Nova Linha** (New Lines).
15. Adicione **Copiar para a Área de Transferência** (Copy to Clipboard). A entrada é o **Texto Combinado**.
16. Opcional: adicione **Mostrar Notificação** (Show Notification) com o texto “Copiado. Abra o Diário e toque em Colar do Watch”.
17. Toque em **OK** para salvar o atalho.

### Usar o atalho

18. Toque no atalho para rodar. Na primeira vez, o iPhone pede acesso ao app Saúde. Toque em **Permitir** nos tipos de dado do atalho.
    - Se você negou sem querer: no app **Saúde**, toque na sua foto (canto superior direito) > **Apps** > **Atalhos**, e ligue os tipos.
19. Abra o **Diário de treinos** e toque em **Colar do Watch**, na aba Watch ou no Início.
    - O iPhone pode mostrar um balão **Colar**. Toque nele.
    - Se o app não conseguir ler a área de transferência, abre uma caixa de texto. Toque e segure nela, escolha **Colar** e depois **Ver prévia**.
20. Confira a prévia e toque em **Salvar**. Se algo saiu errado, toque em **Desfazer**.

> **Dica:** o texto copiado no iPhone também pode ser colado no iPad, pela Área de Transferência Universal (mesma conta Apple, Bluetooth e Wi‑Fi ligados). Os ids são os mesmos nos dois aparelhos, então nada duplica quando eles sincronizam.

> **Se não houver nenhuma pesagem nos últimos 7 dias:** algumas fontes dizem que **Buscar Amostras de Saúde** sem resultado mostra “Nenhuma Amostra Encontrada” e **interrompe o atalho**, e aí nada é copiado. Não consegui confirmar um jeito de contornar isso. Se acontecer, tire o bloco do peso, ou faça um segundo atalho só para o peso.

---

## Parte 2 — mais dados do dia (opcional)

Acrescente blocos iguais aos da Parte 1, antes do **Combinar Texto**:

| Tipo no app Saúde | Começo do Texto | Agrupar por Dia? |
|---|---|---|
| Energia em Repouso (Resting Energy) | `repouso;` | Sim, e arredonde como no bloco 2 |
| Frequência Cardíaca em Repouso (Resting Heart Rate) | `fcr;` | Não (o app fica com a última do dia) |
| Percentual de Gordura Corporal (Body Fat Percentage) | `gordura;` | Não |

---

## Parte 3 — treinos

O formato é uma linha por treino:

```
treino;[início];[tipo];[duração em min];[kcal ativas];[distância em km];[FC média];[FC máxima]
```

**Não consegui confirmar uma ação nativa do Atalhos que liste os treinos com tipo, duração, kcal e FC na versão atual do iOS.** As fontes divergem: algumas dizem que **Buscar Amostras de Saúde** não tem o tipo “Treinos” no iOS 18, e outras citam uma ação de treinos em algumas versões. Por isso, aqui estão as opções, da mais simples à mais trabalhosa:

1. **Health Auto Export (app de terceiros):** exporte o CSV de **Workouts**. No Diário, toque em **Colar do Watch**, escolha o arquivo e toque em **Ver prévia**. O app lê as colunas `Workout Type, Start, End, Duration, Active Energy, Distance, Avg Heart Rate, Max Heart Rate`.
2. **Ação de treinos no Atalhos** (nativa, se existir no seu iPhone, ou de apps como **Actions**, de Sindre Sorhus, ou **Toolbox Pro**). Não testei nenhuma delas e não sei os nomes exatos das propriedades. A ideia é a mesma da Parte 1:
   - Busque os treinos dos últimos 7 dias.
   - Use **Repetir com Cada** e, dentro dele, um **Texto** com `treino;` seguido de início, tipo, duração, kcal, distância, FC média e FC máxima, separados por `;`.
   - Use a mesma variável **Linhas**.
   - **Calorias do treino:** arredonde com **Arredondar Número** antes do Texto, como no bloco 2.
   - **Duração:** se a ação der segundos, escreva ` s` depois do número (o app entende `3300 s`) ou divida por 60 com **Calcular** (Calculate). Um número acima de 600 sem unidade é lido como segundos.
3. **Registrar à mão** no Diário, completando kcal e FC com os números do app Fitness.

**Tipos da Apple e suas modalidades:** na primeira vez que um tipo aparece (por exemplo “Treino de força tradicional”, “Traditional Strength Training”, “Cross Training” ou “HIIT”), a prévia pergunta qual modalidade ele é.

- O app já sugere uma resposta: força tradicional ou funcional vira Musculação; Cross training e HIIT viram CrossFit.
- A escolha fica guardada e vai para o outro aparelho pela sincronização. Dá para mudar em **Ajustes > Tipos de treino do Apple Watch**.
- O id de cada treino importado vem do início e do tipo. Por isso, importar de novo, ou importar no iPad, não cria um segundo registro.

---

## Watch só nos treinos (opcional)

Se você usa o Apple Watch só para treinar e os passos vêm do iPhone, ligue **Ajustes > Apple Watch > Uso o Watch só nos treinos**. A opção sincroniza, então vale no iPhone e no iPad.

Com ela ligada:

- As linhas `ativas` são lidas como **kcal de treino**, não como movimento do dia. Exemplo: `ativas;Dec 11, 2026 at 10:04 AM;280`.
- No Bloco 2, troque **Agrupar por: Dia** por **Agrupar por: Hora** (como você já faz). Assim o app sabe em que horas houve treino.
- Use o filtro **Fonte (Source)** = seu Apple Watch, se existir. Sem ele, as kcal ativas do iPhone (de uma caminhada, por exemplo) também podem virar uma "sessão".
- Não precisa arredondar: o app soma as horas com as casas decimais e arredonda só no fim de cada sessão. No formato em inglês, `543.217` é lido como 543,217 kcal.

Como o app monta as sessões:

- Horas seguidas com dados formam uma sessão. Um intervalo de **2 horas ou mais sem dados**, contado do fim de uma hora ao início da próxima, separa duas sessões. Um intervalo de 1 hora não separa.
- Sessões com **menos de 30 kcal** são ignoradas, e a prévia avisa.
- Uma linha de `ativas` sem hora vira a sessão do dia inteiro.

Na prévia, cada sessão mostra para onde vai, e você confirma antes de salvar:

- **Um treino registrado no dia:** o app sugere esse treino.
- **Dois ou mais:** o app sugere pela ordem (a 1ª sessão vai para o 1º treino), e você pode trocar.
- **Nenhum:** você escolhe entre criar um treino, com a modalidade que escolher e sem duração (complete depois), ou guardar a sessão para associar depois, na aba Watch.

O que muda no treino:

- A sessão preenche só as **kcal vazias** do treino. O que você digitou nunca é trocado.
- Reimportar atualiza o valor importado **sem somar de novo**, também entre iPhone e iPad: a sessão tem id fixo pelo horário de início.

Na aba Watch, com a opção ligada:

- Aparecem os passos e as kcal e a FC de cada treino.
- Anéis, sono, FC em repouso, VFC, VO₂ máx. e calorias do dia ficam escondidos, mas não são apagados. Ao desligar a opção, tudo volta.
- Se houver dias com kcal ativas importadas antes como movimento do dia, a aba oferece **convertê-las em kcal de treino**. Você confere e escolhe o treino de cada dia antes de salvar. Valores digitados à mão não entram na conversão.

---

## Como evitar soma dupla do iPhone e do Watch

O iPhone e o Apple Watch contam **passos** e **kcal ativas** ao mesmo tempo, quando você está com os dois. O app Saúde mostra o total do dia **sem duplicar**, porque escolhe uma fonte por vez, pela ordem de prioridade. Já a ação **Buscar Amostras de Saúde** com **Agrupar por Dia** **soma todas as amostras**, de todas as fontes, segundo um guia que encontrei. Não consegui confirmar isso em documentação da Apple, então trate como provável.

Para evitar a soma dupla:

1. **Filtre pela fonte**, se a sua versão oferecer: na ação, adicione o filtro **Fonte (Source)** é o seu Apple Watch. É o jeito mais limpo.
2. **Compare um dia:** veja na prévia os passos de ontem e compare com o app Saúde (Passos > Dia). Se o número da prévia for bem maior, provavelmente há soma dupla. Use o filtro de fonte, ou importe só os dias em que o número bate.
3. **Use Agrupar por Dia** nos passos, kcal ativas e kcal em repouso. Sem agrupar, o app recebe cada amostra e **soma as linhas do mesmo dia**, e a prévia avisa quando isso acontece. Linhas idênticas (mesma data, hora e valor) entram uma vez só.
4. **O app avisa** quando um dia passa de 40.000 passos ou 3.000 kcal ativas.
5. **Não some os treinos ao dia:** as kcal de um treino já fazem parte das kcal ativas do dia. O app mostra os dois lado a lado, sem somar.

---

## O que não consegui confirmar

| Item | Situação |
|---|---|
| Buscar Amostras de Saúde | **Confirmado** em português (MacMagazine; projeto health-sync no GitHub) |
| Repetir com Cada / Repetir Item | **Confirmado** no guia oficial da Apple em português (Mac) |
| Permissão em Saúde > Apps > Atalhos | Citado no projeto health-sync; o caminho exato pode mudar com a versão do iOS |
| Sem filtro de data, busca os últimos 7 dias | Citado por terceiros; não confirmado pela Apple |
| “Nenhuma Amostra Encontrada” interrompe o atalho | Relatado por terceiros; não sei contornar |
| Texto, Adicionar à Variável, Combinar Texto, Copiar para a Área de Transferência, Mostrar Notificação | Nomes em português **não confirmados** em fonte oficial (Copiar para a Área de Transferência aparece só num blog) |
| Arredondar Número, opção Unidades e variável Número Arredondado | Nomes em português **não confirmados**; em inglês: Round Number, Ones Place, Rounded Number |
| Mostrar Mais, Agrupar por: Dia, Preencher Ausentes, Limite, filtro Fonte | Nomes em português **não confirmados**; em inglês: Show More, Group By: Day, Fill Missing, Limit, Source |
| Propriedades Data de Início e Valor da amostra | Nomes em português **não confirmados** (em inglês: Start Date, Value) |
| Agrupar por Dia soma iPhone + Watch | Relatado num guia de terceiros; não confirmado pela Apple |
| Ação nativa para listar treinos | **Não confirmado**; fontes divergem conforme a versão do iOS |
| Ações de treino de Actions (Sindre Sorhus) e Toolbox Pro | Existem segundo os sites dos apps; não testei nem conferi os nomes |

## Fontes

- MacMagazine, novas ações do Atalhos (inclui “Buscar Amostras de Saúde”): https://macmagazine.com.br/post/2022/12/22/atalhos-ganha-novas-acoes-para-o-app-livros-no-ios-16-2/
- Projeto health-sync (atalho em português, permissões, “Nenhuma Amostra Encontrada”): https://github.com/fcoalcantarajr/health-sync/issues/13 e https://github.com/fcoalcantarajr/health-sync/issues/14
- Apple, guia do Atalhos em português (Repetir com Cada, Repetir Item): https://support.apple.com/pt-br/guide/shortcuts-mac/apdc11deb2c1/mac
- Agrupar por Dia, desempenho e soma das amostras: https://www.iwader.co.uk/posts/2023/11/improve-performance-when-querying-apple-health-samples-in-shortcuts/
- Exemplo de atalho com Find Health Samples: https://github.com/nickerwin/fitness-hq/pull/8
- Actions, de Sindre Sorhus (ações de treino): https://sindresorhus.com/actions
- Discussões sobre ler treinos pelo Atalhos: https://talk.macpowerusers.com/t/struggling-to-extract-workout-data-from-watch-via-shortcuts/39152 e https://discussions.apple.com/thread/254542095
- Blog com “Copiar para a Área de Transferência”: https://www.rosminiinstitute.it/en/uncategorized/maccy-shortcuts-app-automation-guide-4-pt-br/
