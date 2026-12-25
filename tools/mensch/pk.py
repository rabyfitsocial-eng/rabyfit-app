import gzip,json,os,struct,numpy as np
A=os.path.join(os.environ['MENSCH_DATEN'],'')  # Ordner package/assets aus dem npm-Paket ara3d-data
def pack(f):
    b=gzip.open(A+f).read(); n=struct.unpack('<I',b[4:8])[0]; h=json.loads(b[8:8+n]); o=8+n
    if o%4: o+=4-o%4
    T={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2','Int16Array':'<i2','Int32Array':'<i4','Int8Array':'i1'}
    return h['meta'],{a['name']:np.frombuffer(b,T[a['type']],a['length'],o+a['offset']) for a in h['arrays']}
