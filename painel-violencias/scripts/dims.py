import numpy as np, pandas as pd
IGN='Ignorado/em branco'
FX=[(0,0,'<1 ano'),(1,4,'1–4'),(5,9,'5–9'),(10,14,'10–14'),(15,19,'15–19'),(20,29,'20–29'),(30,39,'30–39'),(40,49,'40–49'),(50,59,'50–59'),(60,69,'60–69'),(70,79,'70–79'),(80,200,'80+')]
MESES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez']
DIAS=['seg','ter','qua','qui','sex','sáb','dom']
def cmap(m): return lambda v: m.get(v, IGN)
SEXO={'F':'Feminino','M':'Masculino'}
RACA={'1':'Branca','2':'Preta','3':'Amarela','4':'Parda','5':'Indígena'}
ESC={'00':'Analfabeto','01':'1ª–4ª série incompleta EF','02':'4ª série completa EF','03':'5ª–8ª série incompleta EF','04':'EF completo','05':'EM incompleto','06':'EM completo','07':'Superior incompleto','08':'Superior completo','10':'Não se aplica'}
CONJ={'1':'Solteiro(a)','2':'Casado(a)/união consensual','3':'Viúvo(a)','4':'Separado(a)','8':'Não se aplica'}
ORI={'1':'Heterossexual','2':'Homossexual (gay/lésbica)','3':'Bissexual','8':'Não se aplica'}
IDG={'1':'Travesti','2':'Mulher transexual','3':'Homem transexual','8':'Não se aplica'}
SNI={'1':'Sim','2':'Não'}
GEST={'1':'1º trimestre','2':'2º trimestre','3':'3º trimestre','4':'Idade gestacional ignorada','5':'Não gestante','6':'Não se aplica'}
ZONA={'1':'Urbana','2':'Rural','3':'Periurbana'}
LOCAL={'01':'Residência','02':'Habitação coletiva','03':'Escola','04':'Local de prática esportiva','05':'Bar ou similar','06':'Via pública','07':'Comércio/serviços','08':'Indústrias/construção','09':'Outro'}
MOT={'01':'Sexismo','02':'Homofobia/lesbofobia/bifobia/transfobia','03':'Racismo','04':'Intolerância religiosa','05':'Xenofobia','06':'Conflito geracional','07':'Situação de rua','08':'Deficiência','09':'Outros','88':'Não se aplica'}
TIPOS=[('VIOL_FISIC','Física'),('VIOL_PSICO','Psicológica/moral'),('VIOL_TORT','Tortura'),('VIOL_SEXU','Sexual'),('VIOL_TRAF','Tráfico de pessoas'),('VIOL_FINAN','Financeira/econômica'),('VIOL_NEGLI','Negligência/abandono'),('VIOL_INFAN','Trabalho infantil'),('VIOL_LEGAL','Intervenção legal'),('VIOL_OUTR','Outros')]
MEIOS=[('AG_FORCA','Força corporal/espancamento'),('AG_ENFOR','Enforcamento'),('AG_OBJETO','Objeto contundente'),('AG_CORTE','Objeto perfurocortante'),('AG_QUENTE','Substância/objeto quente'),('AG_ENVEN','Envenenamento/intoxicação'),('AG_FOGO','Arma de fogo'),('AG_AMEACA','Ameaça'),('AG_OUTROS','Outro meio')]
SEXT=[('SEX_ASSEDI','Assédio sexual'),('SEX_ESTUPR','Estupro'),('SEX_PORNO','Pornografia infantil'),('SEX_EXPLO','Exploração sexual'),('SEX_OUTRO','Outro')]
PROC=[('PROC_DST','Profilaxia IST'),('PROC_HIV','Profilaxia HIV'),('PROC_HEPB','Profilaxia hepatite B'),('PROC_SANG','Coleta de sangue'),('PROC_SEMEN','Coleta de sêmen'),('PROC_VAGIN','Coleta de secreção vaginal'),('PROC_CONTR','Contracepção de emergência'),('PROC_ABORT','Aborto previsto em lei')]
ENV={'1':'Um','2':'Dois ou mais'}
VINC=[('REL_PAI','Pai'),('REL_MAE','Mãe'),('REL_PAD','Padrasto'),('REL_MAD','Madrasta'),('REL_CONJ','Cônjuge'),('REL_EXCON','Ex-cônjuge'),('REL_NAMO','Namorado(a)'),('REL_EXNAM','Ex-namorado(a)'),('REL_FILHO','Filho(a)'),('REL_IRMAO','Irmão(ã)'),('REL_CONHEC','Amigo/conhecido'),('REL_DESCO','Desconhecido'),('REL_CUIDA','Cuidador(a)'),('REL_PATRAO','Patrão/chefe'),('REL_INST','Relação institucional'),('REL_POL','Policial/agente da lei'),('REL_PROPRI','Própria pessoa'),('REL_OUTROS','Outros')]
ASEX={'1':'Masculino','2':'Feminino','3':'Ambos os sexos'}
ACIC={'1':'Criança','2':'Adolescente','3':'Jovem','4':'Pessoa adulta','5':'Pessoa idosa'}
ENC=[('REDE_SAU','Rede de saúde'),('ASSIST_SOC','Assistência social'),('REDE_EDUCA','Rede de educação'),('ATEND_MULH','Rede de atendimento à mulher'),('CONS_TUTEL','Conselho Tutelar'),('CONS_IDO','Conselho do Idoso'),('DELEG_IDOS','Delegacia do Idoso'),('DIR_HUMAN','Centro de Ref. Direitos Humanos'),('MPU','Ministério Público'),('DELEG_CRIA','Delegacia da Criança e Adolescente'),('DELEG_MULH','Delegacia da Mulher'),('DELEG','Outras delegacias'),('INFAN_JUV','Justiça da Infância e Juventude'),('DEFEN_PUBL','Defensoria Pública')]
DEFT=[('DEF_FISICA','Deficiência física'),('DEF_MENTAL','Deficiência intelectual'),('DEF_VISUAL','Deficiência visual'),('DEF_AUDITI','Deficiência auditiva'),('TRAN_MENT','Transtorno mental'),('TRAN_COMP','Transtorno de comportamento'),('DEF_OUT','Outras deficiências/síndromes')]

