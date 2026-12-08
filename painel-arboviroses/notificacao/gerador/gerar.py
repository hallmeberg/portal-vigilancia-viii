#!/usr/bin/env python3
"""Gera notificacao/index.html (aba "Notificação por unidade" do Painel de Arboviroses).

Uso, de dentro desta pasta:
  pip install dbfread pandas numpy shapely
  python3 gerar.py --cnes cnes_viii.json DENGON....dbf CHIKON....dbf NINDINET....DBF
  (ou --cnes tbEstabelecimentoAAAAMM.csv para usar um CNES novo)

Entradas:
  - DBF do Sinan exportados por residência na Regional VIII (os mesmos usados na atualização do painel);
  - tbEstabelecimentoAAAAMM.csv, de dentro do BASE_DE_DADOS_CNES_AAAAMM.ZIP
    (https://cnes.datasus.gov.br/pages/downloads/arquivosBaseDados.jsp).
Saída: ../index.html (só contagens por unidade; nenhum dado de paciente é gravado).
"""
import argparse, json, re, unicodedata, difflib, os
from datetime import date
import numpy as np, pandas as pd, dbfread
from shapely.geometry import shape, Point

AQUI = os.path.dirname(os.path.abspath(__file__))
MUN = {'261110': 'Petrolina', '260020': 'Afrânio', '260300': 'Cabrobó', '260515': 'Dormentes',
       '260875': 'Lagoa Grande', '260980': 'Orocó', '261260': 'Santa Maria da Boa Vista'}
MUNS = sorted(MUN.values())
MN = {'Petrolina': 'PETROLINA', 'Afrânio': 'AFRANIO', 'Cabrobó': 'CABROBO', 'Dormentes': 'DORMENTES',
      'Lagoa Grande': 'LAGOA GRANDE', 'Orocó': 'OROCO', 'Santa Maria da Boa Vista': 'SANTA MARIA DA BOA VISTA'}
CAMPOS = ['NU_NOTIFIC', 'ID_AGRAVO', 'DT_NOTIFIC', 'SEM_NOT', 'NU_ANO', 'ID_MUNICIP', 'ID_UNIDADE',
          'ID_MN_RESI', 'NM_BAIRRO', 'CLASSI_FIN']
TIPO = {'01': 'Posto de saúde', '02': 'Centro de saúde / UBS', '05': 'Hospital geral', '07': 'Hospital especializado',
        '15': 'Unidade mista', '04': 'Policlínica', '62': 'Hospital-dia', '68': 'Secretaria / vigilância',
        '72': 'Saúde indígena', '40': 'Unidade móvel', '36': 'Clínica especializada', '39': 'Apoio diagnóstico',
        '70': 'CAPS', '20': 'Pronto-socorro geral', '21': 'Pronto-socorro especializado', '73': 'Pronto atendimento'}
SIG = {'UBS', 'USF', 'ESF', 'PSF', 'CNES', 'CTA', 'SAE', 'UPAE', 'UPA', 'II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX',
       'SAMU', 'CEAME', 'PDEG', 'HGU', 'CAPS', 'AD', 'CECO', 'N', 'C', 'KM', 'PNAISARI', 'EMULTI', 'USB', 'USA', 'SMS'}
MIN = {'DE', 'DA', 'DO', 'DAS', 'DOS', 'E', 'EM', 'NA', 'NO'}


def tit(s):
    if not isinstance(s, str): return ''
    out = []
    for i, w in enumerate(s.split()):
        if w == 'DR': out.append('Dr')
        elif w == 'DRA': out.append('Dra')
        elif w in SIG: out.append(w)
        elif w in MIN and i > 0: out.append(w.lower())
        else: out.append(w.capitalize())
    return ' '.join(out)


def norm(x):
    if not isinstance(x, str): return ''
    x = unicodedata.normalize('NFKD', x).encode('ascii', 'ignore').decode().upper()
    x = re.sub(r'[^A-Z0-9 ]', ' ', x); x = re.sub(r'\b(BAIRRO|LOTEAMENTO|LOT|CONJ|CONJUNTO|JD)\b', ' ', x)
    return re.sub(r'\s+', ' ', x).strip()


def agravo(i):
    i = (i or '').replace('.', '').upper()
    return 'Dengue' if i.startswith('A90') else 'Chikungunya' if i in ('A920', 'A92') else 'Zika' if i == 'A928' else None


