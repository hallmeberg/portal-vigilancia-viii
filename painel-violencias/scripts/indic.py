def fmt1(x): return f'{x:.1f}'
def indicadores(get, muns, anos):
    """get(mun,ano,grupo,dim,cat)->int"""
    out=[]
    for m in muns:
        for a in anos:
            casos=get(m,a,'todos','total','Total'); ap=get(m,a,'autoprovocada','total','Total')
            r={'mun':m,'ano':a,'casos':str(casos),'interpessoal':str(get(m,a,'interpessoal','total','Total')),'autoprovocadas':str(ap),
               'pct_autoprovocadas':fmt1(100*ap/casos) if casos else '0.0'}
            mu=get(m,a,'todos','sexo','Feminino'); r['mulheres']=str(mu); r['pct_mulheres']=fmt1(100*mu/casos) if casos else '0.0'
            r['sexual']=str(get(m,a,'todos','total_sexual','Violência sexual'))
            ca=get(m,a,'todos','ciclo','Criança (0–9)')+get(m,a,'todos','ciclo','Adolescente (10–19)')
            r['criancas_adolescentes']=str(ca); r['pct_criancas_adolescentes']=fmt1(100*ca/casos) if casos else '0.0'
            r['idosos']=str(get(m,a,'todos','ciclo','Pessoa idosa (60+)'))
            r['fisica']=str(get(m,a,'todos','tipo','Física'))
            rp=get(m,a,'todos','repeticao','Sim'); r['repeticao']=str(rp); r['pct_repeticao']=fmt1(100*rp/casos) if casos else '0.0'
            r['quedas_acidentes']=str(get(m,a,'quedas','total','Total'))
            out.append(r)
    return out
