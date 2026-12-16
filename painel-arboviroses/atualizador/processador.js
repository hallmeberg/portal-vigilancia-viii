/* Uso: node atualizar.js (ver LEIAME.md da pasta painel-arboviroses) */
/* Processador do Painel de Arboviroses – VIII GERES
   Lê DBF do Sinan Online no navegador e aplica as mesmas regras do atualizador em Python. */
(function (global) {
  'use strict';
  const MUN = { '260020': 'Afrânio', '260300': 'Cabrobó', '260515': 'Dormentes', '260875': 'Lagoa Grande', '260980': 'Orocó', '261110': 'Petrolina', '261260': 'Santa Maria da Boa Vista' };
  const REG = 'VIII GERES';
  const MUNS = Object.values(MUN).concat([REG]);
  const AGRAVOS = ['Dengue', 'Chikungunya', 'Zika'];
  const agravoDe = (id) => { id = (id || '').replace('.', '').toUpperCase(); return id.startsWith('A90') ? 'Dengue' : id === 'A920' || id === 'A92' ? 'Chikungunya' : id === 'A928' ? 'Zika' : null; };
  const ANOS_ABERTOS = 2; // ano corrente e o anterior; os demais ficam congelados
  const LIM_MEDIA = 101, LIM_ALTA = 300, Z = 1.96, SEMANAS_ALERTA = 4, DIAS_OPORTUNO = 60, DIAS_DUP = 30, SEMANAS_CONSOLIDACAO = 3;
  const UF = { '11': 'Rondônia', '12': 'Acre', '13': 'Amazonas', '14': 'Roraima', '15': 'Pará', '16': 'Amapá', '17': 'Tocantins', '21': 'Maranhão', '22': 'Piauí', '23': 'Ceará', '24': 'Rio Grande do Norte', '25': 'Paraíba', '26': 'Pernambuco (outras regiões)', '27': 'Alagoas', '28': 'Sergipe', '29': 'Bahia', '31': 'Minas Gerais', '32': 'Espírito Santo', '33': 'Rio de Janeiro', '35': 'São Paulo', '41': 'Paraná', '42': 'Santa Catarina', '43': 'Rio Grande do Sul', '50': 'Mato Grosso do Sul', '51': 'Mato Grosso', '52': 'Goiás', '53': 'Distrito Federal' };
  const CAMPOS = ['NU_NOTIFIC', 'ID_AGRAVO', 'DT_NOTIFIC', 'NU_ANO', 'ID_MUNICIP', 'DT_SIN_PRI', 'DT_NASC', 'FONETICA_N', 'NU_IDADE_N', 'CS_SEXO', 'CS_GESTANT', 'CS_RACA', 'SG_UF', 'ID_MN_RESI', 'CLASSI_FIN', 'CRITERIO', 'EVOLUCAO', 'DT_ENCERRA', 'HOSPITALIZ', 'SOROTIPO', 'CLINC_CHIK', 'NDUPLIC_N',
    'ID_UNIDADE', 'DT_OBITO', 'NM_PACIENT', 'NM_MAE_PAC']; // os quatro últimos só para a planilha de pendências (nunca vão para o painel)
  const DIA = 86400000;

  // ---------------------------------------------------------------- DBF
  function lerDBF(buffer) {
    const dv = new DataView(buffer);
    const n = dv.getUint32(4, true), hlen = dv.getUint16(8, true), rlen = dv.getUint16(10, true);
    const bytes = new Uint8Array(buffer);
    const dec = new TextDecoder('latin1');
    const campos = []; let off = 32, pos = 1;
    while (off < hlen - 1 && bytes[off] !== 0x0d) {
      let nome = ''; for (let i = 0; i < 11 && bytes[off + i] !== 0; i++) nome += String.fromCharCode(bytes[off + i]);
      const tipo = String.fromCharCode(bytes[off + 11]), tam = bytes[off + 16];
      campos.push({ nome, tipo, tam, pos }); pos += tam; off += 32;
    }
    const usar = campos.filter((c) => CAMPOS.includes(c.nome));
    if (!usar.some((c) => c.nome === 'ID_AGRAVO')) throw new Error('arquivo sem o campo ID_AGRAVO: não parece uma exportação do Sinan');
    const regs = [];
    for (let i = 0; i < n; i++) {
      const base = hlen + i * rlen;
      if (base + rlen > bytes.length) break;
      if (bytes[base] === 0x2a) continue; // registro apagado
      const r = {};
      for (const c of usar) r[c.nome] = dec.decode(bytes.subarray(base + c.pos, base + c.pos + c.tam)).trim();
      regs.push(r);
    }
    return regs;
  }

  // planilha (Excel/CSV convertida do DBF): mesmos campos, valores normalizados como no DBF
  function normalizar(obj) {
    const r = {};
    for (const c of CAMPOS) {
      let v = obj[c];
      if (v === undefined || v === null) { r[c] = ''; continue; }
      if (c.startsWith('DT_')) {
        if (typeof v === 'number') { const t = Math.round((v - 25569) * DIA); const d = new Date(t); v = d.getUTCFullYear() + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0'); }
        else if (v instanceof Date) { v = v.getFullYear() + String(v.getMonth() + 1).padStart(2, '0') + String(v.getDate()).padStart(2, '0'); }
        else { const s = String(v).trim(); let m; if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) v = m[1] + m[2] + m[3]; else if ((m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/))) v = m[3] + m[2] + m[1]; else v = s.replace(/\D/g, '').slice(0, 8); }
        r[c] = v; continue;
      }
      r[c] = typeof v === 'number' ? String(Number.isInteger(v) ? v : v) : String(v).trim();
    }
    return r;
  }

  // ---------------------------------------------------------------- datas e semanas
  const dataDBF = (s) => (s && /^\d{8}$/.test(s) && s !== '00000000') ? Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)) : null;
  const se1 = (a) => { const j4 = Date.UTC(a, 0, 4); const dow = new Date(j4).getUTCDay(); return j4 - dow * DIA; };
  const semanasNoAno = (a) => Math.round((se1(a + 1) - se1(a)) / DIA) / 7;
  function semanaEpi(t) { let a = new Date(t).getUTCFullYear() + 1; while (se1(a) > t) a--; return [a, Math.floor((t - se1(a)) / DIA / 7) + 1]; }
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  const dias = (a, b) => Math.round((a - b) / DIA);
  // arredondamentos iguais aos do pandas (meio para o par) e do Python
  const rnd = (x, d) => { const m = Math.pow(10, d); const v = x * m; const f = Math.floor(v); const df = v - f; let r = df > 0.5 ? f + 1 : df < 0.5 ? f : (f % 2 === 0 ? f : f + 1); return r / m; };
  const classeInc = (i) => i < LIM_MEDIA ? 'Baixa' : (i < LIM_ALTA ? 'Média' : 'Alta');

  // ---------------------------------------------------------------- preparo
  function preparar(lista) {
    // lista: [{regs, ordem}] na ordem das exportações; mesma ficha em duas exportações -> fica a mais recente
    const mapa = new Map();
    lista.forEach((arq, ordem) => arq.regs.forEach((r) => { mapa.set([r.NU_NOTIFIC, r.ID_MUNICIP, r.DT_NOTIFIC, r.ID_AGRAVO].join('|'), r); }));
    const out = [];
    for (const r0 of mapa.values()) {
      const r = Object.assign({}, r0);
      r.notif = dataDBF(r.DT_NOTIFIC); r.sin = dataDBF(r.DT_SIN_PRI); r.nasc = dataDBF(r.DT_NASC); r.enc = dataDBF(r.DT_ENCERRA);
      r.agravo = agravoDe(r.ID_AGRAVO);
      if (!r.agravo) continue;
      r.res7 = r.ID_MN_RESI in MUN;
      let c = r.CLASSI_FIN || '';
      if (r.agravo === 'Chikungunya') c = c === '1' ? '13' : c === '2' ? '5' : c;
      if (r.agravo === 'Zika') c = c === '1' ? '14' : c === '2' ? '5' : c;  // Sinan Net: 1 confirmado, 2 descartado
      r.cls = c;
      const lag = (r.notif !== null && r.sin !== null) ? dias(r.notif, r.sin) : NaN;
      r.sin_invalida = r.sin === null || lag < 0 || lag > 90;
      const ref = r.sin_invalida ? r.notif : r.sin;
      if (ref === null) continue;
      [r.ano, r.se] = semanaEpi(ref);
      const cr = r.CRITERIO || '', ev = r.EVOLUCAO || '';
      r.descartado = c === '5'; r.provavel = !r.descartado;
      r.confirmado = ['10', '11', '12', '13', '14'].includes(c) && (cr === '1' || cr === '2');
      r.inconclusivo = c === '8'; r.em_invest = c === '' || cr === '3';
      r.dsa = c === '11'; r.dg = c === '12';
      r.obito = ev === '2'; r.obito_inv = ev === '4'; r.obito_out = ev === '3';
      r.hosp = r.HOSPITALIZ === '1'; r.dup2 = r.NDUPLIC_N === '2';
      r.crit_lab = r.confirmado && cr === '1'; r.crit_clin = r.confirmado && cr === '2';
      r.cronica = r.CLINC_CHIK === '2';
      r.gest = { '1': '1º trimestre', '2': '2º trimestre', '3': '3º trimestre', '4': 'IG ignorada' }[r.CS_GESTANT] || null;
      r.gestante = !!r.gest && r.provavel;
      r.encerrado = r.enc !== null; r.aberto = !r.encerrado;
      r.enc_oport = r.encerrado && r.notif !== null && dias(r.enc, r.notif) <= DIAS_OPORTUNO;
      r.sexo = r.CS_SEXO === 'F' ? 'Feminino' : r.CS_SEXO === 'M' ? 'Masculino' : 'Ignorado';
      r.raca = { '1': 'Branca', '2': 'Preta', '3': 'Amarela', '4': 'Parda', '5': 'Indígena' }[r.CS_RACA] || 'Ignorada';
      r.raca_ign = r.raca === 'Ignorada';
      r.idade_inc = r.sin !== null && r.nasc !== null && r.sin === r.nasc;
      const v = parseFloat(r.NU_IDADE_N);
      let anos = NaN;
      if (!isNaN(v)) { const un = String(Math.trunc(v)).padStart(4, '0')[0]; const val = Math.trunc(v) % 1000; anos = un === '4' ? val : (['1', '2', '3'].includes(un) ? 0 : NaN); }
      if (r.idade_inc) anos = NaN;
      r.faixa = isNaN(anos) || anos < 0 || anos > 200 ? 'Ignorada' : anos <= 0 ? '<1' : anos <= 4 ? '1–4' : anos <= 9 ? '5–9' : anos <= 14 ? '10–14' : anos <= 19 ? '15–19' : anos <= 29 ? '20–29' : anos <= 39 ? '30–39' : anos <= 49 ? '40–49' : anos <= 59 ? '50–59' : anos <= 69 ? '60–69' : anos <= 79 ? '70–79' : '80+';
      r.classe = c === '12' ? 'Dengue grave' : c === '11' ? 'Dengue com sinais de alarme' : c === '10' ? 'Dengue' : c === '13' ? 'Chikungunya' : c === '14' ? 'Zika' : c === '8' ? 'Inconclusivo' : c === '5' ? 'Descartado' : 'Sem classificação';
      out.push(r);
    }
    return out;
  }

  const cmpData = (a, b) => (a === null && b === null) ? 0 : a === null ? 1 : b === null ? -1 : a - b;
  const cmpTxt = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  function deduplicar(regs) {
    const pri = { '12': 1, '11': 2, '10': 3, '13': 3, '14': 3, '8': 4, '': 5, '5': 6 };
    regs.forEach((r, i) => {
      r.pri = pri[r.cls] ?? 5;
      const sem = r.nasc === null || (r.FONETICA_N || '').trim() === '';
      r.grp = sem ? 'U' + i : (r.FONETICA_N + '|' + r.nasc + '|' + r.agravo);
    });
    const ord = regs.slice().sort((a, b) => cmpData(a.sin, b.sin) || cmpTxt(a.NU_NOTIFIC, b.NU_NOTIFIC) || cmpTxt(a.ID_MUNICIP, b.ID_MUNICIP));
    const ult = new Map(), cont = new Map();
    for (const r of ord) {
      const p = ult.get(r.grp);
      const dif = (p !== undefined && p !== null && r.sin !== null) ? dias(r.sin, p) : NaN;
      const novo = isNaN(dif) || dif > DIAS_DUP;
      const k = (cont.get(r.grp) || 0) + (novo ? 1 : 0);
      cont.set(r.grp, k); r.epi = k; ult.set(r.grp, r.sin);
    }
    const ord2 = ord.slice().sort((a, b) => (a.pri - b.pri) || cmpData(a.enc, b.enc) || cmpData(a.notif, b.notif) || cmpTxt(a.NU_NOTIFIC, b.NU_NOTIFIC) || cmpTxt(a.ID_MUNICIP, b.ID_MUNICIP));
    const vistos = new Set();
    for (const r of ord2) { const k = r.grp + '#' + r.epi; r.dup_prov = vistos.has(k); vistos.add(k); }
    return regs;
  }

  // ---------------------------------------------------------------- utilidades de tabela
  const conta = (lista, chave) => { const m = new Map(); for (const r of lista) { const k = chave(r); m.set(k, (m.get(k) || 0) + 1); } return m; };
  const k = (...a) => a.join('\u0001');
  const comRegiao = (lista) => { const o = []; for (const r of lista) { o.push([r, r.MUN]); o.push([r, REG]); } return o; };

  // ---------------------------------------------------------------- fatias (anos cobertos)
  function fatias(regs, cobertura, POP, ANO_ATUAL, SE_ATUAL) {
    const CONS_INI = SE_ATUAL - (SEMANAS_CONSOLIDACAO - 1);
    const coberto = (ag, a) => cobertura.has(k(ag, a));
    const r = deduplicar(regs.filter((x) => x.res7 && !x.dup2));
    r.forEach((x) => { x.MUN = MUN[x.ID_MN_RESI]; });
    const u = r.filter((x) => !x.dup_prov && coberto(x.agravo, x.ano));
    const both = comRegiao(u);
    const anosCob = [...new Set([...cobertura].map((s) => +s.split('\u0001')[1]))].sort();
    const F = { resumo: [], semanal: [], perfil: [], classificacao_laboratorio: [], qualidade: [], atendidos_fora: [] };
    // resumo e qualidade
    const ag = new Map();
    const add = (key, campo, v) => { let o = ag.get(key); if (!o) { o = {}; ag.set(key, o); } o[campo] = (o[campo] || 0) + v; };
    const MED = { notificados: () => 1, provaveis: (x) => +x.provavel, confirmados: (x) => +x.confirmado, descartados: (x) => +x.descartado, inconclusivos: (x) => +x.inconclusivo, em_investigacao: (x) => +x.em_invest, sinais_alarme: (x) => +x.dsa, graves: (x) => +x.dg, obitos: (x) => +x.obito, obitos_em_investigacao: (x) => +x.obito_inv, obitos_outras_causas: (x) => +x.obito_out, hospitalizados: (x) => +x.hosp, gestantes: (x) => +x.gestante, conf_laboratorial: (x) => +x.crit_lab, conf_clinico_epidemiologico: (x) => +x.crit_clin, chik_cronica: (x) => +x.cronica,
      encerrados: (x) => +x.encerrado, encerrados_oportunos: (x) => +x.enc_oport, abertos: (x) => +x.aberto, raca_ignorada: (x) => +x.raca_ign, data_sintomas_inconsistente: (x) => +x.sin_invalida, idade_inconsistente: (x) => +x.idade_inc };
    for (const [x, m] of both) for (const c in MED) add(k(x.agravo, x.ano, m), c, MED[c](x));
    const dups = r.filter((x) => x.dup_prov && coberto(x.agravo, x.ano));
    const dupc = new Map(); for (const [x, m] of comRegiao(dups)) { const kk = k(x.agravo, x.ano, m); dupc.set(kk, (dupc.get(kk) || 0) + 1); }
    for (const a of AGRAVOS) for (const y of anosCob) if (coberto(a, y)) for (const m of MUNS) {
      const o = ag.get(k(a, y, m)) || {};
      const g = (c) => o[c] || 0;
      const pop = POP[m][y];
      const rr = { agravo: a, ano: y, municipio: m };
      ['notificados', 'provaveis', 'confirmados', 'descartados', 'inconclusivos', 'em_investigacao', 'sinais_alarme', 'graves', 'obitos', 'obitos_em_investigacao', 'obitos_outras_causas', 'hospitalizados', 'gestantes', 'conf_laboratorial', 'conf_clinico_epidemiologico', 'chik_cronica'].forEach((c) => { rr[c] = g(c); });
      rr.populacao = pop;
      rr.incidencia = rnd(rr.provaveis / pop * 1e5, 1);
      rr.classe_incidencia = classeInc(rr.incidencia);
      rr.pct_descartados = rr.notificados > 0 ? rnd(rr.descartados / rr.notificados * 100, 1) : null;
      rr.pct_conf_laboratorial = rr.confirmados > 0 ? rnd(rr.conf_laboratorial / rr.confirmados * 100, 1) : null;
      F.resumo.push(rr);
      const q = { agravo: a, ano: y, municipio: m, notificados: g('notificados'), encerrados: g('encerrados'), encerrados_oportunos: g('encerrados_oportunos'), abertos: g('abertos'), inconclusivos: g('inconclusivos'), raca_ignorada: g('raca_ignorada'), data_sintomas_inconsistente: g('data_sintomas_inconsistente'), idade_inconsistente: g('idade_inconsistente') };
      q.duplicidades_removidas = dupc.get(k(a, y, m)) || 0;
      q.pct_encerramento_oportuno = q.encerrados > 0 ? rnd(q.encerrados_oportunos / q.encerrados * 100, 1) : null;
      q.pct_raca_ignorada = q.notificados > 0 ? rnd(q.raca_ignorada / q.notificados * 100, 1) : null;
      F.qualidade.push(q);
    }
    // semanal
    const wp = conta(both.filter(([x]) => x.provavel), ([x, m]) => k(x.agravo, x.ano, m, x.se));
    const wc = conta(both.filter(([x]) => x.confirmado), ([x, m]) => k(x.agravo, x.ano, m, x.se));
    const wn = conta(both, ([x, m]) => k(x.agravo, x.ano, m, x.se));
    for (const a of AGRAVOS) for (const y of anosCob) if (coberto(a, y)) for (const m of MUNS) {
      const nse = y === ANO_ATUAL ? SE_ATUAL : semanasNoAno(y);
      for (let se = 1; se <= nse; se++) {
        const kk = k(a, y, m, se), p = wp.get(kk) || 0;
        F.semanal.push({ agravo: a, ano: y, municipio: m, se, inicio_se: iso(se1(y) + (se - 1) * 7 * DIA), provaveis: p, confirmados: wc.get(kk) || 0, notificados: wn.get(kk) || 0, incidencia: rnd(p / POP[m][y] * 1e5, 2), em_consolidacao: y === ANO_ATUAL && se >= CONS_INI });
      }
    }
    // perfil
    const ORD = { faixa: ['<1', '1–4', '5–9', '10–14', '15–19', '20–29', '30–39', '40–49', '50–59', '60–69', '70–79', '80+', 'Ignorada'], sexo: ['Feminino', 'Masculino', 'Ignorado'], raca: ['Parda', 'Branca', 'Preta', 'Amarela', 'Indígena', 'Ignorada'], gest: ['1º trimestre', '2º trimestre', '3º trimestre', 'IG ignorada'] };
    const NOME = { faixa: 'Faixa etária', sexo: 'Sexo', raca: 'Raça/cor', gest: 'Gestante' };
    const pv = both.filter(([x]) => x.provavel);
    const gs = conta(pv, ([x, m]) => k(x.agravo, x.ano, m, x.faixa, x.sexo));
    for (const dim in ORD) {
      const g = conta(pv, ([x, m]) => k(x.agravo, x.ano, m, x[dim]));
      for (const a of AGRAVOS) for (const y of anosCob) if (coberto(a, y)) for (const m of MUNS) ORD[dim].forEach((c, i) => {
        const d = { agravo: a, ano: y, municipio: m, dimensao: NOME[dim], categoria: c, ordem: i, provaveis: g.get(k(a, y, m, c)) || 0 };
        if (dim === 'faixa') { d.feminino = gs.get(k(a, y, m, c, 'Feminino')) || 0; d.masculino = gs.get(k(a, y, m, c, 'Masculino')) || 0; }
        F.perfil.push(d);
      });
    }
    // classificação e sorotipos
    const ORDC = ['Dengue', 'Dengue com sinais de alarme', 'Dengue grave', 'Chikungunya', 'Zika', 'Inconclusivo', 'Sem classificação', 'Descartado'];
    const PROPRIA = { 'Dengue': 'Dengue', 'Dengue com sinais de alarme': 'Dengue', 'Dengue grave': 'Dengue', 'Chikungunya': 'Chikungunya', 'Zika': 'Zika' };
    const gcl = conta(both, ([x, m]) => k(x.agravo, x.ano, m, x.classe));
    const gst = conta(pv, ([x, m]) => k(x.agravo, x.ano, m, x.SOROTIPO));
    for (const a of AGRAVOS) for (const y of anosCob) if (coberto(a, y)) for (const m of MUNS) {
      ORDC.forEach((c, i) => {
        if (PROPRIA[c] && PROPRIA[c] !== a) return;
        F.classificacao_laboratorio.push({ agravo: a, ano: y, municipio: m, grupo: 'Classificação', categoria: c, ordem: i, n: gcl.get(k(a, y, m, c)) || 0 });
      });
      if (a === 'Dengue') ['1', '2', '3', '4'].forEach((s) => F.classificacao_laboratorio.push({ agravo: a, ano: y, municipio: m, grupo: 'Sorotipo', categoria: 'DENV-' + s, ordem: +s, n: gst.get(k(a, y, m, s)) || 0 }));
    }
    // residentes de fora
    const fo = regs.filter((x) => !x.res7 && (x.ID_MUNICIP in MUN) && coberto(x.agravo, x.ano));
    const fm = new Map();
    for (const x of fo) {
      const kk = k(x.agravo, x.ano, MUN[x.ID_MUNICIP], UF[x.SG_UF] || 'Outros países / ignorado');
      const o = fm.get(kk) || { n: 0, p: 0 }; o.n++; o.p += +x.provavel; fm.set(kk, o);
    }
    [...fm.keys()].sort().forEach((kk) => { const [a, y, mn, rs] = kk.split('\u0001'); const o = fm.get(kk); F.atendidos_fora.push({ agravo: a, ano: +y, municipio_notificacao: mn, residencia: rs, notificados: o.n, provaveis: o.p }); });
    return F;
  }

  // ---------------------------------------------------------------- derivados (depois de juntar as fatias)
  function derivar(B, POP, ANO_ATUAL, SE_ATUAL, dataUlt) {
    const CONS_INI = SE_ATUAL - (SEMANAS_CONSOLIDACAO - 1), REF_FIM = CONS_INI - 1, REF_INI = REF_FIM - (SEMANAS_ALERTA - 1), ANO_ANT = ANO_ATUAL - 1;
    // variação anual
    const idx = new Map(B.resumo.map((r) => [k(r.agravo, r.ano, r.municipio), r]));
    for (const r of B.resumo) {
      const p = idx.get(k(r.agravo, r.ano - 1, r.municipio));
      r.var_provaveis_pct = p && p.provaveis > 0 ? rnd((r.provaveis - p.provaveis) / p.provaveis * 100, 1) : null;
      r.provaveis_ano_anterior = p ? p.provaveis : null;
    }
    for (const s of B.semanal) if (s.ano !== ANO_ATUAL) s.em_consolidacao = false;
    const sidx = new Map(B.semanal.map((s) => [k(s.agravo, s.ano, s.municipio, s.se), s]));
    const anosDados = [...new Set(B.resumo.map((r) => r.ano))];
    const REFA = []; for (let y = ANO_ATUAL - 10; y < ANO_ATUAL; y++) if (anosDados.includes(y)) REFA.push(y);
    const AGS = AGRAVOS.filter((a) => B.resumo.some((r) => r.agravo === a));
    const epid = {}; for (const a of AGS) epid[a] = REFA.filter((y) => { const r = idx.get(k(a, y, REG)); return r && r.incidencia >= LIM_ALTA; });
    // diagrama
    const media = (v) => v.reduce((s, x) => s + x, 0) / v.length;
    const dp = (v) => { if (v.length < 2) return 0; const m = media(v); return Math.sqrt(v.reduce((s, x) => s + (x - m) * (x - m), 0) / (v.length - 1)); };
    const dg = [];
    for (const a of AGS) for (const m of MUNS) for (const [vr, anos] of [['sem_epidemicos', REFA.filter((y) => !epid[a].includes(y))], ['todos', REFA]]) for (let se = 1; se <= 52; se++) {
      const v = anos.map((y) => { const s = sidx.get(k(a, y, m, se)); return s ? s.incidencia : 0; });
      const mu = v.length ? media(v) : 0, sd = dp(v);
      const at = sidx.get(k(a, ANO_ATUAL, m, se));
      dg.push({ agravo: a, municipio: m, variante: vr, se, media: rnd(mu, 2), limite_superior: rnd(mu + Z * sd, 2), limite_inferior: rnd(Math.max(0, mu - Z * sd), 2),
        incidencia_ano_atual: at ? rnd(at.incidencia, 2) : null, em_consolidacao: at ? at.em_consolidacao : null,
        anos_referencia: anos.join(', '), anos_excluidos: vr === 'sem_epidemicos' ? (epid[a].join(', ') || 'nenhum') : 'nenhum' });
    }
    B.diagrama = dg;
    const didx = new Map(dg.filter((d) => d.variante === 'sem_epidemicos').map((d) => [k(d.agravo, d.municipio, d.se), d]));
    // situação atual
    const al = [];
    for (const a of AGS) for (const m of MUNS) {
      const s = (y, se) => { const x = sidx.get(k(a, y, m, se)); return x ? x.provaveis : null; };
      let ca = 0, cb = 0; for (let se = REF_INI; se <= REF_FIM; se++) { ca += s(ANO_ATUAL, se) || 0; cb += s(ANO_ANT, se) || 0; }
      let cons = 0; for (let se = REF_FIM; se > 0; se--) { const x = s(ANO_ATUAL, se), y = s(ANO_ANT, se); if (x !== null && y !== null && x > y) cons++; else break; }
      const sinal = cons >= SEMANAS_ALERTA ? 'Aumento sustentado' : ca > cb ? 'Acima do ano anterior' : ca === 0 ? 'Sem casos' : 'Igual ou abaixo do ano anterior';
      const rr = idx.get(k(a, ANO_ATUAL, m)) || { provaveis: 0, incidencia: 0 };
      let acima = 0; for (let se = REF_INI; se <= REF_FIM; se++) { const d = didx.get(k(a, m, se)); if (d && d.incidencia_ano_atual !== null && d.incidencia_ano_atual > d.limite_superior) acima++; }
      const u = didx.get(k(a, m, REF_FIM));
      const pos = !u || u.incidencia_ano_atual === null ? 'Na média ou abaixo' : u.incidencia_ano_atual > u.limite_superior ? 'Acima do limite superior' : u.incidencia_ano_atual > u.media ? 'Dentro do canal, acima da média' : 'Na média ou abaixo';
      al.push({ agravo: a, municipio: m, se_inicio: REF_INI, se_fim: REF_FIM, provaveis_4se: ca, provaveis_4se_ano_anterior: cb, variacao_pct: cb > 0 ? rnd((ca - cb) / cb * 100, 1) : null,
        incidencia_4se: rnd(ca / POP[m][ANO_ATUAL] * 1e5, 1), semanas_consecutivas_acima_ano_anterior: cons, sinalizacao: sinal, provaveis_ano_atual: rr.provaveis, incidencia_ano_atual: rr.incidencia,
        semanas_acima_limite_4se: acima, posicao_canal: pos });
    }
    B.situacao_atual = al;
    const anosT = B.resumo.map((r) => r.ano);
    B.extracao = [{ item: 'extracao', data_ultima_notificacao: dataUlt, ano_atual: ANO_ATUAL, ano_anterior: ANO_ANT, ano_inicio: Math.min(...anosT), referencia_inicio: REFA[0], referencia_fim: REFA[REFA.length - 1],
      se_atual: SE_ATUAL, se_ref_inicio: REF_INI, se_ref_fim: REF_FIM, se_consolidacao_inicio: CONS_INI }];
    return B;
  }

  const ORDEM = (a, b) => cmpTxt(a.agravo, b.agravo) || cmpTxt(a.municipio, b.municipio) || (a.ano - b.ano) || ((a.se || 0) - (b.se || 0));

  /* arquivos: [{nome, buffer}] na ordem de envio; base: dados atuais (ou null); POP: {municipio:{ano:pop}}
     Ficam abertos os ANOS_ABERTOS últimos anos (o da notificação mais recente e o anterior); os demais são congelados.
     fechadoAteMin: limite gravado no painel; o limite nunca volta para trás. */
  function atualizar(arquivos, base, POP, aviso, fechadoAteMin) {
    const lidos = arquivos.map((a) => ({ nome: a.nome, regs: (a.regs ? a.regs : lerDBF(a.buffer)).filter((r) => agravoDe(r.ID_AGRAVO)) }));
    if (!lidos.some((l) => l.regs.length)) throw new Error('nenhuma ficha de dengue, chikungunya ou zika nos arquivos');
    const resumoArq = lidos.map((l) => {
      const ags = [...new Set(l.regs.map((r) => agravoDe(r.ID_AGRAVO)))];
      const anos = [...new Set(l.regs.map((r) => r.NU_ANO))].filter(Boolean).sort();
      return { nome: l.nome, fichas: l.regs.length, agravos: ags, anos };
    });
    const regs = preparar(lidos);
    if (!regs.length) throw new Error('Nenhuma ficha válida nos arquivos.');
    const semFon = regs.filter((r) => !(r.FONETICA_N || '').trim()).length / regs.length, semNasc = regs.filter((r) => r.nasc === null).length / regs.length;
    if ((semFon > 0.5 || semNasc > 0.5) && aviso) aviso('A exportação veio sem chave fonética ou data de nascimento na maioria das fichas: a busca de duplicidades fica limitada.');
    // cobertura: agravo × ano de notificação dos arquivos enviados
    const cobertura = new Set();
    for (const l of lidos) for (const r of l.regs) { const ag = agravoDe(r.ID_AGRAVO); if (/^\d{4}$/.test(r.NU_ANO)) cobertura.add(k(ag, +r.NU_ANO)); }
    // anos abertos: o da notificação mais recente (arquivos ou painel) e o anterior
    const ultBase0 = base && base.extracao && base.extracao[0] ? Date.parse(base.extracao[0].data_ultima_notificacao) : 0;
    const hoje = Date.now() + DIA; // datas de notificação no futuro (erro de digitação) não contam
    const ultTodos = Math.max(ultBase0, ...regs.map((r) => (r.notif && r.notif <= hoje ? r.notif : 0)));
    const anoRef = semanaEpi(ultTodos)[0];
    const fechadoAte = Math.max(anoRef - ANOS_ABERTOS, fechadoAteMin || 0);
    // anos fechados não mudam: arquivos desses anos são ignorados
    const ignorados = [];
    if (fechadoAte) for (const c of [...cobertura]) { const [ag, y] = c.split('\u0001'); if (+y <= fechadoAte) { cobertura.delete(c); ignorados.push(ag + ' ' + y); } }
    ignorados.sort();
    if (!cobertura.size) return { nadaParaAtualizar: true, ignorados, arquivos: resumoArq, fechado_ate: fechadoAte };
    // aviso: ano anterior ainda aberto sem arquivo -> fichas com sintomas nele ficam de fora
    if (aviso) {
      const falta = AGRAVOS.filter((a) => cobertura.has(k(a, anoRef)) && fechadoAte < anoRef - 1 && !cobertura.has(k(a, anoRef - 1)));
      if (falta.length) {
        const perde = regs.filter((r) => r.res7 && !r.dup2 && falta.includes(r.agravo) && +r.NU_ANO === anoRef && r.ano === anoRef - 1).length;
        aviso(`Faltam os arquivos de ${anoRef - 1} (${falta.join(', ')}). O painel deixa ${anoRef - 1} e ${anoRef} abertos: envie os dois anos juntos. Sem ${anoRef - 1}, esse ano não recebe os encerramentos novos` + (perde ? ` e ${perde} ficha(s) notificada(s) em ${anoRef} com sintomas em ${anoRef - 1} ficam fora do painel.` : '.'));
      }
    }
    let ult = Math.max(...regs.filter((r) => cobertura.has(k(r.agravo, +r.NU_ANO))).map((r) => r.notif || 0));
    const ultBase = base && base.extracao && base.extracao[0] ? Date.parse(base.extracao[0].data_ultima_notificacao) : 0;
    if (ultBase > ult) ult = ultBase;
    const [ANO_ATUAL, SE_ATUAL] = semanaEpi(ult);
    const precisa = new Set([...cobertura].map((s) => +s.split('\u0001')[1]).concat([ANO_ATUAL]));
    const faltam = [...precisa].filter((y) => Object.values(MUN).some((m) => !(POP[m] && POP[m][y])));
    if (faltam.length) return { faltaPopulacao: faltam.sort(), arquivos: resumoArq, ignorados, fechado_ate: fechadoAte };
    POP[REG] = {}; for (const y of Object.keys(POP[Object.values(MUN)[0]])) POP[REG][y] = Object.values(MUN).reduce((s, m) => s + (POP[m][y] || 0), 0);
    const F = fatias(regs, cobertura, POP, ANO_ATUAL, SE_ATUAL);
    const B = {};
    const fora = (r) => !cobertura.has(k(r.agravo, r.ano));
    for (const nome of ['resumo', 'semanal', 'perfil', 'classificacao_laboratorio', 'qualidade', 'atendidos_fora']) {
      const antigos = base && base[nome] ? base[nome].filter(fora) : [];
      B[nome] = antigos.concat(F[nome]);
    }
    for (const nome of ['resumo', 'semanal', 'qualidade']) B[nome].sort(ORDEM);
    derivar(B, POP, ANO_ATUAL, SE_ATUAL, iso(ult));
    const anosCob = [...cobertura].map((s) => s.split('\u0001')).sort((a, b) => cmpTxt(a[0], b[0]) || (+a[1] - +b[1]));
    const conf = B.resumo.filter((r) => r.municipio === REG && r.ano === ANO_ATUAL).map((r) => ({ agravo: r.agravo, notificados: r.notificados, provaveis: r.provaveis, confirmados: r.confirmados, incidencia: r.incidencia }));
    return { base: B, fichas: regs, fechado_ate: fechadoAte, arquivos: resumoArq, ignorados, cobertura: anosCob, conferencia: conf, ano_atual: ANO_ATUAL, se_atual: SE_ATUAL, data_ultima: iso(ult) };
  }

  const api = { atualizar, lerDBF, normalizar, MUN, REG };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.ArboProc = api;
})(typeof window !== 'undefined' ? window : globalThis);

