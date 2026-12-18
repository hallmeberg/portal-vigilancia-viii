"""Aba "Indicadores mensais e perfil detalhado": tabelas por município + linha VIII GERES."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from regras import MUN, em, idade_anos
import pandas as pd
TERR = list(MUN.values()) + ['VIII GERES']
RACA = [('1','Branca'),('2','Preta'),('4','Parda'),('3','Amarela'),('5','Indígena')]
FAIXAS = [('Menor de 1 ano',0,1),('1 a 4 anos',1,5),('5 a 9 anos',5,10),('10 a 14 anos',10,15),('15 a 19 anos',15,20),
          ('20 a 29 anos',20,30),('30 a 39 anos',30,40),('40 a 49 anos',40,50),('50 a 59 anos',50,60),('60 a 69 anos',60,70),
          ('70 a 79 anos',70,80),('80 anos ou mais',80,999)]

def _sub(df, t): return df if t == 'VIII GERES' else df[df.mun == t]

def tabelas(do_all, dn, ano):
    """do_all: DO com coluna mun (residentes, fetais e não fetais) e colunas da classificação; dn: DN preparado."""
    ano = str(ano); out = {k: [] for k in ['nv_residencia_mes','obitos_tipo_mes','raca_cor','obitos_faixa_etaria','obitos_sexo','obitos_causa_mal_definida']}
    dn = dn.copy(); dn['mes'] = pd.to_datetime(dn.DTNASC, format='%d%m%Y', errors='coerce').dt.month
    dn['fora'] = dn.CODMUNNASC.fillna('').str.strip() != dn.CODMUNRES.fillna('').str.strip()
    do = do_all.copy(); do['mes'] = pd.to_datetime(do.DTOBITO, format='%d%m%Y', errors='coerce').dt.month
    nf = do[do.TIPOBITO == '2']
    for t in TERR:
        n = _sub(dn, t); o = _sub(do, t); f = _sub(nf, t)
        for m in range(1, 13):
            nm = n[n.mes == m]
            out['nv_residencia_mes'].append({'municipio':t,'ano':ano,'mes':str(m),'nascidos_vivos_residencia':str(len(nm)),
                                             'nascidos_vivos_ocorrencia_outro_municipio':str(int(nm.fora.sum()))})
            om = o[o.mes == m]; fm = f[f.mes == m]
            for tipo, v in [('fetal', (om.TIPOBITO == '1').sum()), ('infantil', fm.m1.sum()), ('materno', fm.mat.sum()), ('geral', len(fm))]:
                out['obitos_tipo_mes'].append({'municipio':t,'ano':ano,'mes':str(m),'tipo':tipo,'obitos':str(int(v))})
        for q, col in [('recem_nascido','RACACOR'), ('mae','RACACORMAE')]:
            vc = n[col].fillna('').str.strip().value_counts()
            for i, (c, nome) in enumerate(RACA, 1):
                out['raca_cor'].append({'municipio':t,'ano':ano,'quesito':q,'ordem':str(i),'categoria':nome,'nascidos_vivos':str(int(vc.get(c,0)))})
            ign = len(n) - sum(int(vc.get(c,0)) for c,_ in RACA)
            out['raca_cor'].append({'municipio':t,'ano':ano,'quesito':q,'ordem':'6','categoria':'Ignorado','nascidos_vivos':str(ign)})
        idades = f.anos
        tot = 0
        for i, (nome, a, b) in enumerate(FAIXAS, 1):
            v = int(idades.map(lambda x: x is not None and a <= x < b).sum()); tot += v
            out['obitos_faixa_etaria'].append({'municipio':t,'ano':ano,'ordem':str(i),'faixa_etaria':nome,'obitos':str(v)})
        out['obitos_faixa_etaria'].append({'municipio':t,'ano':ano,'ordem':'13','faixa_etaria':'Ignorado','obitos':str(len(f)-tot)})
        sx = f.SEXO.fillna('').str.strip()
        ms = int(sx.isin(['M','1']).sum()); fs = int(sx.isin(['F','2']).sum())
        for i,(nome,v) in enumerate([('Masculino',ms),('Feminino',fs),('Ignorado',len(f)-ms-fs)],1):
            out['obitos_sexo'].append({'municipio':t,'ano':ano,'ordem':str(i),'sexo':nome,'obitos':str(v)})
        mal = int(f.CAUSABAS.fillna('').map(lambda c: em(c,'R00-R99')).sum())
        out['obitos_causa_mal_definida'].append({'municipio':t,'ano':ano,'obitos_total_nao_fetal':str(len(f)),'obitos_mal_definida':str(mal)})
    return out
