# Painel de Arboviroses · VIII GERES

Painel de dengue, chikungunya e zika dos 7 municípios da VIII Região de Saúde de Pernambuco, de apoio ao Grupo Técnico Regional de Enfrentamento às Arboviroses.

- **Endereço público (link oficial):** https://hallmeberg.github.io/portal-vigilancia-viii/painel-arboviroses/
- **Arquivo:** `index.html` (página única, com os dados agregados embutidos, cerca de 2 MB)
- **Publicado no GitHub em:** 26/11/2026, a partir da versão do Claude (https://claude.ai/artifact/RrwD9312gCyukVExDtoCwh), que deixa de ser o link oficial

## O que o painel mostra

| Página | Conteúdo |
|---|---|
| Visão geral | Indicadores do ano, curva epidêmica por semana de início dos sintomas (ano escolhido e dois anteriores), mapa de incidência e tabela por município |
| Situação atual | Sinalização das 4 semanas consolidadas mais recentes, diagrama de controle (10 anos anteriores, com e sem anos epidêmicos) e mapa de calor semanal |
| Perfil dos casos | Pirâmide de faixa etária e sexo, raça/cor e gestantes |
| Gravidade e laboratório | Sinais de alarme, dengue grave, hospitalização, óbitos, critério de confirmação, classificação e sorotipos |
| Qualidade dos dados | Encerramento oportuno, fichas em aberto, inconsistências, duplicidades e residentes de fora notificados na região |
| Notificação por unidade | Ranking das unidades notificadoras por município, mapa de calor das notificações e unidades silenciosas ou com baixa notificação perto de polos notificadores, com prioridade de visita (página própria em `notificacao/`, carregada dentro da aba) |
| Pendências no Sinan | Faixa de alerta abaixo dos filtros (município escolhido) e tabela por município na aba Qualidade dos dados: possíveis duplicidades, encerramento vencendo em até 10 dias ou vencido, óbitos em aberto e PQA-VS (indicador 8). Só contagens; os prazos são recontados pela data do dia |
| Notas e método | Definições, regras de tratamento das bases e rotina de atualização |

Filtros: agravo, ano (início dos sintomas) e município de residência. As tabelas têm botão **Baixar CSV**.

## Como atualizar (quinzenal ou mensal)

### Pela página de atualização (para quem não usa o Claude)

Endereço: https://hallmeberg.github.io/portal-vigilancia-viii/painel-arboviroses/atualizacao/ (não há link no painel; a página não aparece em buscadores).

A pessoa responsável precisa ser **colaboradora** do repositório (Settings → Collaborators → Add people) e ter um **token clássico** do GitHub com a permissão `public_repo`. Na página: cola o token, envia os DBF (DENGON, CHIKON, NINDINET do ano corrente e do anterior, por residência, Regional VIII), clica em **Conferir** (vê os totais antes → depois) e em **Publicar**. A página recalcula o painel e a aba "Notificação por unidade" de uma vez e publica tudo num único commit em nome da pessoa. Os DBF são lidos só no navegador; vão para o GitHub apenas o `index.html`, o `versao.json`, o `notificacao/index.html` e, se ela enviar um CNES novo (opcional), o `notificacao/gerador/cnes_viii.json`. As regras são as mesmas do atualizador abaixo (`atualizador/processador.js` e `notificacao/gerador/notificacao.js`).

Arquivos da página: `atualizacao/index.html` (tela) e `atualizacao/github.js` (leitura e publicação pela API do GitHub).

### Pelo Claude ou pela linha de comando

O painel **não tem mais botão de atualização**. A atualização é feita pelo Claude, na conversa do projeto "PAINEL ARBOVIROSES":

1. Exporte o **ano corrente e o anterior** de dengue e chikungunya (Sinan Online, arquivos DENGON e CHIKON) e de zika (Sinan Net, arquivo NINDINET; as fichas de outros agravos são ignoradas), por **residência**, **Regional VIII**, com chave fonética e data de nascimento.
2. Envie os arquivos DBF na conversa e peça a atualização.
3. O Claude recalcula o painel com o atualizador desta pasta, confere os totais da VIII GERES (antes → depois) e publica o `index.html` e o `versao.json` no repositório.
4. Em 1 a 2 minutos o link oficial mostra os dados novos.

### Atualizador (pasta `atualizador/`)

| Arquivo | Função |
|---|---|
| `processador.js` | Regras de leitura dos DBF e de cálculo (as mesmas do antigo botão do painel) |
| `modelo.html` | Página do painel sem dados (marcador `@@DADOS@@`) |
| `atualizar.js` | Lê os dados atuais do `index.html`, recalcula os anos enviados e grava `index.html` e `versao.json` |

Uso (Node.js 18 ou mais novo), de dentro da pasta `atualizador/`:

```
node atualizar.js --simular DENGON....dbf CHIKON....dbf NINDINET....DBF   # só confere os totais
node atualizar.js DENGON....dbf CHIKON....dbf NINDINET....DBF             # grava index.html e versao.json
node atualizar.js --populacao pop.json ...                                 # quando faltar a população de um ano
```

`pop.json` tem o formato `{"Afrânio": {"2027": 19000}, "Cabrobó": {"2027": ...}, ...}` com os 7 municípios. Os arquivos do Sinan nunca são gravados no repositório: só as contagens agregadas vão para o `index.html`.

### Aba "Notificação por unidade" (pasta `notificacao/`)

A aba carrega `notificacao/index.html`, gerado à parte. Ela **não** é refeita pelo `atualizar.js`: quando os DBF forem atualizados, rode também o gerador para manter as duas coisas em dia.

1. Baixe o CNES mais recente em https://cnes.datasus.gov.br/pages/downloads/arquivosBaseDados.jsp (`BASE_DE_DADOS_CNES_AAAAMM.ZIP`) e tire de dentro o `tbEstabelecimentoAAAAMM.csv`.
2. De dentro de `notificacao/gerador/` (Python 3 com `pip install dbfread pandas numpy shapely`):

```
python3 gerar.py --cnes tbEstabelecimentoAAAAMM.csv DENGON....dbf CHIKON....dbf NINDINET....DBF
```

O gerador lê as fichas do ano mais recente notificadas por unidades dos 7 municípios, cruza `ID_UNIDADE` com o CNES e grava `notificacao/index.html` só com contagens por unidade (nenhum dado de paciente). Critérios: silenciosa = nenhuma ficha no ano; baixa = 1 a 3; polo = unidade do mesmo município com 10 fichas ou mais; P1 = UBS a até 3 km de um polo com 10 ou mais casos do seu bairro notificados por outras unidades; P2 = UBS a até 3 km de um polo; P3 = UBS rural ou mais distante; hospitais/serviços especializados e saúde indígena à parte. Coordenadas do CNES fora do município são trocadas pela mediana das unidades do mesmo bairro ou deixadas fora do mapa.

## Pendências para os municípios (a cada atualização)

Toda atualização, pela página ou pelo Claude, procura nas fichas dos anos abertos (residentes dos 7 municípios):

| Pendência | Regra |
|---|---|
| Possível duplicidade | Mesma chave fonética, mesma data de nascimento e mesmo agravo, com sintomas até 30 dias de diferença (a mesma regra que o painel usa para não contar em dobro). Em cada grupo, "Manter (sugestão)" é a ficha de classificação mais específica; as outras ficam "Avaliar exclusão". Quem decide e exclui no Sinan é o município. |
| Encerramento | Ficha em aberto (sem data de encerramento) cujo prazo de 60 dias da notificação vence em até 10 dias, ou já venceu. |
| Óbitos | Evolução 2, 3 ou 4, ou data do óbito preenchida. Prazo de 60 dias da notificação. PQA-VS, indicador 8 (Portaria GM/MS nº 6.878/2025): óbitos suspeitos de dengue e chikungunya encerrados em até 60 dias da notificação, qualquer que seja a classificação final; meta de 75%. |

- **Uma planilha por município de residência**, só com os residentes dele (grupos de duplicidade entram inteiros se alguma ficha for do município): na página, botão "Baixar" em cada linha ou "Baixar uma planilha por município (ZIP)"; pelo `atualizar.js`, numa subpasta `pendencias_por_municipio_AAAA-MM-DD`. Há também a planilha da regional, com todos.
- **Planilha (Excel)**, abas Resumo, Óbitos, Encerramento e Duplicidades, com número da notificação, unidade notificadora (nome pelo CNES), datas, nome do paciente e da mãe (quando a exportação traz), município de notificação e de residência. **Tem dados pessoais**: na página de atualização ela é gerada e baixada só no computador de quem atualiza (passo 4); pelo Claude, é gravada fora do repositório (`--pendencias PASTA`; o atualizador recusa gravar dentro do repositório). Nunca vai para o GitHub.
- **Painel**: recebe só as contagens por município de residência e agravo (fichas em aberto agrupadas pela data do prazo), no campo `pendencias` do bloco de dados. Assim os prazos "vence em até 10 dias" são recontados pela data em que a página é aberta.
- Código: `atualizador/pendencias.js` (regras, planilha e contagens; sem bibliotecas externas), usado pela página de atualização e pelo `atualizar.js`.

## Regras importantes

- **Dois anos abertos:** ficam sempre abertos o ano corrente e o anterior (hoje 2025 e 2026; em 2027, 2026 e 2027). Envie os arquivos **dos dois anos** a cada atualização (6 DBF): assim as fichas notificadas em janeiro com sintomas em dezembro entram no ano dos sintomas e o ano anterior recebe os encerramentos tardios. Se faltar o ano anterior, o atualizador e a página avisam.
- **Anos fechados:** os anteriores (hoje 2016 a 2024) estão congelados; arquivos desses anos são ignorados, com aviso. O limite (`fechado_ate`) é calculado sozinho pela data da notificação mais recente (ano dela − 2) e nunca volta para trás: na primeira atualização com fichas de 2027, 2025 fecha automaticamente.
- **População:** se faltar a população de um ano, o atualizador para e pede os 7 valores (opção `--populacao`), que ficam gravados no painel.
- **Caso provável:** todo notificado, exceto descartado. Incidência por 100 mil habitantes, com a população da tabela da VIII GERES.

## Cuidados

- O GitHub Pages é **público**: qualquer pessoa com o link vê o painel. Os dados são agregados, mas em municípios pequenos alguns recortes têm 1 ou 2 casos.
- A versão no Claude não é mais atualizada; use sempre este endereço.

## Histórico

### 15/12/2026 (noite)
- **Pendências para os municípios** a cada atualização: possíveis duplicidades, fichas com encerramento vencendo em até 10 dias ou vencido e óbitos com o prazo do PQA-VS. A página de atualização ganhou o passo 4 (resumo por município e planilha Excel para baixar); o `atualizar.js` grava a mesma planilha fora do repositório.
- Painel: faixa de alerta de pendências abaixo dos filtros e tabela "Pendências no Sinan para os municípios" na aba Qualidade dos dados. Aparecem a partir da próxima atualização da base.

### 15/12/2026
- Passam a ficar abertos sempre os **dois últimos anos** (2025 e 2026). Antes, 2025 estava fechado e as fichas notificadas em 2026 com sintomas na última semana de 2025 não entravam em nenhum dos dois anos. Os números publicados não mudaram; 2025 será recalculado na próxima atualização com os arquivos de 2025 e 2026.
- O limite de anos fechados agora é automático (ano da notificação mais recente − 2), e a página de atualização avisa quando falta o arquivo do ano anterior.

### 03/12/2026
- Base de 2026 atualizada: notificações até 01/12/2026 (SE 48). Dengue 1.411 casos prováveis (antes 1.371), chikungunya 53 (antes 51) e zika 6 (antes 4) na VIII GERES.
- Retirado o botão "Atualizar base de dados" (e o diálogo, a chave do GitHub e a cópia do modelo embutida na página). A atualização passou a ser feita pelo Claude com o atualizador da pasta `atualizador/`. As chaves de acesso do GitHub criadas para o botão não são mais necessárias e podem ser apagadas.
- A página ficou mais leve (sem o modelo duplicado em base64).

### 26/11/2026 (tarde)
- Publicação **automática** no GitHub: o botão "Publicar atualização" grava o `index.html` e o `versao.json` direto no repositório (API do GitHub), com a chave de acesso de quem atualiza. Antes, era preciso baixar o arquivo e enviá-lo à mão.
- Conferência de versão (`versao.json`) para não sobrescrever uma atualização mais nova.
- O download do `index.html` ficou como reserva.

### 26/11/2026
- Publicação no GitHub Pages, com os dados da versão do Claude (notificações até 10/11/2026).
- Adaptações para fora do Claude: botão de atualização por `?atualizar` gerando o `index.html`, CSV pelo download do navegador e link "← Portal da Vigilância".
