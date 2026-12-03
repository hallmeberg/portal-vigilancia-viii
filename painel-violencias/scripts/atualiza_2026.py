"""Atualiza o Painel VIVA (painel-violencias/index.html) substituindo SOMENTE o ano corrente.

Uso:
    python3 -I atualiza_2026.py VIOLENET.DBF painel-violencias/index.html [ANO]

- Lê o VIOLENET.DBF exportado do Sinan Net apenas com o ano corrente.
- Recalcula as linhas desse ano (perfil, indicadores, território) e refaz "Todos os anos"
  somando os anos anteriores que já estão no painel com o ano novo.
- O alerta de reincidência NÃO é recalculado: ele depende do histórico nominal de todos os
  anos (nome + data de nascimento), que não vem na base de um ano só.
"""
import sys, json, re, collections, datetime as dt
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import pandas as pd
from pipeline import load, classify, MUN
from dims import aggregate
from indic import indicadores

DBF, HTML = sys.argv[1], sys.argv[2]
ANO = sys.argv[3] if len(sys.argv) > 3 else '2026'
TODOS = 'Todos'

html = open(HTML, encoding='utf-8').read()
m = re.search(r'<script>window\.__DATA=(\{.*?\});\n', html)
D = json.loads(m.group(1))
lk = D['perfil']['lk']

# ---------------- base nova ----------------
raw = load(DBF)
raw = raw[raw.DT_NOTIFIC.dt.year == int(ANO)]
d = classify(raw)
data_base = raw.DT_NOTIFIC.max()
res = d[d.res.notna()]
casos = res[~res.dup & ~res.naocaso]
NEW = {k: v for k, v in aggregate(casos).items() if k[3] != 'ano'}

# estimativa da contribuição do ano no painel anterior (mesmas regras, corte na data antiga)
old_corte = None
mm = re.search(r'Base do Sinan Net da VIII GERES até <b>(\d\d/\d\d/\d{4})</b>', html)
if mm: old_corte = dt.datetime.strptime(mm.group(1), '%d/%m/%Y')

# ---------------- perfil ----------------
ordem = {}
C = collections.defaultdict(int)  # (mun,ano,grupo,dim,cat) -> n, só anos (sem Todos)
for mi, ai, gi, di, ci, o, n in D['perfil']['rows']:
    k = (lk['mun'][mi], lk['ano'][ai], lk['grupo'][gi], lk['dim'][di], lk['cat'][ci])
    ordem[(k[3], k[4])] = o
    if k[1] not in (TODOS, ANO):
        C[k] = n
OLD_ANO = {(lk['mun'][r[0]], lk['ano'][r[1]], lk['grupo'][r[2]], lk['dim'][r[3]], lk['cat'][r[4]]): r[6]
           for r in D['perfil']['rows'] if lk['ano'][r[1]] == ANO}
for k, v in NEW.items():
    C[k] = v
anos = sorted({k[1] for k in C})
# Todos = soma dos anos; dimensão "ano" = total de cada ano
T = collections.defaultdict(int)
for (mu, a, g, dim, cat), v in C.items():
    T[(mu, TODOS, g, dim, cat)] += v
    if dim == 'total':
        T[(mu, TODOS, g, 'ano', a)] += v
C.update(T)

# conferência: Todos antigo − ano antigo + ano novo
chk_old = {(lk['mun'][r[0]], lk['grupo'][r[2]], lk['dim'][r[3]], lk['cat'][r[4]]): r[6]
           for r in D['perfil']['rows'] if lk['ano'][r[1]] == TODOS}
for (mu, g, dim, cat), v in chk_old.items():
    if dim == 'ano':
        continue
    exp = v - OLD_ANO.get((mu, ANO, g, dim, cat), 0) + NEW.get((mu, ANO, g, dim, cat), 0)
    assert C.get((mu, TODOS, g, dim, cat), 0) == exp, (mu, g, dim, cat)

