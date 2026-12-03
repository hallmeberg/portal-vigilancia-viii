import sys; sys.path.insert(0, sys.argv[0].rsplit('/',1)[0])
from regras import MUN, em, idade_anos
import pandas as pd, csv, os
_ref=os.path.join(os.path.dirname(os.path.abspath(__file__)),'ref','municipios.csv')
NOMES={r['codigo_ibge'][:6]:r['nome'] for r in csv.DictReader(open(_ref,encoding='utf-8'))}
ROT={'':'Em branco','1':'1 – Na gravidez','2':'2 – No parto','3':'3 – No abortamento','4':'4 – Até 42 dias após o parto',
     '5':'5 – De 43 dias a 1 ano após a gestação','8':'8 – Não ocorreu nesses períodos','9':'9 – Ignorado'}
SITS=['descartado','investigar_sem_periodo','ok_obstetrica','investigar_causa_nao_obstetrica']

def situacao(tp, cb):
    tp=(tp or '').strip()
    if tp=='8': return 'descartado'
    if tp in ('','9'): return 'investigar_sem_periodo'
    if tp in ('1','2','3','4','5'):
        return 'ok_obstetrica' if em(cb,'O00-O99') else 'investigar_causa_nao_obstetrica'
    return 'investigar_sem_periodo'

def base(do):
    d=do.copy(); d['mun']=d.CODMUNRES.map(MUN)
    d=d[d.mun.notna()&(d.TIPOBITO=='2')&(d.SEXO.isin(['F','2']))].copy()
    a=d.IDADE.map(idade_anos); d=d[a.map(lambda x: x is not None and 10<=x<50)].copy()
    d['sit']=[situacao(t,c) for t,c in zip(d.TPMORTEOCO.fillna(''),d.CAUSABAS.fillna(''))]
    return d.drop_duplicates(['NUMERODO','mun'])

def resumo_rows(d, ano):
    rows=[]
    for m in MUN.values():
        vc=d[d.mun==m].sit.value_counts()
        for s in SITS: rows.append({'municipio':m,'ano':str(ano),'situacao':s,'obitos':str(int(vc.get(s,0)))})
    return rows

def lista_rows(d, ano):
    x=d[d.sit.str.startswith('investigar')].copy()
    x['ordm']=x.mun.map({m:i for i,m in enumerate(MUN.values())})
    x=x.sort_values(['ordm','NUMERODO'])
    return [{'ano':str(ano),'numero_do':r.NUMERODO,'municipio_residencia':r.mun,
             'municipio_ocorrencia':NOMES.get((r.CODMUNOCOR or '').strip(), (r.CODMUNOCOR or 'Ignorado')),
             'campo37':ROT.get((r.TPMORTEOCO or '').strip(), (r.TPMORTEOCO or '')),'causa_basica':r.CAUSABAS,
             'ja_tem_investigacao_sim':'Sim' if (r.DTINVESTIG or '').strip() else 'Não','situacao':r.sit} for r in x.itertuples()]
