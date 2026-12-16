/* Pendências do Sinan para os municípios – Painel de Arboviroses, VIII GERES
   Usa as fichas já preparadas pelo processador (processador.js, campo "fichas" do resultado de atualizar) e gera:
   - possíveis duplicidades (mesma regra do painel: chave fonética + nascimento + agravo, sintomas até 30 dias);
   - fichas em aberto com o prazo de encerramento (60 dias da notificação) vencendo em até 10 dias ou já vencido;
   - óbitos (evolução 2, 3 ou 4, ou data do óbito preenchida), com o prazo do PQA-VS (indicador 8, Portaria GM/MS nº 6.878/2025:
     óbitos suspeitos de dengue e chikungunya encerrados em até 60 dias da notificação, meta de 75%).
   A planilha (Excel) tem dados nominais e é gerada só no computador de quem atualiza: nunca vai para o GitHub.
   O painel recebe apenas contagens por município de residência (função agregar). */
(function (global) {
  'use strict';
  const DIA = 86400000, PRAZO = 60, AVISO = 10, META_PQA = 75;
  const PQA = ['Dengue', 'Chikungunya'];
  const AGS = ['Dengue', 'Chikungunya', 'Zika'];
  const SIGLA = { Dengue: 'DEN', Chikungunya: 'CHIK', Zika: 'ZIKA' };
  const CRIT = { '1': 'Laboratorial', '2': 'Clínico-epidemiológico', '3': 'Em investigação' };
  const EVOL = { '1': 'Cura', '2': 'Óbito pelo agravo', '3': 'Óbito por outras causas', '4': 'Óbito em investigação', '9': 'Ignorado' };
  const SEXO = { F: 'Feminino', M: 'Masculino', I: 'Ignorado' };
  const dias = (a, b) => Math.round((a - b) / DIA);
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  const hojeUTC = (d) => { d = d || new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  const dataDBF = (s) => (s && /^\d{8}$/.test(s) && s !== '00000000') ? Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)) : null;
  const ehObito = (r) => ['2', '3', '4'].includes(r.EVOLUCAO) || dataDBF(r.DT_OBITO) !== null;

  /* fichas: resultado.fichas do processador; cobertura: resultado.cobertura ([agravo, ano]);
     MUN: código IBGE -> nome; cnes: conteúdo de cnes_viii.json (opcional); hoje: Date (opcional) */
  function analisar(fichas, cobertura, MUN, cnes, hoje) {
    const H = hojeUTC(hoje);
    const cob = new Set(cobertura.map((c) => c[0] + '|' + (+c[1])));
    const unid = new Map();
    if (cnes && cnes.colunas) { const ic = cnes.colunas.indexOf('CO_CNES'), inn = cnes.colunas.indexOf('NO_FANTASIA'); for (const l of cnes.linhas) unid.set(l[ic], l[inn]); }
    const munNome = (c) => MUN[c] || (c ? 'Cód. IBGE ' + c : '');
    const unidNome = (c) => !c ? '' : unid.has(c) ? unid.get(c) + ' (' + c + ')' : 'CNES ' + c;
    const escopo = fichas.filter((r) => r.res7 && !r.dup2 && cob.has(r.agravo + '|' + (+r.NU_ANO)));
    const temNome = escopo.some((r) => (r.NM_PACIENT || '').trim());
    const base = (r) => ({
      agravo: r.agravo, nu: r.NU_NOTIFIC, mun_not: munNome(r.ID_MUNICIP), unidade: unidNome(r.ID_UNIDADE), dt_not: r.notif, dt_sin: r.sin,
      nome: r.NM_PACIENT || '', nasc: r.nasc, mae: r.NM_MAE_PAC || '', sexo: SEXO[r.CS_SEXO] || 'Ignorado', mun_res: munNome(r.ID_MN_RESI),
      classe: r.classe, criterio: CRIT[r.CRITERIO] || '', evolucao: EVOL[r.EVOLUCAO] || '', dt_enc: r.enc, ano: +r.NU_ANO,
    });

    // ---------- duplicidades
    const grupos = new Map();
    for (const r of fichas) {
      if (!r.res7 || r.dup2 || !r.grp || r.grp[0] === 'U') continue;
      const k = r.grp + '#' + r.epi; let g = grupos.get(k); if (!g) grupos.set(k, g = []); g.push(r);
    }
    const dupDe = new Map(), dup = [], seq = {};
    const noEscopo = new Set(escopo);
    const lista = [...grupos.values()].filter((g) => g.length > 1 && g.some((r) => noEscopo.has(r)));
    lista.sort((a, b) => AGS.indexOf(a[0].agravo) - AGS.indexOf(b[0].agravo) || Math.min(...a.map((r) => r.sin || 0)) - Math.min(...b.map((r) => r.sin || 0)));
    for (const g of lista) {
      const ag = g[0].agravo; seq[ag] = (seq[ag] || 0) + 1;
      const id = SIGLA[ag] + '-' + String(seq[ag]).padStart(3, '0');
      const fica = g.find((r) => !r.dup_prov) || g[0];
      g.sort((a, b) => (a === fica ? -1 : b === fica ? 1 : (a.notif || 0) - (b.notif || 0)));
      for (const r of g) {
        dupDe.set(r, id);
        dup.push(Object.assign(base(r), { grupo: id, acao: r === fica ? 'Manter (sugestão)' : 'Avaliar exclusão', mantida: r === fica,
          dif_sin: r === fica || r.sin === null || fica.sin === null ? null : Math.abs(dias(r.sin, fica.sin)), nduplic: r.NDUPLIC_N || '' }));
      }
    }

    // ---------- encerramento (fichas em aberto)
    const prazoDe = (r) => r.notif === null ? null : r.notif + PRAZO * DIA;
    const enc = [];
    for (const r of escopo) {
      if (r.enc !== null || r.notif === null || ehObito(r)) continue; // óbitos têm planilha própria
      const resta = dias(prazoDe(r), H);
      if (resta > AVISO) continue;
      enc.push(Object.assign(base(r), { resta, prazo: prazoDe(r), desde: dias(H, r.notif), situacao: resta < 0 ? `Vencido há ${-resta} dia(s)` : resta === 0 ? 'Vence hoje' : `Vence em ${resta} dia(s)`, vencido: resta < 0, grupo: dupDe.get(r) || '' }));
    }
    enc.sort((a, b) => (a.vencido - b.vencido) || (a.vencido ? b.resta - a.resta : a.resta - b.resta));

    // ---------- óbitos
    const ob = [];
    for (const r of escopo) {
      if (!ehObito(r) || r.notif === null) continue;
      const pz = prazoDe(r), aberto = r.enc === null, resta = dias(pz, H), ate = aberto ? null : dias(r.enc, r.notif);
      const situacao = aberto ? (resta < 0 ? `Aberto: prazo vencido há ${-resta} dia(s)` : resta === 0 ? 'Aberto: vence hoje' : `Aberto: vence em ${resta} dia(s)`) : (ate <= PRAZO ? 'Encerrado em até 60 dias' : `Encerrado após ${ate} dias`);
      ob.push(Object.assign(base(r), { situacao, aberto, resta, prazo: pz, dias_enc: ate, oportuno: !aberto && ate <= PRAZO, pqa: PQA.includes(r.agravo) ? 'Sim' : 'Não (zika)',
        dt_obito: dataDBF(r.DT_OBITO), hosp: r.HOSPITALIZ === '1' ? 'Sim' : r.HOSPITALIZ === '2' ? 'Não' : 'Ignorado', grupo: dupDe.get(r) || '',
        urgente: aberto && resta <= AVISO }));
    }
    ob.sort((a, b) => (b.aberto - a.aberto) || (a.aberto ? a.resta - b.resta : (b.dt_not || 0) - (a.dt_not || 0)));

    // ---------- resumo por município de residência e agravo
    const munsRes = Object.values(MUN).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const anos = [...new Set(cobertura.map((c) => +c[1]))].sort();
    const anoAtual = anos[anos.length - 1];
    const resumo = [];
    for (const m of munsRes.concat(['VIII GERES'])) for (const ag of AGS) {
      const daqui = (x) => x.agravo === ag && (m === 'VIII GERES' || x.mun_res === m);
      const d = dup.filter(daqui), e = enc.filter(daqui), o = ob.filter(daqui), oA = o.filter((x) => x.ano === anoAtual);
      resumo.push({ municipio: m, agravo: ag, dup_grupos: new Set(d.map((x) => x.grupo)).size, dup_avaliar: d.filter((x) => !x.mantida).length,
        enc_10: e.filter((x) => !x.vencido).length, enc_venc: e.filter((x) => x.vencido).length,
        obitos: o.length, obitos_abertos: o.filter((x) => x.aberto).length, obitos_urgentes: o.filter((x) => x.urgente).length,
        pqa_den: PQA.includes(ag) ? oA.length : null, pqa_num: PQA.includes(ag) ? oA.filter((x) => x.oportuno).length : null,
        pqa_prazo: PQA.includes(ag) ? oA.filter((x) => x.aberto && x.resta >= 0).length : null });
    }
    // contagens para o painel: fichas em aberto por data de prazo (o painel recalcula "vence em 10 dias" pela data do dia)
    const ag = new Map();
    const soma = (o) => { const k = [o.tipo, o.municipio, o.agravo, o.prazo, o.ano].join('|'); const x = ag.get(k); if (x) { x.n += o.n; x.n2 += o.n2; } else ag.set(k, Object.assign({}, o)); };
    for (const x of dup) if (!x.mantida) soma({ tipo: 'duplicidade', municipio: x.mun_res, agravo: x.agravo, prazo: null, ano: null, n: 1, n2: 0 });
    for (const x of lista) soma({ tipo: 'duplicidade', municipio: MUN[x[0].ID_MN_RESI], agravo: x[0].agravo, prazo: null, ano: null, n: 0, n2: 1 });
    for (const r of escopo) {
      if (r.enc !== null || r.notif === null) continue;
      soma({ tipo: ehObito(r) ? 'obito' : 'encerramento', municipio: MUN[r.ID_MN_RESI], agravo: r.agravo, prazo: iso(prazoDe(r)), ano: +r.NU_ANO, n: 1, n2: 0 });
    }
    for (const x of ob) soma({ tipo: 'pqa', municipio: x.mun_res, agravo: x.agravo, prazo: null, ano: x.ano, n: 1, n2: x.oportuno ? 1 : 0 });
    const linhas = [...ag.values()].sort((a, b) => (a.tipo > b.tipo ? 1 : a.tipo < b.tipo ? -1 : 0) || a.municipio.localeCompare(b.municipio, 'pt-BR') || AGS.indexOf(a.agravo) - AGS.indexOf(b.agravo) || String(a.prazo).localeCompare(String(b.prazo)));
    return { data_ref: iso(H), anos, ano_atual: anoAtual, tem_nome: temNome, duplicidades: dup, encerramento: enc, obitos: ob, resumo, painel: { data_ref: iso(H), anos, linhas } };
  }

  // ---------------------------------------------------------------- texto curto para a conferência
  function resumoTexto(a) {
    const t = a.resumo.filter((r) => r.municipio === 'VIII GERES');
    const s = (c) => t.reduce((x, r) => x + (r[c] || 0), 0);
    return { dup_grupos: s('dup_grupos'), dup_avaliar: s('dup_avaliar'), enc_10: s('enc_10'), enc_venc: s('enc_venc'), obitos_abertos: s('obitos_abertos'), obitos_urgentes: s('obitos_urgentes') };
  }

  // ---------------------------------------------------------------- planilha Excel (xlsx sem bibliotecas externas)
  const ser = (t) => t / DIA + 25569;
  const esc = (s) => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const col = (i) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  // estilos: 0 normal, 1 cabeçalho, 2 data, 3 vermelho, 4 amarelo, 5 verde, 6 título, 7 texto com quebra, 8 cinza, 9 número com 1 casa
  const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="0.0"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF0B3D91"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF0B3D91"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF8D7D8"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFFF0C2"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9F2E3"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFEEF2F8"/></patternFill></fill></fills>
<borders count="2"><border/><border><left style="thin"><color rgb="FFDDE3EE"/></left><right style="thin"><color rgb="FFDDE3EE"/></right><top style="thin"><color rgb="FFDDE3EE"/></top><bottom style="thin"><color rgb="FFDDE3EE"/></bottom></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="10">
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="0" fontId="3" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="0" fontId="3" fillId="4" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="0" fontId="0" fillId="5" borderId="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" applyFont="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>
<xf numFmtId="0" fontId="3" fillId="6" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"/>
</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  function celula(ref, v, s) {
    if (v === null || v === undefined || v === '') return s ? `<c r="${ref}" s="${s}"/>` : '';
    if (typeof v === 'number') return `<c r="${ref}"${s ? ` s="${s}"` : ''}><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"${s ? ` s="${s}"` : ''}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  }
  /* aba: {nome, topo:[texto...], colunas:[{t, w, tipo:'txt'|'num'|'data'|'dec', v:(linha)=>valor, est:(linha)=>estilo}], linhas:[...], larguraTopo} */
  function folha(aba) {
    const L = [], cols = aba.colunas;
    let r = 1;
    for (const t of aba.topo || []) { L.push(`<row r="${r}">${celula('A' + r, t.texto, t.titulo ? 6 : 7)}</row>`); r++; }
    if ((aba.topo || []).length) r++;
    const cab = r;
    L.push(`<row r="${r}" ht="50" customHeight="1">${cols.map((c, i) => celula(col(i) + r, c.t, 1)).join('')}</row>`); r++;
    for (const x of aba.linhas) {
      L.push(`<row r="${r}">${cols.map((c, i) => {
        let v = c.v(x); const est = c.est ? c.est(x) : 0;
        if (c.tipo === 'data') return celula(col(i) + r, v === null || v === undefined ? null : ser(v), est || 2);
        if (c.tipo === 'dec') return celula(col(i) + r, v, est || 9);
        return celula(col(i) + r, v, est || 0);
      }).join('')}</row>`); r++;
    }
    if (!aba.linhas.length) { L.push(`<row r="${r}">${celula('A' + r, aba.vazio || 'Nenhuma ficha nesta situação.', 7)}</row>`); r++; }
    const ult = col(cols.length - 1);
    const merges = (aba.topo || []).map((t, i) => `<mergeCell ref="A${i + 1}:${ult}${i + 1}"/>`);
    const alturaTopo = (aba.topo || []).map((t, i) => t.alto ? i + 1 : 0).filter(Boolean);
    let xml = L.join('');
    for (const n of alturaTopo) xml = xml.replace(`<row r="${n}">`, `<row r="${n}" ht="${(aba.topo[n - 1].alto + 1) * 15}" customHeight="1">`);
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetViews><sheetView workbookViewId="0"${aba.semGrade ? ' showGridLines="0"' : ''}><pane ySplit="${cab}" topLeftCell="A${cab + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.w || 14}" customWidth="1"/>`).join('')}</cols>
<sheetData>${xml}</sheetData>
${aba.linhas.length && !aba.semFiltro ? `<autoFilter ref="A${cab}:${ult}${cab + aba.linhas.length}"/>` : ''}
${merges.length ? `<mergeCells count="${merges.length}">${merges.join('')}</mergeCells>` : ''}
<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
<pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
  }
  // zip (método "store") com CRC32
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(arquivos) {
    const enc = new TextEncoder(), partes = [], central = []; let off = 0;
    const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;
    for (const [nome, txt] of arquivos) {
      const nb = enc.encode(nome), db = typeof txt === 'string' ? enc.encode(txt) : txt, c = crc32(db);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
      h.setUint32(14, c, true); h.setUint32(18, db.length, true); h.setUint32(22, db.length, true); h.setUint16(26, nb.length, true); h.setUint16(28, 0, true);
      partes.push(new Uint8Array(h.buffer), nb, db);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, dt, true); ch.setUint16(14, dd, true);
      ch.setUint32(16, c, true); ch.setUint32(20, db.length, true); ch.setUint32(24, db.length, true); ch.setUint16(28, nb.length, true); ch.setUint32(42, off, true);
      central.push(new Uint8Array(ch.buffer), nb);
      off += 30 + nb.length + db.length;
    }
    const tamC = central.reduce((s, p) => s + p.length, 0);
    const fim = new DataView(new ArrayBuffer(22));
    fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true); fim.setUint32(12, tamC, true); fim.setUint32(16, off, true);
    const todas = partes.concat(central, [new Uint8Array(fim.buffer)]);
    const out = new Uint8Array(todas.reduce((s, p) => s + p.length, 0)); let p = 0; for (const x of todas) { out.set(x, p); p += x.length; }
    return out;
  }
  function xlsx(abas) {
    const arq = [
      ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${abas.map((a, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${abas.map((a, i) => `<sheet name="${esc(a.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${abas.map((a, i) => a.filtro ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${esc(a.nome)}'!${a.filtro}</definedName>` : '').join('')}</definedNames></workbook>`],
      ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas.map((a, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${abas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', ESTILOS],
    ];
    abas.forEach((a, i) => arq.push([`xl/worksheets/sheet${i + 1}.xml`, folha(a)]));
    return zip(arq);
  }

  // só as linhas de um município de residência (grupos de duplicidade entram inteiros se alguma ficha for dele)
  function filtrar(a, mun) {
    const gr = new Set(a.duplicidades.filter((x) => x.mun_res === mun).map((x) => x.grupo));
    return Object.assign({}, a, { municipio: mun, duplicidades: a.duplicidades.filter((x) => gr.has(x.grupo)), encerramento: a.encerramento.filter((x) => x.mun_res === mun),
      obitos: a.obitos.filter((x) => x.mun_res === mun), resumo: a.resumo.filter((x) => x.municipio === mun) });
  }
  const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const nomeArquivo = (a, mun) => `pendencias_arboviroses_${mun ? semAcento(mun) : 'VIII_GERES'}_${a.data_ref}.xlsx`;
  // municípios com alguma pendência
  const municipiosCom = (a) => [...new Set(a.resumo.filter((x) => x.municipio !== 'VIII GERES' && (x.dup_avaliar || x.enc_10 || x.enc_venc || x.obitos)).map((x) => x.municipio))].sort((x, y) => x.localeCompare(y, 'pt-BR'));
  // ZIP com uma planilha por município
  function planilhasPorMunicipio(a) { return zip(municipiosCom(a).map((m) => [nomeArquivo(a, m), planilha(a, m)])); }

  function planilha(a, mun) {
    if (mun) a = filtrar(a, mun);
    const br = (t) => { const s = iso(t); return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4); };
    const nomeCols = a.tem_nome ? [{ t: 'Nome do paciente', w: 30, v: (x) => x.nome }] : [];
    const maeCols = a.tem_nome ? [{ t: 'Nome da mãe', w: 28, v: (x) => x.mae }] : [];
    const ident = [
      { t: 'Agravo', w: 12, v: (x) => x.agravo },
      { t: 'Nº da notificação', w: 13, v: (x) => x.nu },
      { t: 'Município de notificação', w: 22, v: (x) => x.mun_not },
      { t: 'Unidade notificadora', w: 34, v: (x) => x.unidade },
      { t: 'Data da notificação', w: 12, tipo: 'data', v: (x) => x.dt_not },
      { t: 'Início dos sintomas', w: 12, tipo: 'data', v: (x) => x.dt_sin },
    ].concat(nomeCols, [{ t: 'Data de nascimento', w: 12, tipo: 'data', v: (x) => x.nasc }], maeCols, [
      { t: 'Município de residência', w: 22, v: (x) => x.mun_res },
    ]);
    const anosTxt = a.anos.join(' e ');
    const S = a.resumo;
    const sim = (x) => x > 0 ? 3 : 0, ama = (x) => x > 0 ? 4 : 0;
    const resumo = {
      nome: 'Resumo', semFiltro: true, semGrade: true,
      topo: [
        { texto: a.municipio ? `Pendências do Sinan: arboviroses, ${a.municipio} (VIII GERES)` : 'Pendências do Sinan: arboviroses da VIII GERES', titulo: true },
        { texto: `Situação em ${br(Date.parse(a.data_ref))}, fichas notificadas em ${anosTxt} de residentes ${a.municipio ? 'de ' + a.municipio : 'dos 7 municípios'} (dengue e chikungunya: Sinan Online; zika: Sinan Net).`, alto: 2 },
        { texto: 'Possíveis duplicidades: mesma chave fonética do nome, mesma data de nascimento e mesmo agravo, com início dos sintomas até 30 dias de diferença. Em cada grupo, a sugestão "Manter" é a ficha de classificação mais específica (a mesma que o painel conta); as outras são marcadas "Avaliar exclusão". A decisão é do município: se forem a mesma pessoa e o mesmo episódio, fica a ficha mais completa e a outra é excluída no Sinan.', alto: 3 },
        { texto: `Encerramento: prazo de 60 dias da data de notificação. A aba "Encerramento" lista as fichas em aberto que vencem em até ${AVISO} dias ou já venceram (óbitos ficam na aba própria).`, alto: 2 },
        { texto: `Óbitos: fichas com evolução 2 (óbito pelo agravo), 3 (outras causas) ou 4 (em investigação), ou com data do óbito. PQA-VS, indicador 8 (Portaria GM/MS nº 6.878/2025): óbitos suspeitos de dengue e chikungunya encerrados em até 60 dias da notificação, qualquer que seja a classificação final; meta de ${META_PQA}%.`, alto: 3 },
        { texto: a.municipio ? `ATENÇÃO: esta planilha tem dados pessoais de residentes de ${a.municipio}. Envie só à vigilância epidemiológica do município, por canal institucional, e não publique.` : 'ATENÇÃO: esta planilha tem dados pessoais. Envie a cada município só as linhas dele (ou a planilha do município), por canal institucional, e não publique.', alto: 2 },
      ],
      colunas: [
        { t: 'Município de residência', w: 26, v: (x) => x.municipio, est: (x) => x.municipio === 'VIII GERES' ? 8 : 0 },
        { t: 'Agravo', w: 13, v: (x) => x.agravo, est: (x) => x.municipio === 'VIII GERES' ? 8 : 0 },
        { t: 'Grupos de possível duplicidade', w: 14, tipo: 'num', v: (x) => x.dup_grupos },
        { t: 'Fichas a avaliar para exclusão', w: 14, tipo: 'num', v: (x) => x.dup_avaliar, est: (x) => ama(x.dup_avaliar) },
        { t: `Encerramento vence em até ${AVISO} dias`, w: 15, tipo: 'num', v: (x) => x.enc_10, est: (x) => ama(x.enc_10) },
        { t: 'Encerramento vencido (em aberto)', w: 15, tipo: 'num', v: (x) => x.enc_venc, est: (x) => sim(x.enc_venc) },
        { t: `Óbitos (${anosTxt})`, w: 11, tipo: 'num', v: (x) => x.obitos },
        { t: 'Óbitos em aberto', w: 11, tipo: 'num', v: (x) => x.obitos_abertos, est: (x) => ama(x.obitos_abertos) },
        { t: `Óbitos com prazo vencido ou em até ${AVISO} dias`, w: 16, tipo: 'num', v: (x) => x.obitos_urgentes, est: (x) => sim(x.obitos_urgentes) },
        { t: `PQA-VS ${a.ano_atual}: óbitos notificados`, w: 14, tipo: 'num', v: (x) => x.pqa_den },
        { t: `PQA-VS ${a.ano_atual}: encerrados em até 60 dias`, w: 15, tipo: 'num', v: (x) => x.pqa_num },
        { t: `PQA-VS ${a.ano_atual}: em aberto ainda no prazo`, w: 14, tipo: 'num', v: (x) => x.pqa_prazo, est: (x) => ama(x.pqa_prazo) },
        { t: `PQA-VS ${a.ano_atual}: % encerrados em 60 dias (meta ${META_PQA}%)`, w: 15, tipo: 'dec', v: (x) => x.pqa_den ? Math.round(x.pqa_num / x.pqa_den * 1000) / 10 : null, est: (x) => x.pqa_den ? (x.pqa_num / x.pqa_den * 100 >= META_PQA ? 5 : 3) : 0 },
        { t: `PQA-VS ${a.ano_atual}: % máximo possível se os abertos forem encerrados no prazo`, w: 17, tipo: 'dec', v: (x) => x.pqa_den ? Math.round((x.pqa_num + x.pqa_prazo) / x.pqa_den * 1000) / 10 : null, est: (x) => x.pqa_den ? ((x.pqa_num + x.pqa_prazo) / x.pqa_den * 100 >= META_PQA ? 5 : 3) : 0 },
      ],
      linhas: a.municipio ? S : S.filter((x) => x.municipio === 'VIII GERES' || x.dup_grupos || x.enc_10 || x.enc_venc || x.obitos),
    };
    const dup = {
      nome: 'Duplicidades', vazio: 'Nenhuma possível duplicidade encontrada.',
      colunas: [
        { t: 'Grupo', w: 10, v: (x) => x.grupo, est: (x) => x.mantida ? 5 : 0 },
        { t: 'Ação sugerida', w: 24, v: (x) => x.acao, est: (x) => x.mantida ? 5 : 4 },
      ].concat(ident, [
        { t: 'Sexo', w: 10, v: (x) => x.sexo },
        { t: 'Classificação final', w: 22, v: (x) => x.classe },
        { t: 'Critério', w: 18, v: (x) => x.criterio },
        { t: 'Evolução', w: 18, v: (x) => x.evolucao },
        { t: 'Data de encerramento', w: 12, tipo: 'data', v: (x) => x.dt_enc },
        { t: 'Dias entre os sintomas (em relação à ficha mantida)', w: 14, tipo: 'num', v: (x) => x.dif_sin },
        { t: 'Campo NDUPLIC_N', w: 10, v: (x) => x.nduplic },
      ]),
      linhas: a.duplicidades,
    };
    const enc = {
      nome: 'Encerramento', vazio: `Nenhuma ficha em aberto vencendo em até ${AVISO} dias ou vencida.`,
      colunas: [
        { t: 'Situação do prazo', w: 20, v: (x) => x.situacao, est: (x) => x.vencido ? 3 : 4 },
        { t: 'Prazo para encerrar (60 dias)', w: 13, tipo: 'data', v: (x) => x.prazo },
        { t: 'Dias desde a notificação', w: 11, tipo: 'num', v: (x) => x.desde },
      ].concat(ident, [
        { t: 'Classificação atual', w: 20, v: (x) => x.classe },
        { t: 'Critério', w: 18, v: (x) => x.criterio },
        { t: 'Possível duplicidade (grupo)', w: 12, v: (x) => x.grupo },
      ]),
      linhas: a.encerramento,
    };
    const ob = {
      nome: 'Óbitos', vazio: `Nenhum óbito nas fichas de ${anosTxt}.`,
      colunas: [
        { t: 'Situação', w: 28, v: (x) => x.situacao, est: (x) => x.aberto ? (x.resta < 0 ? 3 : 4) : (x.oportuno ? 5 : 0) },
        { t: 'Entra no PQA-VS', w: 10, v: (x) => x.pqa },
        { t: 'Prazo para encerrar (60 dias)', w: 13, tipo: 'data', v: (x) => x.prazo },
        { t: 'Data do óbito', w: 12, tipo: 'data', v: (x) => x.dt_obito },
      ].concat(ident, [
        { t: 'Sexo', w: 10, v: (x) => x.sexo },
        { t: 'Evolução', w: 20, v: (x) => x.evolucao },
        { t: 'Classificação final', w: 22, v: (x) => x.classe },
        { t: 'Critério', w: 18, v: (x) => x.criterio },
        { t: 'Hospitalizado', w: 11, v: (x) => x.hosp },
        { t: 'Data de encerramento', w: 12, tipo: 'data', v: (x) => x.dt_enc },
        { t: 'Dias da notificação ao encerramento', w: 13, tipo: 'num', v: (x) => x.dias_enc },
        { t: 'Possível duplicidade (grupo)', w: 12, v: (x) => x.grupo },
      ]),
      linhas: a.obitos,
    };
    const abas = [resumo, ob, enc, dup];
    for (const x of abas) if (!x.semFiltro && x.linhas.length) x.filtro = `$A$1:$${col(x.colunas.length - 1)}$${x.linhas.length + 1}`;
    return xlsx(abas);
  }

  const api = { analisar, planilha, planilhasPorMunicipio, municipiosCom, nomeArquivo, resumoTexto, PRAZO, AVISO, META_PQA };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.ArboPend = api;
})(typeof window !== 'undefined' ? window : globalThis);
