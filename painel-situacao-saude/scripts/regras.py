"""Regras de contagem do Painel de Situação de Saúde (VIII GERES)."""
import re
MUN = {'260020':'Afrânio','260300':'Cabrobó','260515':'Dormentes','260875':'Lagoa Grande',
       '260980':'Orocó','261110':'Petrolina','261260':'Santa Maria da Boa Vista'}

def _exp(spec):
    """Expande 'A00-A09; P02.7-P02.9; B26.0' em lista de (ini, fim) comparáveis por prefixo."""
    out=[]
    for tok in re.split(r'[;,]\s*', spec.strip()):
        tok=tok.replace('.','').strip()
        if not tok: continue
        a,b=(tok.split('-')+[None])[:2]
        out.append((a, b or a))
    return out

def _match(cid, rng):
    cid=(cid or '').replace('.','').strip().upper()
    if len(cid)<3: return False
    for a,b in rng:
        n=max(len(a),len(b))
        c=cid[:n]
        # compara prefixo do tamanho do código mais específico
        if len(a)==len(b):
            if a<=c<=b: return True
        else:
            ca=cid[:len(a)]; cb=cid[:len(b)]
            if a<=ca and cb<=b: return True
    return False

def em(cid, spec, excl=''):
    r=_exp(spec); e=_exp(excl) if excl else []
    return _match(cid,r) and not (e and _match(cid,e))

# Lista <5 anos (Malta et al., 2010)
EVIT_0_4 = ("A17; A19; A33; A35; A36; A37; A80; B05; B06; B16; B26.0; G00.0; P35.0; P35.3;"
 "A50; B20-B24; P00; P01; P02.2; P02.3; P02.7-P02.9; P04; P05; P07; P22.0; P26; P52; P55.0; P55.1; P55.8-P57; P77;"
 "P02.0-P02.1; P02.4-P02.6; P03; P08; P10-P15; P20; P21; P24.0-P24.2; P24.4-P24.9;"
 "P22.1; P22.8; P22.9; P23; P25; P27; P28; P35-P39; P50-P54; P58-P61; P70-P74; P75-P78; P80-P83; P90-P96.8;"
 "A15; A16; A18; A30-A32; A38-A41; A46; A49; A70-A74; E03.0; E03.1; E10-E14; E70.0; E73.0; G00.1-G03; G40; G41; I00-I09;"
 "J00-J06; J12-J18; J20-J22; J38.4; J40-J42; J45-J47; J68-J69; N39.0; Q90;"
 "A00-A09; A20-A28; A75-A79; A82; A90-A99; B50-B64; B65-B83; B99; D50-D53; E40-E64; E86; R95; V01-V99;"
 "W00-W19; W20-W49; W65-W74; W75-W84; W85-W99; X00-X09; X30-X39; X40-X44; X45-X49; X85-Y09; Y10-Y34; Y40-Y59; Y60-Y69; Y83-Y84")
# Lista 5 a 74 anos (Malta et al., 2011)
EVIT_5_74 = ("A17; A19; A34; A35; A36; A37; A80; B05; B06; B16; G00.0;"
 "A15; A16; A18; B90; A00-A09; B20-B24; B15-B19; A50-A59; A63-A64; N70-N73.5; N73.8; N73.9; N75; N76; A23-A26; A28; A31; A32;"
 "A38-A41; A46; A69.2; J02.0; J03.0; B50-B54; G00.1-G00.9; G01; I00-I09; J00-J01; J02.8-J02.9; J03.8-J03.9; J04-J05; J06.0;"
 "J10-J22; L02-L08; A20; A21; A22; A27; A30; A77; A82; A90; A92.3; A95; A98.5; B03; B55; B57.0-B57.2; B65; A91; N39.0;"
 "C00; C43-C44; C22; C16; C18-C21; C01-C06; C09-C10; C12-C14; C32; C15; C33-C34; C50; C53; C62; C73; C81; C91; C92;"
 "E01-E05; E10-E14; E66; F10; K29.2; I42.6; K86.0; K70; G40-G41; I10-I13; I20-I25; I70; I50; I60-I69; J40-J47; J81; K35;"
 "K25-K28; J60-J70; K40-K46; K56; K80-K83; N18;"
 "O00-O99;"
 "V01-V99; W00-W19; W65-W74; X00-X09; X40-X49; X60-X84; X85-Y09; Y10-Y34; Y35-Y36; Y60-Y69; Y83-Y84; Y70-Y82;"
 "W20-W49; W50-W64; W75-W84; W85-W99; X10-X19; X20-X29; X30-X39; X58-X59; Y40-Y59")
EVIT_5_74_EXCL = "O27-O28"

DCNT = "I00-I99; C00-C97; J30-J98; E10-E14"
MATERNA_O = "O00-O99"
MATERNA_O_EXCL = "O96-O97"
MATERNA_OUTRAS = "A34; D39.2; E23.0; F53; M83.0; B20-B24"
ATT = "V01-V89"
ESCLARECER = "Y10-Y34"

def idade_anos(idade):
    """Converte IDADE do SIM (3 dígitos) em anos (float aproximado); None se ignorada."""
    s=(idade or '').strip()
    if len(s)!=3 or not s.isdigit(): return None
    u,v=int(s[0]),int(s[1:])
    if u in (0,1): return 0.0
    if u==2: return 0.0 if v<365 else v/365
    if u==3: return v/12
    if u==4: return float(v)
    if u==5: return 100.0+v
    return None
