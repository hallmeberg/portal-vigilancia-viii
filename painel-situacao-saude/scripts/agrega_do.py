import sys; sys.path.insert(0, sys.argv[0].rsplit('/',1)[0])
from regras import *
from load import load
import pandas as pd

def classifica(do):
    do=do.copy()
    do['mun']=do.CODMUNRES.map(MUN)
    do=do[do.mun.notna() & (do.TIPOBITO=='2')].copy()
    do['anos']=do.IDADE.map(idade_anos)
    cb=do.CAUSABAS.fillna('')
    a=do.anos
    do['evit']=[ (x is not None and x<5 and em(c,EVIT_0_4)) or (x is not None and 5<=x<75 and em(c,EVIT_5_74,EVIT_5_74_EXCL)) for c,x in zip(cb,a)]
    do['dcnt']=[ x is not None and 30<=x<70 and em(c,DCNT) for c,x in zip(cb,a)]
    do['m5']=[x is not None and x<5 for x in a]
    do['m1']=[x is not None and x<1 for x in a]
    grav=(do.OBITOGRAV=='1')|(do.OBITOPUERP=='1')|do.TPMORTEOCO.isin(['1','2','3','4'])
    do['mat']=[ em(c,MATERNA_O,MATERNA_O_EXCL) or (em(c,MATERNA_OUTRAS) and g) for c,g in zip(cb,grav)]
    do['mat']=do.mat & (do.SEXO=='F')
    do['att']=[em(c,ATT) for c in cb]
    do['escl']=[em(c,ESCLARECER) for c in cb]
    return do

def conta(do):
    g=do.groupby('mun')
    r=pd.DataFrame({'obitos_evitaveis':g.evit.sum(),'obitos_dcnt_30_69':g.dcnt.sum(),'obitos_menores_5':g.m5.sum(),
        'obitos_menores_1':g.m1.sum(),'obitos_maternos':g.mat.sum(),'obitos_att':g.att.sum(),'obitos_a_esclarecer':g.escl.sum()})
    return r.reindex(list(MUN.values())).fillna(0).astype(int)
