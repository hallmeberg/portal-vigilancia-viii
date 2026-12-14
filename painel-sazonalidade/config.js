// Endereço do app do Google Apps Script (termina em /exec).
// O painel busca os dados em  URL_DADOS + "?dados=json".
// Deixe vazio para usar só a importação manual de arquivo.
window.PAINEL_CONFIG = {
  URL_DADOS: '',
  // Meses do período sazonal (1 = jan). Plano SES-PE: março a agosto.
  MESES_SAZONAIS: [3, 8],
  // Atualiza os dados sozinho a cada N minutos (0 desliga).
  ATUALIZAR_MINUTOS: 15,
  // Leitos operacionais por setor. Quando preenchidos, o painel calcula a taxa de
  // ocupação e marca superlotação (acima de 100%). Deixe null se não souber.
  CAPACIDADE: {
    'PSI INTERNAMENTO': null,
    'PSI OBSERVAÇÃO': null,
    'UTI PED': null,
    'Nova UTI PED': null,
    'UTI NEO': null,
    'UCInco Externo': null,
    'PEDIATRIA': null,
  },
};
