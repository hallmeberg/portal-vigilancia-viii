import sys; sys.path.insert(0, sys.argv[0].rsplit('/',1)[0])
from regras import MUN, em
import pandas as pd, re

GRUPOS=[(1,'Defeitos do tubo neural','Q00.0-Q00.2; Q01; Q05'),(2,'Microcefalia','Q02'),(3,'Cardiopatias congênitas','Q20-Q24'),
 (4,'Fendas orais','Q35-Q37'),(5,'Defeitos de órgãos genitais','Q54; Q56'),(6,'Defeitos de membros','Q66; Q69; Q71-Q73; Q74.3'),
 (7,'Defeitos da parede abdominal','Q79.2; Q79.3'),(8,'Síndrome de Down','Q90')]

def codigos(s):
    s=(s or '').upper().replace('.','')
    return re.findall(r'[A-Z]\d{2}[0-9X]?', s)

def prep(dn):
    dn=dn.copy(); dn['mun']=dn.CODMUNRES.map(MUN); dn=dn[dn.mun.notna()].copy()
    dn=dn.drop_duplicates(['NUMERODN','mun'])
    return dn

def cat_perfil(dn):
    def idm(x):
        try: v=int(x)
        except: return 'Ignorado'
        if 10<=v<=14: return '10 a 14 anos'
        if 15<=v<=19: return '15 a 19 anos'
        if 20<=v<=34: return '20 a 34 anos'
        if 35<=v<=39: return '35 a 39 anos'
        if 40<=v<=98: return '40 anos ou mais'
        return 'Ignorado'
    def peso(x):
        try: v=int(x)
        except: return 'Ignorado'
        if v<=0 or v>=9999: return 'Ignorado'
        if v<1500: return 'Menos de 1.500 g'
        if v<2500: return '1.500 a 2.499 g'
        if v<4000: return '2.500 a 3.999 g'
        return '4.000 g ou mais'
    G={'1':'Menos de 22 semanas','2':'22 a 27 semanas','3':'28 a 31 semanas','4':'32 a 36 semanas','5':'37 a 41 semanas','6':'42 semanas ou mais'}
    return pd.DataFrame({'mun':dn.mun,
      'anomalia':dn.IDANOMAL.map({'1':'Sim','2':'Não'}).fillna('Ignorado'),
      'parto':dn.PARTO.map({'1':'Vaginal','2':'Cesáreo'}).fillna('Ignorado'),
      'sexo':dn.SEXO.map({'M':'Masculino','1':'Masculino','F':'Feminino','2':'Feminino'}).fillna('Ignorado'),
      'idade_mae':dn.IDADEMAE.map(idm),'gestacao':dn.GESTACAO.map(G).fillna('Ignorado'),'peso':dn.PESO.map(peso)})

ORDEM={'anomalia':['Sim','Não','Ignorado'],'parto':['Vaginal','Cesáreo','Ignorado'],'sexo':['Masculino','Feminino','Ignorado'],
 'idade_mae':['10 a 14 anos','15 a 19 anos','20 a 34 anos','35 a 39 anos','40 anos ou mais','Ignorado'],
 'gestacao':['Menos de 22 semanas','22 a 27 semanas','28 a 31 semanas','32 a 36 semanas','37 a 41 semanas','42 semanas ou mais','Ignorado'],
 'peso':['Menos de 1.500 g','1.500 a 2.499 g','2.500 a 3.999 g','4.000 g ou mais','Ignorado']}

def perfil_rows(dn, ano):
    p=cat_perfil(dn); rows=[]
    for m in MUN.values():
        sub=p[p.mun==m]
        for v,cats in ORDEM.items():
            vc=sub[v].value_counts()
            for i,c in enumerate(cats,1):
                rows.append({'municipio':m,'ano':str(ano),'variavel':v,'ordem':str(i),'categoria':c,'nascidos_vivos':str(int(vc.get(c,0)))})
    return rows

def anomalia_rows(dn, ano, total_por='idanomal'):
    rows=[]
    for m in MUN.values():
        sub=dn[dn.mun==m]
        cods=sub.CODANOMAL.map(codigos)
        tem=cods.map(bool)
        tot=int(tem.sum()) if total_por=='cod' else int((sub.IDANOMAL=='1').sum())
        lst=[(0,'Total com anomalia registrada',tot)]
        prior=[]
        for o,n,spec in GRUPOS:
            k=cods.map(lambda cs: any(em(c,spec) for c in cs))
            prior.append(k); lst.append((o,n,int(k.sum())))
        outras=cods.map(lambda cs: any(not any(em(c,spec) for _,_,spec in GRUPOS) for c in cs))
        lst.append((9,'Outras anomalias',int(outras.sum())))
        for o,n,v in lst:
            if v>0: rows.append({'municipio':m,'ano':str(ano),'ordem':str(o),'grupo':n,'nascidos_vivos':str(v)})
    return rows

def contagens(dn):
    g=dn.groupby('mun')
    return pd.DataFrame({'nascidos_vivos':g.size(),'nv_7mais_consultas':g.CONSULTAS.apply(lambda s:(s=='4').sum())}).reindex(list(MUN.values())).fillna(0).astype(int)
