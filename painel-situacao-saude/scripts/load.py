from dbfread import DBF
import pandas as pd
def load(f):
    return pd.DataFrame(iter(DBF(f,encoding='latin1',char_decode_errors='replace')))
