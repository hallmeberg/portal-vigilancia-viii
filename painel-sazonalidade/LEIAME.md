# Painel de Sazonalidade dos Vírus Respiratórios · VIII GERES

Ocupação pediátrica e classificação de risco (vermelho, amarelo, verde, azul) no Hospital Dom Malan (Petrolina-PE), lançadas diariamente pelo hospital. Período sazonal de março a agosto, conforme o Plano de Contingência das Doenças Respiratórias na Infância da SES-PE.

- **Endereço público:** https://hallmeberg.github.io/portal-vigilancia-viii/painel-sazonalidade/
- **Arquivos:** `index.html` (painel), `config.js` (link dos dados e capacidade dos setores), `lib/chart.umd.js` (Chart.js 4.4.4) e `img/` (logos)
- **Fonte dos dados:** formulário de lançamento do HDM (Google Apps Script) que grava na planilha Google "Base SG - HDM (lançamentos)". O painel lê os dados pelo link do app (`URL_DADOS` em `config.js`) e se atualiza a cada 15 minutos.
- **Código-fonte do formulário:** repositório privado `hallmeberg/painel-sazonalidade-hdm`.

## Dados fora do repositório

Nenhum dado do hospital fica neste repositório. Os lançamentos ficam só na planilha Google. A base de 2026 (01/02 a 05/09/2026, SE 5 a 35) foi carregada na planilha como referência para comparar com 2027.

## Como ligar ou ajustar

1. Em `config.js`, preencha `URL_DADOS` com o link do app da Web (termina em `/exec`).
2. Em `CAPACIDADE`, informe o número de leitos de cada setor para ativar a tabela de lotação (acima de 100% aparece "superlotado").
3. Indicadores usam a **média diária de pacientes por semana epidemiológica** (censo diário), não a soma.
