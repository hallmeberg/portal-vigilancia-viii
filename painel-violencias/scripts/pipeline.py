"""Painel VIVA – VIII GERES: limpeza e agregados a partir do VIOLENET.DBF (Sinan Net)."""
import re, unicodedata, sys
import pandas as pd, numpy as np

MUN = {'260020':'Afrânio','260300':'Cabrobó','260515':'Dormentes','260875':'Lagoa Grande',
       '260980':'Orocó','261110':'Petrolina','261260':'Santa Maria da Boa Vista'}
IGN='Ignorado/em branco'

def norm(s):
    s = unicodedata.normalize('NFKD', str(s or '')).encode('ascii','ignore').decode().upper()
    return re.sub(r'\s+',' ',s).strip()

def load(path):
    from dbfread import DBF
    t = DBF(path, encoding='latin-1', char_decode_errors='replace', load=False)
    df = pd.DataFrame(iter(t))
    for c in df.columns:
        if df[c].dtype==object and c not in ('DT_NOTIFIC','DT_OCOR','DT_NASC','DT_DIGITA','DT_INVEST','DT_OBITO','DT_ENCERRA'):
            df[c]=df[c].fillna('').astype(str).str.strip()
    for c in ('DT_NOTIFIC','DT_OCOR','DT_NASC','DT_DIGITA'):
        df[c]=pd.to_datetime(df[c], errors='coerce')
    return df

def idade_anos(v):
    v=str(v or '')
    if len(v)!=4 or not v.isdigit(): return np.nan
    u,n=int(v[0]),int(v[1:])
    if u in (1,2,3): return 0
    if u==4: return n
    return np.nan

ACID = [  # (categoria, regex no meio especificado)
 ('Queda', r'QUED|QUDA|CAIU|CAIDA|QUEDO|DESABAMENTO|ESCORREG|TROPE'),
 ('Queimadura/choque', r'QUEIM|EXPLOS|CHOQUE|ELETRIC|ESCALD|FOGO|AGUA QUENTE|OLEO QUENTE'),
 ('Intoxicação/ingestão', r'INTOX|PESTEC|NAFT|NAFIT|NEOSORO|ALUMOX|DESENGORD|INSETIC|HIPOCLOR|MEDIMENTO|INGE|ENGOL|ENGAS|CORPO ESTR|MEDICA|COMPRIM|REMED|VENENO|RATICID|CHUMB|SANITAR|CANDIDA|SODA|CAUSTIC|PESTIC|AGROTOX|CIPERMET|DETERG|ACETON|QUEROSEN|GASOLIN|PLANTA|COLA|CAFE|INCENS|PRODUTO|ALCOOL|ASPIRA|MOEDA|SUBSTANC|ENVENEN|BATERIA|PILHA'),
 ('Trauma/ferimento/fratura', r'TRAUM|TRUMA|TAUMA|TRAUNA|TORCAO|CERTE|VIDRO|TIJOLO|FRATUR|FERIM|CORTE|LESAO|CONTUS|ENTORS|LUXA|TCE|PANCAD|BATEU|PEDRAD|OBJETO|ONJETO|ESMAG|PRENS|ESCORIA|HEMATOM|EDEMA|LACERA|FCC|PERFURO'),
 ('Trânsito/afogamento/outros', r'\bATT\b|ACID|ATROPEL|MOTO|BICIC|CARRO|AUTOMO|COLIS|TRANSIT|AFOG|MORD|ANIMAL|PICAD|ESCORPI|COBRA|CACHORR|CANIN|ABELH|ENFORC|ASFIX|SUFOC|ELETROC'),
]
ACID_RX=[(c,re.compile(r)) for c,r in ACID]

def circunstancia(txt):
    t=norm(txt)
    if not t: return None
    for c,rx in ACID_RX:
        if rx.search(t): return c
    return None

TIPOS=[('VIOL_FISIC','Física'),('VIOL_PSICO','Psicológica/moral'),('VIOL_TORT','Tortura'),('VIOL_SEXU','Sexual'),
       ('VIOL_TRAF','Tráfico de pessoas'),('VIOL_FINAN','Financeira/econômica'),('VIOL_NEGLI','Negligência/abandono'),
       ('VIOL_INFAN','Trabalho infantil'),('VIOL_LEGAL','Intervenção legal'),('VIOL_OUTR','Outros')]
OUTROS_TIPOS=[c for c,_ in TIPOS if c!='VIOL_NEGLI']
VULN_RX=re.compile(r'VULNER|ESTUPRO|CONSENT|CONCENT|CONSENSU')

def classify(df, opts=None):
    opts=opts or {}
    d=df.copy()
    d['idade']=d.NU_IDADE_N.map(idade_anos)
    d['res']=d.ID_MN_RESI.map(MUN)
    d['ano']=d.DT_NOTIFIC.dt.year
    # quedas/acidentes: só negligência e meio especificado = acidente
    neg_only=(d.VIOL_NEGLI=='1') & ~(d[OUTROS_TIPOS]=='1').any(axis=1) & (d.LES_AUTOP!='1')
    d['circ']=None
    d.loc[neg_only,'circ']=d.loc[neg_only,'AG_ESPEC'].map(circunstancia)
    d['queda']=d.circ.notna()
    # estupro de vulnerável
    vul=(d.VIOL_OUTR=='1') & d.VIOL_ESPEC.map(norm).str.contains(VULN_RX)
    d['reclass_sex']=vul & (d.VIOL_SEXU!='1')
    d.loc[vul,'VIOL_SEXU']='1'; d.loc[vul,'SEX_ESTUPR']='1'
    if opts.get('vul_drop_outros',True): d.loc[vul,'VIOL_OUTR']='2'
    # duplicidades: mesmo nome, nascimento e data de ocorrência (exceto marcadas "não é duplicidade")
    key=d.NM_PACIENT.map(norm)+'|'+d.DT_NASC.astype(str)+'|'+d.DT_OCOR.astype(str)
    d['_key']=key
    d=d.sort_values(['DT_NOTIFIC','NU_NOTIFIC'])
    nd=d.NDUPLIC.isin(opts.get('nao_dup',['1']))
    d['dup']=d.duplicated('_key',keep='first') & ~nd & (d.NM_PACIENT.map(norm)!='')
    # não-casos: violência comunitária contra homens 20–59 (NT 5/2024-CGVIVA)
    fam=['REL_PAI','REL_MAE','REL_PAD','REL_MAD','REL_CONJ','REL_EXCON','REL_NAMO','REL_EXNAM','REL_FILHO','REL_IRMAO','REL_CUIDA','REL_PATRAO','REL_INST','REL_PROPRI']
    prio=(d.DEF_TRANS=='1')|d.ORIENT_SEX.isin(['2','3'])|d.IDENT_GEN.isin(['1','2','3'])|d.VIOL_MOTIV.isin(['02','03','04','05','07','08'])|(d.CS_RACA=='5')
    d['naocaso']=(d.CS_SEXO=='M')&d.idade.between(20,59)&(d.LES_AUTOP!='1')&~(d[fam]=='1').any(axis=1)&~prio&(d.VIOL_SEXU!='1')&(d.VIOL_TRAF!='1')&(d.VIOL_INFAN!='1')&(d.VIOL_LEGAL!='1')
    if opts.get('naocaso_comunit'):
        d['naocaso']&=((d[['REL_CONHEC','REL_DESCO','REL_POL','REL_OUTROS']]=='1').any(axis=1))
    d['grupo']=np.where(d.LES_AUTOP=='1','autoprovocada','interpessoal')
    return d
