# Painel de Situação de Saúde · VIII GERES

Mortalidade e natalidade da VIII Região de Saúde de Pernambuco e de seus 7 municípios (Afrânio, Cabrobó, Dormentes, Lagoa Grande, Orocó, Petrolina e Santa Maria da Boa Vista), de 2006 a 2026, no modelo do Card de Indicadores SEPLAG/NGR da SES-PE.

- **Endereço público (link oficial):** https://hallmeberg.github.io/portal-vigilancia-viii/painel-situacao-saude/
- **Arquivo:** `index.html` (página única, com os dados agregados embutidos, cerca de 1,1 MB)
- **Publicado no GitHub em:** 26/11/2026, a partir da versão do Claude (https://claude.ai/artifact/V2TtZXG5HCFiHPV4uT1WgL), que deixa de ser o link oficial

## O que o painel mostra

| Seção | Conteúdo |
|---|---|
| Indicadores | 7 indicadores de mortalidade (causas evitáveis, DCNT prematura, infância, infantil, materna, acidente de transporte terrestre, a esclarecer) e 1 de natalidade (mães com 7+ consultas de pré-natal), com meta do Card de Metas da Saúde de PE para 2026 |
| Série histórica | Evolução de cada indicador de 2006 a 2026, com a meta e o traço do território em relação à VIII GERES |
| Comparação entre municípios | Mapa e barras por município no ano escolhido |
| Tabela | Todos os anos (2006–2026) de uma vez, por indicador |
| Perfil dos nascidos vivos | Anomalia congênita, tipo de parto, sexo, idade da mãe, semanas de gestação e peso ao nascer, com tipos de anomalia por grupo prioritário do Ministério da Saúde |
| Campo 37 | Investigação de óbitos maternos: classificação do período de ocorrência do óbito (Campo 37 da DO) para mulheres de 10 a 49 anos, com lista dos casos a investigar |
| Indicadores mensais e perfil detalhado | Nascidos vivos por mês (residência e ocorrência em outro município), óbitos por tipo por mês (fetal, infantil, materno, geral), faixa etária da mãe, raça/cor do recém-nascido e da mãe, óbitos por faixa etária e por sexo, qualidade da informação (óbitos por causa mal definida, com alerta a partir de 5%) e um resumo dos 7 indicadores de mortalidade |

Filtros: território (VIII GERES ou um dos 7 municípios) e ano.

## Como atualizar

Diferente do Painel de Arboviroses, este painel **não tem botão de atualização no navegador**: por pedido de quem o criou, as bases do SIM (óbitos) e do SINASC (nascidos vivos) continuam sendo enviadas ao Claude, que recalcula os indicadores, valida a qualidade dos dados e gera um novo `index.html`.

1. Envie ao Claude os arquivos atualizados do SIM (`DO*.DBF`) e do SINASC (`DN*.DBF`) do ano corrente (e do ano anterior, se ainda não fechado).
2. O Claude roda `scripts/atualiza_painel.py` uma vez para cada ano enviado; ele recalcula só aquele ano (indicadores, perfil dos nascidos vivos, tipos de anomalia, Campo 37 e a aba de indicadores mensais) e grava um novo `index.html` autônomo, com os demais anos intactos.
3. O Claude publica o `index.html` neste repositório (ou, manualmente: pasta `painel-situacao-saude` → **Add file → Upload files** → **Commit changes**). O site se atualiza em cerca de 1 minuto.

### Scripts (`scripts/`)

| Arquivo | Função |
|---|---|
| `atualiza_painel.py` | Uso: `python3 atualiza_painel.py ANO DO.DBF DN.DBF index.html saida.html relatorio.json`. Troca os dados do ANO dentro do `index.html` e grava um relatório de comparação (só contagens) |
| `regras.py` | Códigos dos 7 municípios e listas CID-10 de cada indicador (evitáveis <5 anos e 5–74 anos, DCNT, materna, ATT, a esclarecer) |
| `agrega_do.py`, `agrega_dn.py`, `agrega_c37.py` | Contagens do SIM, do SINASC e do Campo 37 |
| `agrega_mensal.py` | Aba de indicadores mensais e perfil detalhado (por mês, raça/cor, faixa etária, sexo e causa mal definida), com a linha VIII GERES |
| `ref/municipios.csv` | Nomes dos municípios pelo código IBGE (repositório público kelvins/municipios-brasileiros), para o município de ocorrência no Campo 37 |

Precisam de Python 3 com `pandas` e `dbfread`. Os arquivos DBF **nunca** entram no repositório (têm nomes, endereços e Cartão SUS).

Os arquivos do SIM/SINASC são lidos só pelo Claude, em sessão isolada. O `index.html` gerado traz apenas contagens agregadas: nenhum nome, endereço, telefone, Cartão SUS ou outro dado identificável.

## Regras importantes

- **Anos fechados:** 2006 a 2024 estão congelados e não recebem atualização. Só o ano corrente (parcial) e o ano anterior (preliminar) são atualizados.
- **Mortalidade materna:** usa a causa básica registrada no SIM, independentemente do resultado da investigação.
- **Metas:** as metas mostradas são as do Card de Metas da Saúde de Pernambuco para 2026 (SEPLAG/NGR SES), por enquanto únicas para todos os territórios. Quando houver metas próprias da VIII GERES ou de cada município, elas substituem a estadual.
- **Campo 37:** considera óbitos não fetais de mulheres de 10 a 49 anos residentes. Campo 37 = 8 → descartado para materno; em branco ou = 9 → possível óbito materno a investigar; de 1 a 5 com causa básica fora do capítulo O → também a investigar.

## Cuidados

- O GitHub Pages é **público**: qualquer pessoa com o link vê o painel. Os dados são agregados, mas em municípios pequenos alguns recortes têm poucos casos.
- A versão no Claude não é mais atualizada; use sempre este endereço.
- O painel original no Claude é do tipo "Dashboard" (dados em banco próprio da plataforma) e não pode ser exportado automaticamente: esta cópia estática foi reconstruída à mão (HTML, CSS e JavaScript próprios, com os mesmos cálculos e o mesmo desenho dos gráficos), com os dados agregados do dia da publicação embutidos no arquivo.

## Histórico

### 18/12/2026 (gráficos)
Revisão de todos os gráficos em tela de computador (1400 px), tablet (1024 e 768 px) e celular (390, 360 e 320 px), para todos os territórios, anos e abas, procurando textos sobrepostos ou cortados. Os dados não mudaram. Correções:
- **Série histórica** (indicadores e perfil dos nascidos vivos): o rótulo "Meta" saía cortado na borda direita; o valor do ano selecionado ficava em cima da linha tracejada de 2025/2026; o rótulo "VIII GERES" encostava no último ponto e podia cair em cima do rótulo da meta. Agora a margem direita é calculada pelo tamanho do texto, o valor vai para cima ou para baixo do ponto conforme a linha chega, e os rótulos têm contorno branco.
- **Barras por município** (indicadores, perfil e Campo 37) e **tipos de anomalia**: nomes longos ("Santa Maria da Boa Vista", "Defeitos da parede abdominal") entravam por baixo das barras no celular; agora são abreviados quando não cabem, com o nome completo ao passar o mouse. Os valores ficam legíveis sobre a linha tracejada da meta / VIII GERES, e a largura dos valores é medida de verdade (antes um valor podia sair cortado).
- **Tipos de anomalia**: quando o painel era aberto com outro indicador do perfil e depois se voltava para "Anomalia congênita", os nomes dos grupos ficavam todos sobre as barras (as medidas eram feitas com a seção oculta). Corrigido.
- **Mapas**: nomes e valores de municípios vizinhos (Lagoa Grande, Santa Maria da Boa Vista e Orocó) se sobrepunham no celular; agora são afastados automaticamente e ganharam contorno branco.
- **Campo 37, série histórica**: os anos 2025 e 2026 do eixo saíam colados; os rótulos agora contam a partir de 2026 em intervalos regulares.
- **Tabela "Todos os anos"**: em tela de computador a coluna de 2026 ficava escondida; agora a tabela cabe e, quando precisa rolar, abre já nos anos mais recentes, com a coluna dos indicadores fixa.
- **Tabelas da aba mensal** (causa mal definida e resumo): no celular as colunas da direita ficavam cortadas; agora os títulos quebram linha e a tabela cabe na tela.

### 18/12/2026
- Atualização de **2025 e 2026** com `DO2025/DN2025` e `DO2026/DN2026` exportados em 18/12/2026. 2026: óbitos até 14/12/2026 e nascimentos até 11/12/2026. **Todas as abas agora usam o mesmo corte**; o aviso de corte de 09/11 na aba de indicadores mensais foi retirado.
- VIII GERES em 2026: 1.321 óbitos evitáveis (antes 1.277), 550 por DCNT de 30 a 69 anos (527), 119 de menores de 5 anos (114), 99 de menores de 1 ano (94), 3 maternos (3), 141 por ATT (138), 72 a esclarecer (71), 6.641 nascidos vivos (6.386), dos quais 5.506 com 7+ consultas (5.298). Campo 37: 45 a investigar, 3 com causa obstétrica, 149 descartados. Causa mal definida: 8,2% dos óbitos não fetais (238 de 2.891), acima da meta de 5%.
- 2025 praticamente igual à versão anterior (ex.: 1.470 óbitos evitáveis contra 1.471; 8.539 nascidos vivos contra 8.540).
- Correção na aba de indicadores mensais: as barras dos gráficos "Nascidos vivos por mês" e "Óbitos por tipo, por mês" não apareciam (o mês vinha como texto e a posição da barra não era calculada). Agora aparecem.
- Novo `scripts/agrega_mensal.py`; conferido contra os valores de 2025 da aba (diferenças de 0 a 2 registros, por mudanças na própria base).

### 17/12/2026
- Nova aba "Indicadores mensais e perfil detalhado": nascidos vivos por mês (residência e ocorrência em outro município), óbitos por tipo por mês (fetal, infantil, materno, geral), faixa etária da mãe, raça/cor do recém-nascido e da mãe, óbitos por faixa etária e por sexo, óbitos por causa mal definida (com alerta a partir de 5%) e um resumo dos 7 indicadores de mortalidade. Série completa de 2006 a 2026, mês a mês.
- A raça/cor do recém-nascido (RACACOR) aparece quase sempre como "Ignorado" nas bases mais antigas; a da mãe (RACACORMAE) é mais completa — registrado em Sobre os dados.
- **Esta aba ficou com corte de dados até 09/11/2026**, mais antigo que o das demais abas (já em 01/12 e 27/11, pela atualização de 03/12/2026 abaixo). O aviso aparece na própria aba e em Sobre os dados; será eliminado na próxima atualização, quando todas as abas passarem a usar o mesmo corte.

### 03/12/2026
- Atualização de 2026 com `DO2026.DBF` e `DN2026.DBF` exportados em 03/12/2026: óbitos até 01/12/2026 e nascimentos até 27/11/2026 (antes: 09/11 e 08/11).
- VIII GERES em 2026: 1.277 óbitos evitáveis (antes 1.198), 527 por DCNT de 30 a 69 anos (494), 114 de menores de 5 anos (104), 94 de menores de 1 ano (85), 3 maternos (3), 138 por ATT (123), 71 a esclarecer (69) e 6.386 nascidos vivos (5.969), dos quais 5.298 com 7+ consultas (4.941).
- Campo 37 em 2026: 44 óbitos a investigar (eram 47; parte foi investigada e passou a descartada), 3 com causa obstétrica e 142 descartados.
- Correção dos rótulos do Campo 37 em toda a série, pelo dicionário do SIM (variável TPMORTEOCO): 1 = na gravidez, 2 = no parto, 3 = no abortamento, 4 = até 42 dias após o parto, 5 = de 43 dias a 1 ano. Os rótulos antigos de 2, 4 e 5 estavam trocados (o 5, por exemplo, aparecia como "Não ocorreu nesses períodos", que é o código 8). Só o texto mudou: a classificação dos casos e as contagens continuam as mesmas.
- Cálculo passou a ficar em `scripts/` (antes não havia código guardado). Conferência: aplicado à base nova recortada pela data de cadastro até 13/11/2026, reproduz a versão anterior com diferença de menos de 1% (as sobras vêm de causas corrigidas depois das investigações). Perfil dos nascidos vivos, tipos de anomalia e Campo 37 seguem as mesmas regras da versão anterior.
- 2006 a 2025 sem alteração.

### 26/11/2026
- Publicação no GitHub Pages, com os dados da versão do Claude (óbitos e nascimentos até 09/11/2026).
- Reconstrução fora do Claude: HTML/CSS/JS próprios (sem depender da plataforma do Claude), d3.js via CDN, link "← Portal da Vigilância em Saúde".