def faixa(a):
    if a!=a: return None
    for lo,hi,l in FX:
        if lo<=a<=hi: return l
def ciclo(a):
    if a!=a: return None
    return 'Criança (0–9)' if a<10 else 'Adolescente (10–19)' if a<20 else 'Adulto (20–59)' if a<60 else 'Pessoa idosa (60+)'
def hora(h):
    try: hh=int(str(h)[:2])
    except: return None
    if not 0<=hh<=23: return None
    return 'Madrugada (0h–5h)' if hh<6 else 'Manhã (6h–11h)' if hh<12 else 'Tarde (12h–17h)' if hh<18 else 'Noite (18h–23h)'

def dims_full(r, opts={}):
    out=[('total','Total'),('ano',str(r['ano'])),('mes',MESES[r['DT_NOTIFIC'].month-1])]
    sx=SEXO.get(r['CS_SEXO'],IGN); out.append(('sexo',sx))
    fx=faixa(r['idade']); 
    if fx: out.append(('faixa',fx)); 
    c=ciclo(r['idade'])
    if c: out.append(('ciclo',c))
    if fx and sx!=IGN: out.append(('piramide',sx+'|'+fx))
    out.append(('raca',RACA.get(r['CS_RACA'],IGN)))
    return out

def dims_viol(r, opts={}):
    out=dims_full(r)
    a=r['idade']
    out.append(('escolaridade',ESC.get(r['CS_ESCOL_N'],IGN)))
    out.append(('conjugal',CONJ.get(r['SIT_CONJUG'],IGN)))
    if a==a and a>=10:
        out+= [('total10','Total ≥10 anos'),('orientacao',ORI.get(r['ORIENT_SEX'],IGN)),('identidade',IDG.get(r['IDENT_GEN'],IGN))]
    out.append(('deficiencia',SNI.get(r['DEF_TRANS'],IGN)))
    if r['DEF_TRANS']=='1':
        out+=[('def_tipo',l) for c,l in DEFT if r[c]=='1']
    if r['CS_SEXO']=='F' and a==a and 10<=a<=49:
        out+=[('total_fem','Mulheres 10–49 anos'),('gestante',GEST.get(r['CS_GESTANT'],IGN))]
    z=r['ZONA'] if r['ZONA'] in ZONA else r['ZONA_OCOR']
    out.append(('zona',ZONA.get(z,IGN)))
    out.append(('local',LOCAL.get(r['LOCAL_OCOR'],IGN)))
    h=hora(r['HORA_OCOR'])
    if h: out.append(('hora',h))
    dt=r[opts.get('dia','DT_OCOR')]
    out.append(('dia_semana',DIAS[dt.weekday()] if dt==dt and dt is not pd.NaT else IGN))
    out.append(('repeticao',SNI.get(r['OUT_VEZES'],IGN)))
    out.append(('motivacao',MOT.get(r['VIOL_MOTIV'],IGN)))
    out+=[('tipo',l) for c,l in TIPOS if r[c]=='1']
    out+=[('meio',l) for c,l in MEIOS if r[c]=='1']
    if r['VIOL_SEXU']=='1':
        out.append(('total_sexual','Violência sexual'))
        out+=[('sexual_tipo',l) for c,l in SEXT if r[c]=='1']
        out+=[('procedimento',l) for c,l in PROC if r[c]=='1']
    out.append(('envolvidos',ENV.get(r['NUM_ENVOLV'],IGN)))
    out+=[('vinculo',l) for c,l in VINC if r[c]=='1']
    out.append(('autor_sexo',ASEX.get(r['AUTOR_SEXO'],IGN)))
    out.append(('autor_ciclo',ACIC.get(r['CICL_VID'],IGN)))
    out.append(('autor_alcool',SNI.get(r['AUTOR_ALCO'],IGN)))
    out+=[('encaminhamento',l) for c,l in ENC if r[c]=='1']
    out.append(('trabalho',SNI.get(r['REL_TRAB'],IGN)))
    return out

def dims_queda(r, opts={}):
    return dims_full(r)+[('circunstancia',r['circ'])]

def aggregate(d, opts={}):
    """d: registros já classificados e filtrados (residentes). Retorna dict (mun,ano,grupo,dim,cat)->n"""
    from collections import Counter
    C=Counter()
    for _,r in d.iterrows():
        if r['queda']:
            g=['quedas']; ds=dims_queda(r,opts)
        else:
            g=[r['grupo'],'todos']; ds=dims_viol(r,opts)
        ds=list(dict.fromkeys(ds))
        for m in (r['res'],'VIII GERES'):
            for gg in g:
                for dim,cat in ds:
                    C[(m,str(r['ano']),gg,dim,cat)]+=1
    return C