muns = lk['mun']; grupos = lk['grupo']; dimsl = sorted(set(lk['dim']) | {'total', 'total_sexual', 'total10', 'total_fem', 'ano'} | {k[3] for k in C})
cats = sorted({k[4] for k in C})
anos_lk = anos + [TODOS]
IGN = 'Ignorado/em branco'
nxt = collections.defaultdict(lambda: 0)
for (dim, cat), o in ordem.items():
    if o != 99: nxt[dim] = max(nxt[dim], o + 1)
def ord_of(dim, cat):
    if (dim, cat) not in ordem:
        if dim == 'ano': ordem[(dim, cat)] = int(cat) - 2015
        elif cat == IGN and dim == 'dia_semana': ordem[(dim, cat)] = 99
        else: ordem[(dim, cat)] = nxt[dim]; nxt[dim] += 1
    return ordem[(dim, cat)]
mord = {m: i for i, m in enumerate(['VIII GERES'] + [x for x in muns if x != 'VIII GERES'])}
aord = {a: i for i, a in enumerate([TODOS] + anos)}
gord = {g: i for i, g in enumerate(['todos', 'autoprovocada', 'interpessoal', 'quedas'])}
dord = {}
for r in D['perfil']['rows']:
    dord.setdefault(lk['dim'][r[3]], len(dord))
# linhas de denominador sempre presentes (mesmo com zero), como no painel original
SEMPRE = set()
for mu in muns:
    for a in anos_lk:
        for g in grupos:
            SEMPRE.add((mu, a, g, 'total', 'Total'))
            if g != 'quedas':
                SEMPRE |= {(mu, a, g, 'total_sexual', 'Violência sexual'), (mu, a, g, 'total10', 'Total ≥10 anos'),
                           (mu, a, g, 'total_fem', 'Mulheres 10–49 anos')}
            if a == TODOS:
                SEMPRE |= {(mu, a, g, 'ano', y) for y in anos}
for k in SEMPRE:
    C.setdefault(k, 0)
rows = []
for (mu, a, g, dim, cat), v in C.items():
    if v <= 0 and (mu, a, g, dim, cat) not in SEMPRE: continue
    rows.append([muns.index(mu), anos_lk.index(a), grupos.index(g), dimsl.index(dim), cats.index(cat), ord_of(dim, cat), int(v)])
rows.sort(key=lambda r: (mord[muns[r[0]]], aord[anos_lk[r[1]]], gord[grupos[r[2]]], dord.get(dimsl[r[3]], 99), r[5]))
D['perfil'] = {'lk': {'mun': muns, 'ano': anos_lk, 'grupo': grupos, 'dim': dimsl, 'cat': cats}, 'rows': rows}

# ---------------- indicadores ----------------
get = lambda *k: C.get(k, 0)
oldind = {(r['mun'], r['ano']): r for r in D['indicadores']}
novo = []
for r in indicadores(get, [r['mun'] for r in D['indicadores'] if r['ano'] == TODOS], [TODOS] + anos):
    o = oldind.get((r['mun'], r['ano']), {})
    if r['ano'] not in (TODOS, ANO):
        assert all(o[k] == v for k, v in r.items()), (r['mun'], r['ano'])
    r['var_casos'] = o.get('var_casos', '') if r['ano'] != ANO else ''
    r['var_autoprovocadas'] = o.get('var_autoprovocadas', '') if r['ano'] != ANO else ''
    novo.append(r)
D['indicadores'] = novo

# ---------------- território ----------------
c = d[~d.dup & ~d.naocaso & ~d.queda].copy()
c['oc'] = c.ID_MN_OCOR.map(MUN); c['nt'] = c.ID_MUNICIP.map(MUN)
def terr(mu):
    if mu == 'VIII GERES':
        R = c.res.notna(); O = c.oc.notna(); N = c.nt.notna(); Rf = R & c.oc.isna(); NnR = N & c.res.isna()
    else:
        R = c.res == mu; O = c.oc == mu; N = c.nt == mu; Rf = R & (c.oc != mu); NnR = N & (c.res != mu)
    return dict(residencia=R, ocorrencia=O, notificacao=N, res_ocorreu_fora=Rf, notif_nao_residentes=NnR)