def hav(la1, lo1, la2, lo2):
    la1, lo1, la2, lo2 = map(np.radians, [la1, lo1, la2, lo2])
    a = np.sin((la2 - la1) / 2) ** 2 + np.cos(la1) * np.cos(la2) * np.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * np.arcsin(np.sqrt(a))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('dbf', nargs='+'); ap.add_argument('--cnes', required=True)
    ap.add_argument('--ano', type=int); ap.add_argument('--saida', default=os.path.join(AQUI, '..', 'index.html'))
    ap.add_argument('--painel', default=os.path.join(AQUI, '..', '..', 'index.html'))
    A = ap.parse_args()

    # Sinan
    regs = []
    for f in A.dbf:
        for r in dbfread.DBF(f, encoding='latin1', char_decode_errors='replace'):
            regs.append({c: r.get(c) for c in CAMPOS})
    s = pd.DataFrame(regs); s['agravo'] = s.ID_AGRAVO.map(agravo); s = s[s.agravo.notna()].copy()
    s['DT_NOTIFIC'] = pd.to_datetime(s.DT_NOTIFIC, errors='coerce'); s['ano'] = s.DT_NOTIFIC.dt.year
    ano = A.ano or int(s.ano.max())
    r = s[s.ID_MUNICIP.isin(MUN) & (s.ano == ano)].copy()
    print(f'{len(s)} fichas lidas; {len(r)} notificadas em {ano} por unidades dos 7 municípios')

    # CNES
    if A.cnes.lower().endswith('.json'):  # cnes_viii.json (CNES já filtrado para os 7 municípios)
        J = json.load(open(A.cnes, encoding='utf8')); c = pd.DataFrame(J['linhas'], columns=J['colunas'], dtype=object)
        cnes_comp = J.get('competencia', '')
    else:
        c = pd.read_csv(A.cnes, sep=';', encoding='latin1', dtype=str)
        comp = re.search(r'(\d{4})(\d{2})', os.path.basename(A.cnes)); cnes_comp = f'{comp.group(2)}/{comp.group(1)}' if comp else ''
    c['MUN'] = c.CO_UNIDADE.str[:6]; c = c[c.MUN.isin(MUN) & c.CO_MOTIVO_DESAB.isna()].copy()
    c['municipio'] = c.MUN.map(MUN)
    for k in ['NU_LATITUDE', 'NU_LONGITUDE']: c[k] = pd.to_numeric(c[k].astype('string').str.replace(',', '.'), errors='coerce')

    # limites dos municípios (os mesmos do painel)
    h = open(A.painel, encoding='utf8').read(); i = h.find('{"type":"FeatureCollection"')
    geo, _ = json.JSONDecoder().raw_decode(h[i:])
    poly = {f['properties']['municipio']: shape(f['geometry']) for f in geo['features']}

    # localização: coordenada do CNES dentro do município; senão, mediana das unidades do mesmo bairro
    c['bairro_n'] = c.NO_BAIRRO.map(norm)
    c['dentro'] = [(poly[m].buffer(0.03).contains(Point(x, y)) if pd.notna(x) and pd.notna(y) else False)
                   for m, x, y in zip(c.municipio, c.NU_LONGITUDE, c.NU_LATITUDE)]
    c['lat'] = np.where(c.dentro, c.NU_LATITUDE, np.nan); c['lon'] = np.where(c.dentro, c.NU_LONGITUDE, np.nan)
    c['loc'] = np.where(c.dentro, 'CNES', '')
    ok = c[c.dentro]
    for i, x in c[~c.dentro].iterrows():
        if x.bairro_n and x.bairro_n != 'ZONA RURAL':
            m = ok[(ok.municipio == x.municipio) & (ok.bairro_n == x.bairro_n)]
            if len(m): c.loc[i, ['lat', 'lon', 'loc']] = [m.NU_LATITUDE.median(), m.NU_LONGITUDE.median(), 'aprox. pelo bairro']

    # fichas por unidade
    n = r.groupby('ID_UNIDADE').agg(notif=('NU_NOTIFIC', 'size'), dengue=('agravo', lambda x: (x == 'Dengue').sum()),
                                    chik=('agravo', lambda x: (x == 'Chikungunya').sum()), zika=('agravo', lambda x: (x == 'Zika').sum()),
                                    ult=('DT_NOTIFIC', 'max'), semanas=('SEM_NOT', 'nunique'))
    c = c.merge(n, left_on='CO_CNES', right_index=True, how='left')
    for k in ['notif', 'dengue', 'chik', 'zika', 'semanas']: c[k] = c[k].fillna(0).astype(int)

    # quem deveria notificar
    nat = c.CO_NATUREZA_JUR.fillna('')
    c['grupo'] = np.select([c.TP_UNIDADE.isin(['01', '02']), c.TP_UNIDADE.eq('72'), c.TP_UNIDADE.isin(['05', '07', '15']),
                            c.TP_UNIDADE.isin(['04', '62', '20', '21', '73']) & nat.str.startswith('1')],
                           ['Atenção primária (UBS/USF)', 'Saúde indígena', 'Hospital', 'Policlínica / pronto atendimento público'], '')
    excl = c.NO_FANTASIA.str.contains('ESPECIALIDADES|CONVIVENCIA|CEAME|AMBULATORIAL|PNAISARI|EMULTI|CONSULTORIO NA RUA', na=False)
    c.loc[excl & c.grupo.eq('Atenção primária (UBS/USF)'), 'grupo'] = ''
    c.loc[c.TP_UNIDADE.eq('15') & c.NO_FANTASIA.str.contains('POLICLINICA', na=False), 'grupo'] = 'Policlínica / pronto atendimento público'
    c.loc[c.NO_FANTASIA.str.contains('REABILITACAO|CTA SAE', na=False), 'grupo'] = ''
    c['elegivel'] = c.grupo != ''

    # casos de moradores do bairro da unidade notificados por outras unidades
    res = s[s.ID_MN_RESI.isin(MUN) & (s.ano == ano)].copy(); res['mun'] = res.ID_MN_RESI.map(MUN)
    res['bn'] = [re.sub(r'\s+', ' ', norm(b).replace(MN[m], ' ')).strip() if b else '' for b, m in zip(res.NM_BAIRRO, res.mun)]
    res.loc[res.bn.isin(['SEDE MUNICIPAL', 'SEDE']), 'bn'] = 'CENTRO'
    cn = {}
    for m in res.mun.unique():
        sb = res[res.mun == m].bn.unique()
        for cbn in c[c.municipio == m].bairro_n.unique():
            if not cbn or cbn == 'ZONA RURAL': continue
            for x in sb:
                if x and (x == cbn or difflib.SequenceMatcher(None, x, cbn).ratio() >= 0.88 or
                          (len(cbn) >= 6 and len(x) >= 6 and (x.startswith(cbn) or cbn.startswith(x)))):
                    cn[(m, x)] = cbn
    res['bairro_n'] = [cn.get((m, b), b) for m, b in zip(res.mun, res.bn)]
    cb = res.groupby(['mun', 'bairro_n']).size().rename('casos_bairro').reset_index()
    c = c.merge(cb, left_on=['municipio', 'bairro_n'], right_on=['mun', 'bairro_n'], how='left').drop(columns='mun')
    c['casos_bairro'] = c.casos_bairro.fillna(0).astype(int)
    own = res.groupby(['mun', 'bairro_n', 'ID_UNIDADE']).size().rename('own').reset_index().rename(columns={'ID_UNIDADE': 'U'})
    c = c.merge(own, left_on=['municipio', 'bairro_n', 'CO_CNES'], right_on=['mun', 'bairro_n', 'U'], how='left').drop(columns=['mun', 'U'])
    c['cb'] = c.casos_bairro - c.own.fillna(0).astype(int)
    c.loc[c.bairro_n.isin(['ZONA RURAL', '']), 'cb'] = -1

    # polo notificador mais próximo (mesmo município, 10 fichas ou mais)
    act = c[(c.notif >= 10) & c.lat.notna()]
    viz, dist, vizn = [], [], []
    for _, x in c.iterrows():
        a = act[(act.CO_CNES != x.CO_CNES) & (act.municipio == x.municipio)]
        if pd.isna(x.lat) or not len(a): viz.append(''); dist.append(np.nan); vizn.append(0); continue
        d = hav(x.lat, x.lon, a.lat.values, a.lon.values); j = d.argmin()
        viz.append(a.NO_FANTASIA.iloc[j]); dist.append(d[j]); vizn.append(int(a.notif.iloc[j]))
    c['vizinha'] = viz; c['dist_km'] = np.round(dist, 1); c['vizinha_notif'] = vizn
    c['situacao'] = np.select([c.notif == 0, c.notif <= 3], ['Silenciosa', 'Baixa notificação'], 'Notificante')

    def prio(x):
        if not x.elegivel or x.situacao == 'Notificante': return 0
        if x.grupo == 'Saúde indígena': return 5
        if x.grupo in ('Hospital', 'Policlínica / pronto atendimento público'): return 4
        if x.dist_km <= 3 and x.cb >= 10: return 1
        if x.dist_km <= 3: return 2
        return 3
    c['p'] = c.apply(prio, axis=1)

    U = []
    for _, x in c[c.elegivel | (c.notif > 0)].iterrows():
        U.append(dict(cnes=x.CO_CNES, nome=tit(x.NO_FANTASIA), mun=x.municipio, tipo=TIPO.get(x.TP_UNIDADE, f'Outro ({x.TP_UNIDADE})'),
                      grupo=x.grupo or 'Outros notificantes', bairro=tit(x.NO_BAIRRO),
                      lat=None if pd.isna(x.lat) else round(float(x.lat), 6), lon=None if pd.isna(x.lon) else round(float(x.lon), 6), loc=x['loc'],
                      n=int(x.notif), d=int(x.dengue), c=int(x.chik), z=int(x.zika), sem=int(x.semanas),
                      ult=None if pd.isna(x.ult) else x.ult.strftime('%d/%m/%Y'),
                      sit=x.situacao if x.elegivel else 'Notificante', el=bool(x.elegivel), p=int(x.p), viz=tit(x.vizinha),
                      dist=None if pd.isna(x.dist_km) else float(x.dist_km), vizn=int(x.vizinha_notif), n3=0, cb=int(x.cb)))
    S = []
    for m in MUNS:
        a = c[c.municipio == m]; e = a[a.elegivel]; tot = int((r.ID_MUNICIP.map(MUN) == m).sum())
        topu = a.sort_values('notif', ascending=False).iloc[0]
        aps = e[e.grupo == 'Atenção primária (UBS/USF)']
        S.append(dict(mun=m, fichas=tot, unid_not=int(r[r.ID_MUNICIP.map(MUN) == m].ID_UNIDADE.nunique()), eleg=int(len(e)),
                      sil=int((e.situacao == 'Silenciosa').sum()), baixa=int((e.situacao == 'Baixa notificação').sum()),
                      notif=int((e.situacao == 'Notificante').sum()), top=tit(topu.NO_FANTASIA), top_n=int(topu.notif),
                      top_pct=round(topu.notif / tot * 100, 1) if tot else 0, aps_tot=int(len(aps)), aps_not=int((aps.notif > 0).sum()),
                      **{f'p{k}': int((e.p == k).sum()) for k in range(1, 6)}))
    D = dict(unidades=U, resumo=S, geo=geo, periodo=f"{r.DT_NOTIFIC.min():%d/%m/%Y} a {r.DT_NOTIFIC.max():%d/%m/%Y}",
             cnes=cnes_comp, fichas_total=int(len(r)), sem_cnes=int(len(r) - c.notif.sum()), gerado=date.today().strftime('%d/%m/%Y'))

    t = open(os.path.join(AQUI, 'modelo.html'), encoding='utf8').read()
    for k, f in [('@@LEAFLET_CSS@@', 'leaflet.css'), ('@@LEAFLET_JS@@', 'leaflet.js'), ('@@HEAT_JS@@', 'leaflet-heat.js')]:
        t = t.replace(k, open(os.path.join(AQUI, f), encoding='utf8').read())
    t = t.replace('@@DADOS@@', json.dumps(D, ensure_ascii=False).replace('</', '<\\/'))
    open(A.saida, 'w', encoding='utf8').write(t)
    e = c[c.elegivel]
    print(f"Gravado {A.saida}: {len(e)} unidades que deveriam notificar, {(e.situacao == 'Silenciosa').sum()} silenciosas, "
          f"{(e.situacao == 'Baixa notificação').sum()} com baixa notificação; {D['sem_cnes']} fichas sem unidade ativa no CNES.")


if __name__ == '__main__':
    main()
