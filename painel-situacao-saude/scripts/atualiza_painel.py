"""Atualiza o ano corrente do Painel de Situação de Saúde a partir de DO/DN .DBF.
Uso: python3 -I atualiza_painel.py ANO DO.DBF DN.DBF index.html saida.html relatorio.json"""
import sys, os, json, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from load import load
import agrega_do, agrega_dn, agrega_c37, agrega_mensal
from regras import MUN
import pandas as pd

ano, f_do, f_dn, f_html, f_out, f_rel = sys.argv[1:7]
ano = str(ano)
html = open(f_html, encoding='utf-8').read().split('\n')
idx = next(i for i,l in enumerate(html) if l.startswith('window.__DASH_RAW__ = '))
raw = json.loads(html[idx][len('window.__DASH_RAW__ = '):].rstrip().rstrip(';'))
antes = {k: [dict(r) for r in v] for k,v in raw.items() if isinstance(v, list)}

do = load(f_do); dn = load(f_dn)
d = agrega_do.classifica(do); d = d.drop_duplicates(['NUMERODO','mun'])
d = d[pd.to_datetime(d.DTOBITO, format='%d%m%Y', errors='coerce').dt.year == int(ano)]
cdo = agrega_do.conta(d)
n = agrega_dn.prep(dn); n = n[pd.to_datetime(n.DTNASC, format='%d%m%Y', errors='coerce').dt.year == int(ano)]
cdn = agrega_dn.contagens(n)
c37 = agrega_c37.base(do); c37 = c37[pd.to_datetime(c37.DTOBITO, format='%d%m%Y', errors='coerce').dt.year == int(ano)]

cols = list(raw['obitos_nascimentos'][0].keys())
novas = []
for m in MUN.values():
    r = {'municipio': m, 'ano': ano}
    for c in cols[2:]:
        r[c] = str(int(cdo.loc[m, c] if c in cdo.columns else cdn.loc[m, c]))
    novas.append(r)
def troca(chave, rows):
    raw[chave] = [r for r in raw[chave] if r.get('ano') != ano] + rows
troca('obitos_nascimentos', novas)
troca('perfil_nascidos_vivos', agrega_dn.perfil_rows(n, ano))
troca('tipos_anomalia', agrega_dn.anomalia_rows(n, ano, 'cod'))
troca('campo37_resumo', agrega_c37.resumo_rows(c37, ano))
troca('campo37_lista', agrega_c37.lista_rows(c37, ano))
# aba de indicadores mensais e perfil detalhado (inclui linha VIII GERES)
xm = do.copy(); xm['mun'] = xm.CODMUNRES.map(MUN); xm = xm[xm.mun.notna()].drop_duplicates(['NUMERODO'])
xm = xm[pd.to_datetime(xm.DTOBITO, format='%d%m%Y', errors='coerce').dt.year == int(ano)]
xm = xm.join(agrega_do.classifica(xm)[['anos','m1','mat']])
terr = {m:i for i,m in enumerate(agrega_mensal.TERR)}
for k, rows in agrega_mensal.tabelas(xm, n, ano).items():
    if k in raw:
        troca(k, rows)
        raw[k].sort(key=lambda r: (terr[r['municipio']], int(r['ano']), int(r.get('mes') or 0)))
# ordena como o original: município, ano
ordm = {m:i for i,m in enumerate(MUN.values())}
for k in ['obitos_nascimentos','perfil_nascidos_vivos','tipos_anomalia','campo37_resumo']:
    raw[k].sort(key=lambda r: (ordm[r['municipio']], int(r['ano'])))
raw['campo37_lista'].sort(key=lambda r: int(r['ano']))
# rótulos do Campo 37 pelo dicionário do SIM (o código é o 1º caractere do rótulo)
for r in raw['campo37_lista']:
    cod = r['campo37'][0] if r['campo37'][:1].isdigit() else ''
    r['campo37'] = agrega_c37.ROT.get(cod, r['campo37'])

def dmax(s):
    v = pd.to_datetime(s, format='%d%m%Y', errors='coerce'); v = v[v.dt.year == int(ano)]
    return v.max().strftime('%Y-%m-%d')
def dexp(f):
    b = open(f,'rb').read(4); return f'{1900+b[1]:04d}-{b[2]:02d}-{b[3]:02d}'
ano_max = max(int(r['ano']) for r in raw['obitos_nascimentos'])
if int(ano) == ano_max:
  raw['atualizacao'] = [
      {'base':'SIM (óbitos)','arquivo':os.path.basename(f_do).split('-')[-1],'data_exportacao':dexp(f_do),'ultimo_registro':dmax(do.DTOBITO)},
      {'base':'SINASC (nascidos vivos)','arquivo':os.path.basename(f_dn).split('-')[-1],'data_exportacao':dexp(f_dn),'ultimo_registro':dmax(dn.DTNASC)}]

html[idx] = 'window.__DASH_RAW__ = ' + json.dumps(raw, ensure_ascii=False, separators=(',',':')) + ';'
open(f_out, 'w', encoding='utf-8').write('\n'.join(html))

# relatório de comparação (só agregados)
rel = {'atualizacao': raw['atualizacao'], 'comparacao': []}
velho = {r['municipio']: r for r in antes['obitos_nascimentos'] if r['ano'] == ano}
for r in novas:
    rel['comparacao'].append({'municipio': r['municipio'], **{c: [int(velho[r['municipio']][c]), int(r[c])] for c in cols[2:]}})
rel['outros_anos_inalterados'] = all(
    [x for x in antes[k] if x.get('ano') != ano] == [x for x in raw[k] if x.get('ano') != ano]
    for k in ['obitos_nascimentos','perfil_nascidos_vivos','tipos_anomalia','campo37_resumo','populacao','nv_residencia_mes','obitos_tipo_mes','raca_cor','obitos_faixa_etaria','obitos_sexo','obitos_causa_mal_definida'])
rel['campo37_2026'] = {s: sum(int(x['obitos']) for x in raw['campo37_resumo'] if x['ano']==ano and x['situacao']==s) for s in agrega_c37.SITS}
rel['campo37_lista_2026'] = sum(1 for x in raw['campo37_lista'] if x['ano']==ano)
json.dump(rel, open(f_rel,'w'), ensure_ascii=False, indent=1)