TK = ['residencia', 'ocorrencia', 'notificacao', 'res_ocorreu_fora', 'notif_nao_residentes']
oldt = {(r['mun'], r['ano']): r for r in D['territorio']}
for r in D['territorio']:
    if r['ano'] == ANO:
        t = terr(r['mun'])
        for k in TK: r[k] = str(int(t[k].sum()))
for r in D['territorio']:
    if r['ano'] == TODOS:
        for k in TK:
            r[k] = str(sum(int(oldt[(r['mun'], a)][k]) for a in anos))
assert D['territorio'][0]['residencia'] == str(get('VIII GERES', TODOS, 'todos', 'total', 'Total'))

# ---------------- método (etapas) ----------------
def etapas(dd):
    rr = dd[dd.res.notna()]
    cs = rr[~rr.dup & ~rr.naocaso & ~rr.queda]
    return dict(banco=len(dd), resid=len(rr), dup=int(rr.dup.sum()), nc=int((~rr.dup & rr.naocaso).sum()),
                qd=int((~rr.dup & ~rr.naocaso & rr.queda).sum()), casos=len(cs), recl=int(cs.reclass_sex.sum()))
novo_e = etapas(d)
ant_e = etapas(classify(raw[raw.DT_NOTIFIC <= old_corte])) if old_corte else dict.fromkeys(novo_e, 0)
M = [int(x['n']) for x in D['metodo']]
banco = M[0] - ant_e['banco'] + novo_e['banco']
dup = M[2] - ant_e['dup'] + novo_e['dup']
nc = M[3] - ant_e['nc'] + novo_e['nc']
qd = get('VIII GERES', TODOS, 'quedas', 'total', 'Total')
cs = get('VIII GERES', TODOS, 'todos', 'total', 'Total')
recl = M[6] - ant_e['recl'] + novo_e['recl']
resid = dup + nc + qd + cs
fim = data_base.strftime('%d/%m/%Y')
D['metodo'] = [
    {'etapa': f'Notificações no banco (2015 a {fim})', 'n': str(banco)},
    {'etapa': 'Notificações de residentes da VIII GERES', 'n': str(resid)},
    {'etapa': 'Duplicidades prováveis excluídas', 'n': str(dup)},
    {'etapa': 'Não-casos excluídos (violência comunitária contra homens de 20 a 59 anos)', 'n': str(nc)},
    {'etapa': 'Quedas e outros acidentes registrados como negligência (analisados à parte)', 'n': str(qd)},
    {'etapa': 'Casos de violência analisados', 'n': str(cs)},
    {'etapa': 'Reclassificados como violência sexual (estupro de vulnerável)', 'n': str(recl)},
]

# ---------------- grava ----------------
js = json.dumps(D, ensure_ascii=False, separators=(',', ':'))
html = html[:m.start()] + '<script>window.__DATA=' + js + ';\n' + html[m.end():]
open(HTML, 'w', encoding='utf-8').write(html)
resumo = dict(data_base=fim, fichas_ano=len(raw), etapas_ano=novo_e, etapas_ano_antigo_estimado=ant_e,
              metodo={x['etapa']: x['n'] for x in D['metodo']},
              geres_ano=get('VIII GERES', ANO, 'todos', 'total', 'Total'),
              geres_ano_antigo=OLD_ANO.get(('VIII GERES', ANO, 'todos', 'total', 'Total')),
              quedas_ano=get('VIII GERES', ANO, 'quedas', 'total', 'Total'))
print(json.dumps(resumo, ensure_ascii=False, indent=1, default=str))
