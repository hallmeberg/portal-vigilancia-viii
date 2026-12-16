#!/usr/bin/env node
/* Atualizador do Painel de Arboviroses – VIII GERES
   Uso:  node atualizar.js [--populacao pop.json] [--simular] ARQUIVO.dbf [ARQUIVO.dbf ...]
   Lê os dados agregados do index.html publicado, recalcula os anos (agravo × ano de notificação)
   cobertos pelos arquivos enviados (anos fechados são ignorados) e grava index.html e versao.json.
   pop.json (só quando falta população de um ano): {"Afrânio": {"2027": 19000}, ...}
   --pendencias PASTA: onde gravar a planilha de pendências (dados pessoais; padrão: a pasta do primeiro DBF, nunca o repositório) */
'use strict';
const fs = require('fs'), path = require('path');
const P = require('./processador.js');
const Q = require('./pendencias.js');
const PASTA = path.join(__dirname, '..');
const args = process.argv.slice(2);
let popArq = null, simular = false, pastaPend = null; const arquivos = [];
for (let i = 0; i < args.length; i++) { if (args[i] === '--populacao') popArq = args[++i]; else if (args[i] === '--pendencias') pastaPend = args[++i]; else if (args[i] === '--simular') simular = true; else arquivos.push(args[i]); }
if (!arquivos.length) { console.error('Informe os arquivos DBF.'); process.exit(1); }

const html = fs.readFileSync(path.join(PASTA, 'index.html'), 'utf8');
const m = html.match(/<script type="application\/json" id="dados">([\s\S]*?)<\/script>/);
if (!m) { console.error('index.html sem o bloco de dados.'); process.exit(1); }
const D = JSON.parse(m[1]);
const expandir = (t) => t.r.map((row) => { const o = {}; t.c.forEach((c, i) => { o[c] = row[i]; }); return o; });
const compactar = (lista) => { const c = []; lista.forEach((o) => Object.keys(o).forEach((k) => { if (!c.includes(k)) c.push(k); })); return { c, r: lista.map((o) => c.map((k) => (o[k] === undefined ? null : o[k]))) }; };
const B = {}; for (const n in D.base) B[n] = expandir(D.base[n]);

const POP = JSON.parse(JSON.stringify(D.populacao));
if (popArq) { const extra = JSON.parse(fs.readFileSync(popArq, 'utf8')); for (const mun in extra) { POP[mun] = POP[mun] || {}; Object.assign(POP[mun], extra[mun]); } }

const lidos = arquivos.map((f) => { const b = fs.readFileSync(f); return { nome: path.basename(f), buffer: b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; });
const avisos = [];
const r = P.atualizar(lidos, structuredClone(B), POP, (x) => avisos.push(x), D.fechado_ate);
console.log('Arquivos:'); r.arquivos.forEach((a) => console.log(`  ${a.nome}: ${a.fichas} fichas de ${a.agravos.join(', ')} (${a.anos.join(', ')})`));
if (r.ignorados && r.ignorados.length) console.log(`Ignorados (anos fechados até ${r.fechado_ate}): ${r.ignorados.join(', ')}`);
avisos.forEach((a) => console.log('Aviso: ' + a));
if (r.nadaParaAtualizar) { console.error('Só há anos fechados nos arquivos: nada a atualizar.'); process.exit(2); }
if (r.faltaPopulacao) { console.error('Falta a população de ' + r.faltaPopulacao.join(', ') + '. Use --populacao pop.json.'); process.exit(3); }

const antes = new Map(B.resumo.filter((x) => x.municipio === P.REG && x.ano === r.ano_atual).map((x) => [x.agravo, x]));
console.log(`Anos abertos: ${r.fechado_ate + 1} a ${r.ano_atual} (fechados até ${r.fechado_ate}).`);
console.log(`Anos recalculados: ${r.cobertura.map((c) => c.join(' ')).join(', ')}. Notificações até ${r.data_ultima} (SE ${r.se_atual} de ${r.ano_atual}).`);
console.log('VIII GERES – agravo: notificados | prováveis | confirmados (antes → depois) | incidência');
r.conferencia.forEach((c) => { const a = antes.get(c.agravo) || {}; console.log(`  ${c.agravo}: ${a.notificados ?? '—'} → ${c.notificados} | ${a.provaveis ?? '—'} → ${c.provaveis} | ${a.confirmados ?? '—'} → ${c.confirmados} | ${c.incidencia}`); });
// pendências para os municípios
let pend = null;
try {
  const cnes = JSON.parse(fs.readFileSync(path.join(PASTA, 'notificacao', 'gerador', 'cnes_viii.json'), 'utf8'));
  pend = Q.analisar(r.fichas, r.cobertura, P.MUN, cnes, new Date());
  const t = Q.resumoTexto(pend);
  console.log(`Pendências (${pend.anos.join(' e ')}): ${t.dup_avaliar} fichas em ${t.dup_grupos} grupos de possível duplicidade; encerramento: ${t.enc_10} vencendo em até 10 dias e ${t.enc_venc} vencidas; óbitos: ${t.obitos_abertos} em aberto, ${t.obitos_urgentes} vencidos ou em até 10 dias.`);
  pend.resumo.filter((x) => x.municipio === P.REG && x.pqa_den).forEach((x) => console.log(`  PQA-VS ${pend.ano_atual} ${x.agravo}: ${x.pqa_num} de ${x.pqa_den} óbitos encerrados em até 60 dias (${x.pqa_prazo} ainda no prazo).`));
  const pasta = path.resolve(pastaPend || path.dirname(path.resolve(arquivos[0])));
  if (pasta.startsWith(path.resolve(PASTA, '..'))) throw new Error('a planilha tem dados pessoais e não pode ser gravada dentro do repositório; use --pendencias com outra pasta');
  const arq = path.join(pasta, Q.nomeArquivo(pend));
  fs.writeFileSync(arq, Q.planilha(pend));
  const sub = path.join(pasta, `pendencias_por_municipio_${pend.data_ref}`); fs.mkdirSync(sub, { recursive: true });
  const muns = Q.municipiosCom(pend); for (const m of muns) fs.writeFileSync(path.join(sub, Q.nomeArquivo(pend, m)), Q.planilha(pend, m));
  console.log('Planilhas de pendências (dados pessoais, não publicar): ' + arq + ' e ' + muns.length + ' por município em ' + sub);
} catch (e) { console.log('Aviso: pendências não calculadas: ' + e.message); }
if (simular) { console.log('(simulação: painel não gravado)'); process.exit(0); }

const pop = {}; Object.keys(POP).filter((x) => x !== P.REG).forEach((x) => { pop[x] = POP[x]; });
const base = {}; for (const n in r.base) base[n] = compactar(r.base[n]);
const quando = new Date().toISOString();
const dados = { versao: 1, fechado_ate: r.fechado_ate, populacao: pop, mapa: D.mapa, atualizado_em: quando, base, pendencias: pend ? pend.painel : (D.pendencias || null) };
const modelo = fs.readFileSync(path.join(__dirname, 'modelo.html'), 'utf8');
const json = JSON.stringify(dados).replace(/</g, '\\u003c');
fs.writeFileSync(path.join(PASTA, 'index.html'), modelo.replace('@@DADOS@@', () => json));
fs.writeFileSync(path.join(PASTA, 'versao.json'), JSON.stringify({ atualizado_em: quando, data_ultima_notificacao: r.data_ultima, anos_recalculados: r.cobertura.map((c) => c.join(' ')) }, null, 2) + '\n');
console.log('Gravados index.html e versao.json.');
