/* Gerador da aba "Notificação por unidade" – Painel de Arboviroses, VIII GERES
   Mesmas regras do gerar.py, para rodar no navegador (página de atualização) ou no Node.
   Uso: NotifGen.gerar({ dbfs:[ArrayBuffer...], cnes:{competencia, colunas, linhas}, geo, modelo, libs:{css, js, heat} })
        NotifGen.filtrarCNES(file|texto)  -> {competencia, colunas, linhas} só com os 7 municípios */
(function (global) {
  'use strict';
  const MUN = { '261110': 'Petrolina', '260020': 'Afrânio', '260300': 'Cabrobó', '260515': 'Dormentes', '260875': 'Lagoa Grande', '260980': 'Orocó', '261260': 'Santa Maria da Boa Vista' };
  const MUNS = Object.values(MUN).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const MN = { 'Petrolina': 'PETROLINA', 'Afrânio': 'AFRANIO', 'Cabrobó': 'CABROBO', 'Dormentes': 'DORMENTES', 'Lagoa Grande': 'LAGOA GRANDE', 'Orocó': 'OROCO', 'Santa Maria da Boa Vista': 'SANTA MARIA DA BOA VISTA' };
  const CAMPOS = ['NU_NOTIFIC', 'ID_AGRAVO', 'DT_NOTIFIC', 'SEM_NOT', 'ID_MUNICIP', 'ID_UNIDADE', 'ID_MN_RESI', 'NM_BAIRRO'];
  const COLS_CNES = ['CO_UNIDADE', 'CO_CNES', 'NO_FANTASIA', 'NO_BAIRRO', 'TP_UNIDADE', 'CO_NATUREZA_JUR', 'NU_LATITUDE', 'NU_LONGITUDE', 'CO_MOTIVO_DESAB'];
  const TIPO = { '01': 'Posto de saúde', '02': 'Centro de saúde / UBS', '05': 'Hospital geral', '07': 'Hospital especializado', '15': 'Unidade mista', '04': 'Policlínica', '62': 'Hospital-dia', '68': 'Secretaria / vigilância', '72': 'Saúde indígena', '40': 'Unidade móvel', '36': 'Clínica especializada', '39': 'Apoio diagnóstico', '70': 'CAPS', '20': 'Pronto-socorro geral', '21': 'Pronto-socorro especializado', '73': 'Pronto atendimento' };
  const SIG = new Set(['UBS', 'USF', 'ESF', 'PSF', 'CNES', 'CTA', 'SAE', 'UPAE', 'UPA', 'II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX', 'SAMU', 'CEAME', 'PDEG', 'HGU', 'CAPS', 'AD', 'CECO', 'N', 'C', 'KM', 'PNAISARI', 'EMULTI', 'USB', 'USA', 'SMS']);
  const MIN = new Set(['DE', 'DA', 'DO', 'DAS', 'DOS', 'E', 'EM', 'NA', 'NO']);
  const APS = 'Atenção primária (UBS/USF)', IND = 'Saúde indígena', HOSP = 'Hospital', POLI = 'Policlínica / pronto atendimento público';

  const agravo = (i) => { i = (i || '').replace('.', '').toUpperCase(); return i.startsWith('A90') ? 'Dengue' : (i === 'A920' || i === 'A92') ? 'Chikungunya' : i === 'A928' ? 'Zika' : null; };
  const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  function tit(s) {
    if (typeof s !== 'string' || !s) return '';
    return s.split(/\s+/).filter(Boolean).map((w, i) => w === 'DR' ? 'Dr' : w === 'DRA' ? 'Dra' : SIG.has(w) ? w : (MIN.has(w) && i > 0) ? w.toLowerCase() : cap(w)).join(' ');
  }
  function norm(x) {
    if (typeof x !== 'string' || !x) return '';
    x = x.normalize('NFKD').replace(/[^\x00-\x7F]/g, '').toUpperCase();
    x = x.replace(/[^A-Z0-9 ]/g, ' ').replace(/\b(BAIRRO|LOTEAMENTO|LOT|CONJ|CONJUNTO|JD)\b/g, ' ');
    return x.replace(/\s+/g, ' ').trim();
  }
  // difflib.SequenceMatcher(None, a, b).ratio() (sem lixo; textos curtos)
  function ratio(a, b) {
    if (!a.length && !b.length) return 1;
    const b2j = new Map(); for (let j = 0; j < b.length; j++) { const ch = b[j]; if (!b2j.has(ch)) b2j.set(ch, []); b2j.get(ch).push(j); }
    const longest = (alo, ahi, blo, bhi) => {
      let bi = alo, bj = blo, bs = 0, j2 = new Map();
      for (let i = alo; i < ahi; i++) {
        const nj = new Map();
        for (const j of (b2j.get(a[i]) || [])) { if (j < blo) continue; if (j >= bhi) break; const k = (j2.get(j - 1) || 0) + 1; nj.set(j, k); if (k > bs) { bi = i - k + 1; bj = j - k + 1; bs = k; } }
        j2 = nj;
      }
      return [bi, bj, bs];
    };
    let m = 0; const fila = [[0, a.length, 0, b.length]];
    while (fila.length) {
      const [alo, ahi, blo, bhi] = fila.pop(); const [i, j, k] = longest(alo, ahi, blo, bhi);
      if (k) { m += k; if (alo < i && blo < j) fila.push([alo, i, blo, j]); if (i + k < ahi && j + k < bhi) fila.push([i + k, ahi, j + k, bhi]); }
    }
    return 2 * m / (a.length + b.length);
  }
  const hav = (la1, lo1, la2, lo2) => { const r = Math.PI / 180; const a = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((lo2 - lo1) * r / 2) ** 2; return 6371 * 2 * Math.asin(Math.sqrt(a)); };
  const rnd = (x, d) => { const m = 10 ** d, v = x * m, f = Math.floor(v), df = v - f; const r = df > 0.5 ? f + 1 : df < 0.5 ? f : (f % 2 === 0 ? f : f + 1); return r / m; };
  const median = (xs) => { const s = [...xs].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const dmy = (t) => { const d = new Date(t); return String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + d.getUTCFullYear(); };

  // ponto dentro do polígono ampliado em 0,03 grau (como shapely buffer(0.03).contains)
  function anel(geom) { return geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates; }
  function dentroAmpliado(geom, x, y, buf) {
    let dentro = false, dmin = Infinity;
    for (const poly of anel(geom)) {
      poly.forEach((ring, ri) => {
        let inRing = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, yi] = ring[i], [xj, yj] = ring[j];
          if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inRing = !inRing;
          const dx = xi - xj, dy = yi - yj, L = dx * dx + dy * dy; let t = L ? ((x - xj) * dx + (y - yj) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
          const px = xj + t * dx - x, py = yj + t * dy - y; dmin = Math.min(dmin, Math.sqrt(px * px + py * py));
        }
        if (ri === 0) { if (inRing) dentro = true; } else if (inRing) dentro = false;
      });
    }
    return dentro || dmin < buf;
  }

  // DBF: só os campos usados aqui
  function lerDBF(buffer) {
    const dv = new DataView(buffer), bytes = new Uint8Array(buffer), dec = new TextDecoder('latin1');
    const n = dv.getUint32(4, true), hlen = dv.getUint16(8, true), rlen = dv.getUint16(10, true);
    const campos = []; let off = 32, pos = 1;
    while (off < hlen - 1 && bytes[off] !== 0x0d) {
      let nome = ''; for (let i = 0; i < 11 && bytes[off + i] !== 0; i++) nome += String.fromCharCode(bytes[off + i]);
      const tam = bytes[off + 16]; campos.push({ nome, tam, pos }); pos += tam; off += 32;
    }
    const usar = campos.filter((c) => CAMPOS.includes(c.nome));
    if (!usar.some((c) => c.nome === 'ID_UNIDADE')) throw new Error('arquivo sem o campo ID_UNIDADE');
    const regs = [];
    for (let i = 0; i < n; i++) {
      const b0 = hlen + i * rlen; if (b0 + rlen > bytes.length) break; if (bytes[b0] === 0x2a) continue;
      const r = {}; for (const c of usar) r[c.nome] = dec.decode(bytes.subarray(b0 + c.pos, b0 + c.pos + c.tam)).replace(/^[\s\0]+|[\s\0]+$/g, '');
      regs.push(r);
    }
    return regs;
  }

  // CSV do CNES (tbEstabelecimento, ";" e aspas) -> só os 7 municípios
  function linhaCSV(l) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (q) { if (ch === '"') { if (l[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true; else if (ch === ';') { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur); return out;
  }
  async function filtrarCNES(fonte, nome, progresso) {
    const cod = new Set(Object.keys(MUN)); let cab = null, idx = null; const linhas = [];
    const trata = (l) => {
      if (!l) return; if (l.endsWith('\r')) l = l.slice(0, -1);
      if (!cab) { cab = linhaCSV(l); idx = COLS_CNES.map((c) => cab.indexOf(c)); if (idx.some((i) => i < 0)) throw new Error('o arquivo não parece o tbEstabelecimento do CNES (faltam colunas)'); return; }
      const p = l.indexOf('"') === 0 ? l.slice(1, 7) : l.slice(0, 6); if (!cod.has(p)) return;
      const v = linhaCSV(l); if (!cod.has((v[idx[0]] || '').slice(0, 6))) return;
      linhas.push(idx.map((i) => (v[i] === undefined || v[i] === '') ? null : v[i]));
    };
    if (typeof fonte === 'string') { fonte.split('\n').forEach(trata); }
    else {
      const leitor = fonte.stream().getReader(), dec = new TextDecoder('latin1'); let resto = '', lidos = 0;
      for (;;) {
        const { done, value } = await leitor.read(); if (done) break;
        lidos += value.length; if (progresso) progresso(lidos / fonte.size);
        const txt = resto + dec.decode(value, { stream: true }); const partes = txt.split('\n'); resto = partes.pop(); partes.forEach(trata);
      }
      trata(resto + dec.decode());
    }
    if (!linhas.length) throw new Error('nenhum estabelecimento dos 7 municípios no arquivo');
    const m = /(\d{4})(\d{2})/.exec(nome || ''); return { competencia: m ? m[2] + '/' + m[1] : '', fonte: nome || '', colunas: COLS_CNES, linhas };
  }

  function gerar(o) {
    // fichas
    let regs = []; for (const b of o.dbfs) regs = regs.concat(lerDBF(b));
    const s = [];
    for (const r of regs) {
      const ag = agravo(r.ID_AGRAVO); if (!ag) continue;
      const m = /^(\d{4})(\d{2})(\d{2})$/.exec(r.DT_NOTIFIC || ''); const t = m && r.DT_NOTIFIC !== '00000000' ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
      s.push(Object.assign({}, r, { agravo: ag, t, ano: t === null ? null : new Date(t).getUTCFullYear() }));
    }
    const ano = o.ano || Math.max(...s.filter((x) => x.ano).map((x) => x.ano));
    const rr = s.filter((x) => MUN[x.ID_MUNICIP] && x.ano === ano);

    // CNES
    const ci = Object.fromEntries(o.cnes.colunas.map((c, i) => [c, i]));
    let c = o.cnes.linhas.map((l) => { const g = (k) => l[ci[k]]; return { CO_UNIDADE: g('CO_UNIDADE') || '', CO_CNES: g('CO_CNES'), NO_FANTASIA: g('NO_FANTASIA'), NO_BAIRRO: g('NO_BAIRRO'), TP_UNIDADE: g('TP_UNIDADE'), NAT: g('CO_NATUREZA_JUR') || '', LAT: parseFloat(String(g('NU_LATITUDE') ?? '').replace(',', '.')), LON: parseFloat(String(g('NU_LONGITUDE') ?? '').replace(',', '.')), DES: g('CO_MOTIVO_DESAB') }; })
      .filter((x) => MUN[x.CO_UNIDADE.slice(0, 6)] && (x.DES === null || x.DES === undefined));
    c.forEach((x) => { x.municipio = MUN[x.CO_UNIDADE.slice(0, 6)]; if (!isFinite(x.LAT)) x.LAT = NaN; if (!isFinite(x.LON)) x.LON = NaN; });
    const geoM = {}; o.geo.features.forEach((f) => { geoM[f.properties.municipio] = f.geometry; });

    // localização
    c.forEach((x) => { x.bairro_n = norm(x.NO_BAIRRO); x.dentro = !isNaN(x.LAT) && !isNaN(x.LON) && dentroAmpliado(geoM[x.municipio], x.LON, x.LAT, 0.03); x.lat = x.dentro ? x.LAT : NaN; x.lon = x.dentro ? x.LON : NaN; x.loc = x.dentro ? 'CNES' : ''; });
    const ok = c.filter((x) => x.dentro);
    c.filter((x) => !x.dentro).forEach((x) => {
      if (x.bairro_n && x.bairro_n !== 'ZONA RURAL') { const m = ok.filter((y) => y.municipio === x.municipio && y.bairro_n === x.bairro_n); if (m.length) { x.lat = median(m.map((y) => y.LAT)); x.lon = median(m.map((y) => y.LON)); x.loc = 'aprox. pelo bairro'; } }
    });

    // fichas por unidade
    const porU = new Map();
    for (const r of rr) { let u = porU.get(r.ID_UNIDADE); if (!u) porU.set(r.ID_UNIDADE, u = { n: 0, d: 0, c: 0, z: 0, ult: -Infinity, sem: new Set() }); u.n++; if (r.agravo === 'Dengue') u.d++; else if (r.agravo === 'Chikungunya') u.c++; else u.z++; if (r.t !== null && r.t > u.ult) u.ult = r.t; u.sem.add(r.SEM_NOT); }
    c.forEach((x) => { const u = porU.get(x.CO_CNES); x.notif = u ? u.n : 0; x.dengue = u ? u.d : 0; x.chik = u ? u.c : 0; x.zika = u ? u.z : 0; x.semanas = u ? u.sem.size : 0; x.ult = u && isFinite(u.ult) ? u.ult : null; });

    // quem deveria notificar
    c.forEach((x) => {
      const nome = x.NO_FANTASIA || '', tp = x.TP_UNIDADE;
      let g = ['01', '02'].includes(tp) ? APS : tp === '72' ? IND : ['05', '07', '15'].includes(tp) ? HOSP : (['04', '62', '20', '21', '73'].includes(tp) && x.NAT.startsWith('1')) ? POLI : '';
      if (g === APS && /ESPECIALIDADES|CONVIVENCIA|CEAME|AMBULATORIAL|PNAISARI|EMULTI|CONSULTORIO NA RUA/.test(nome)) g = '';
      if (tp === '15' && /POLICLINICA/.test(nome)) g = POLI;
      if (/REABILITACAO|CTA SAE/.test(nome)) g = '';
      x.grupo = g; x.elegivel = g !== '';
    });

    // bairros dos casos residentes
    const res = s.filter((x) => MUN[x.ID_MN_RESI] && x.ano === ano).map((x) => {
      const mun = MUN[x.ID_MN_RESI]; let bn = x.NM_BAIRRO ? norm(x.NM_BAIRRO).split(MN[mun]).join(' ').replace(/\s+/g, ' ').trim() : '';
      if (bn === 'SEDE MUNICIPAL' || bn === 'SEDE') bn = 'CENTRO'; return { mun, bn, U: x.ID_UNIDADE };
    });
    const cn = new Map();
    for (const m of [...new Set(res.map((x) => x.mun))]) {
      const sb = [...new Set(res.filter((x) => x.mun === m).map((x) => x.bn))];
      for (const cbn of [...new Set(c.filter((x) => x.municipio === m).map((x) => x.bairro_n))]) {
        if (!cbn || cbn === 'ZONA RURAL') continue;
        for (const x of sb) if (x && (x === cbn || ratio(x, cbn) >= 0.88 || (cbn.length >= 6 && x.length >= 6 && (x.startsWith(cbn) || cbn.startsWith(x))))) cn.set(m + '|' + x, cbn);
      }
    }
    const cb = new Map(), own = new Map();
    res.forEach((x) => { const b = cn.get(x.mun + '|' + x.bn) ?? x.bn; const k = x.mun + '|' + b; cb.set(k, (cb.get(k) || 0) + 1); const k2 = k + '|' + x.U; own.set(k2, (own.get(k2) || 0) + 1); });
    c.forEach((x) => { const k = x.municipio + '|' + x.bairro_n; x.casos_bairro = cb.get(k) || 0; x.cb = (x.bairro_n === 'ZONA RURAL' || x.bairro_n === '') ? -1 : x.casos_bairro - (own.get(k + '|' + x.CO_CNES) || 0); });

    // polo notificador mais próximo
    const act = c.filter((x) => x.notif >= 10 && !isNaN(x.lat));
    c.forEach((x) => {
      x.vizinha = ''; x.dist = null; x.vizn = 0;
      const a = act.filter((y) => y.CO_CNES !== x.CO_CNES && y.municipio === x.municipio);
      if (isNaN(x.lat) || !a.length) return;
      let j = 0, dm = Infinity; a.forEach((y, i) => { const d = hav(x.lat, x.lon, y.lat, y.lon); if (d < dm) { dm = d; j = i; } });
      x.vizinha = a[j].NO_FANTASIA; x.dist = rnd(dm, 1); x.vizn = a[j].notif;
    });
    c.forEach((x) => {
      x.situacao = x.notif === 0 ? 'Silenciosa' : x.notif <= 3 ? 'Baixa notificação' : 'Notificante';
      x.p = (!x.elegivel || x.situacao === 'Notificante') ? 0 : x.grupo === IND ? 5 : (x.grupo === HOSP || x.grupo === POLI) ? 4 : (x.dist !== null && x.dist <= 3 && x.cb >= 10) ? 1 : (x.dist !== null && x.dist <= 3) ? 2 : 3;
    });

    const U = c.filter((x) => x.elegivel || x.notif > 0).map((x) => ({
      cnes: x.CO_CNES, nome: tit(x.NO_FANTASIA), mun: x.municipio, tipo: TIPO[x.TP_UNIDADE] || `Outro (${x.TP_UNIDADE})`, grupo: x.grupo || 'Outros notificantes', bairro: tit(x.NO_BAIRRO),
      lat: isNaN(x.lat) ? null : rnd(x.lat, 6), lon: isNaN(x.lon) ? null : rnd(x.lon, 6), loc: x.loc, n: x.notif, d: x.dengue, c: x.chik, z: x.zika, sem: x.semanas,
      ult: x.ult === null ? null : dmy(x.ult), sit: x.elegivel ? x.situacao : 'Notificante', el: x.elegivel, p: x.p, viz: tit(x.vizinha), dist: x.dist, vizn: x.vizn, n3: 0, cb: x.cb }));
    const S = MUNS.map((m) => {
      const a = c.filter((x) => x.municipio === m), e = a.filter((x) => x.elegivel), rm = rr.filter((r) => MUN[r.ID_MUNICIP] === m), tot = rm.length;
      const topu = a.reduce((b, x) => (!b || x.notif > b.notif ? x : b), null);
      const aps = e.filter((x) => x.grupo === APS);
      const o2 = { mun: m, fichas: tot, unid_not: new Set(rm.map((r) => r.ID_UNIDADE)).size, eleg: e.length, sil: e.filter((x) => x.situacao === 'Silenciosa').length, baixa: e.filter((x) => x.situacao === 'Baixa notificação').length,
        notif: e.filter((x) => x.situacao === 'Notificante').length, top: tit(topu.NO_FANTASIA), top_n: topu.notif, top_pct: tot ? rnd(topu.notif / tot * 100, 1) : 0, aps_tot: aps.length, aps_not: aps.filter((x) => x.notif > 0).length };
      for (let k = 1; k <= 5; k++) o2['p' + k] = e.filter((x) => x.p === k).length;
      return o2;
    });
    const ts = rr.map((r) => r.t).filter((t) => t !== null);
    const hoje = new Date();
    const D = { unidades: U, resumo: S, geo: o.geo, periodo: dmy(Math.min(...ts)) + ' a ' + dmy(Math.max(...ts)), cnes: o.cnes.competencia || '', fichas_total: rr.length,
      sem_cnes: rr.length - c.reduce((t, x) => t + x.notif, 0), gerado: String(hoje.getDate()).padStart(2, '0') + '/' + String(hoje.getMonth() + 1).padStart(2, '0') + '/' + hoje.getFullYear() };
    const html = o.modelo.split('@@LEAFLET_CSS@@').join(o.libs.css).split('@@LEAFLET_JS@@').join(o.libs.js).split('@@HEAT_JS@@').join(o.libs.heat)
      .split('@@DADOS@@').join(JSON.stringify(D).replace(/<\//g, '<\\/'));
    const e = c.filter((x) => x.elegivel);
    return { html, dados: D, ano, resumo: S, totais: { eleg: e.length, sil: e.filter((x) => x.situacao === 'Silenciosa').length, baixa: e.filter((x) => x.situacao === 'Baixa notificação').length, fichas: rr.length } };
  }

  const api = { gerar, filtrarCNES, lerDBF, ratio };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.NotifGen = api;
})(typeof window !== 'undefined' ? window : globalThis);
