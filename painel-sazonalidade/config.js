// Endereço do app do Google Apps Script (termina em /exec).
// O painel busca os dados em  URL_DADOS + "?dados=json".
// Deixe vazio para usar só a importação manual de arquivo.
window.PAINEL_CONFIG = {
  URL_DADOS: 'https://script.google.com/macros/s/AKfycbwcoHMCUxOaOpNEXv02itG1dSNvbJYx-rqdhZHhgtGTcKaMlvsWQokUM1Udrl-q2yX9/exec',
  // Meses do período sazonal (1 = jan). Plano SES-PE: março a agosto.
  MESES_SAZONAIS: [3, 8],
  // Atualiza os dados sozinho a cada N minutos (0 desliga).
  ATUALIZAR_MINUTOS: 15,
  // Leitos operacionais por setor. Quando preenchidos, o painel calcula a taxa de
  // ocupação e marca superlotação (acima de 100%). Deixe null se não souber.
  CAPACIDADE: {
    'PSI INTERNAMENTO': 6, // sala vermelha: 3 clínicos + 3 respiratórios
    'PSI OBSERVAÇÃO': null, // a informar (sem distinção resp./clínico)
    'UTI PED': 10,
    'Nova UTI PED': null, // a informar
    'UTI NEO': 10, // 2 para respiratórios e/ou isolamento
    'UCInco Externo': 43,
    'PEDIATRIA': 35, // 16 clínicos + 19 respiratórios
  },
};
