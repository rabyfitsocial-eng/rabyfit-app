"""Anatomie-Figur für RABYFIT im Look "Bronze".
Geometrie: BodyParts3D, © The Database Center for Life Science, CC BY 4.0 (npm @dagno/anatomy-model).
Geändert: Materialien, Faserzeichnung, Sehnen; der breite Rückenmuskel fehlt im Datensatz und ist hier selbst gebaut.
Braucht Blender als Python-Modul (pip install bpy). Alle Aufrufe stehen in README.md."""
import argparse
import json,gzip,sys,math,re
import numpy as np, bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ap=argparse.ArgumentParser(); ap.add_argument('--cam',default='0.9,3.2,1.3'); ap.add_argument('--aim',default='0,0,1.25'); ap.add_argument('--lens',type=float,default=70)
ap.add_argument('--ortho',type=float,default=0); ap.add_argument('--w',type=int,default=700); ap.add_argument('--h',type=int,default=900); ap.add_argument('--samples',type=int,default=24)
ap.add_argument('--out',required=True); ap.add_argument('--model',required=True,help='Ordner model/ aus dem npm-Paket @dagno/anatomy-model'); ap.add_argument('--ids',action='store_true'); ap.add_argument('--bewegung',help='Skript bewegung.py statt eines Einzelbilds'); ap.add_argument('--light',default='back')
A=ap.parse_args()
M=A.model.rstrip('/')+'/'
d=json.load(open(M+'atlas.json')); ch=[gzip.open(M+c['gzip']).read() for c in d['chunks']]
def geo(p):
    b=ch[p['chunk']]; n=p['vertexCount']
    v=np.frombuffer(b,'<f4',n*3,p['positions']).reshape(-1,3).astype(float)
    i=np.frombuffer(b,'<u4',p['indexCount'],p['indices']).reshape(-1,3).astype(int)
    return np.stack([v[:,0],-v[:,2],v[:,1]],1),i     # Z oben, Blick nach -Y
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
MUSC=re.compile(r'fibularis|tibialis')
SHEET=re.compile(r'oblique$|trapezius|pectoralis|serratus|latissimus|gluteus|deltoid|platysma|infraspin|rhomboid|teres|supraspin|intercost|diaphragm|transversus|splenius|levator|subscap|quadratus|iliacus',re.I)
SKIP=re.compile(r'papillary|cricothyr|aryten|vocal|sphincter|coccygeus|puborect|perineal|uvular|palatin|genio|hyogl|rectus$|superior oblique$|inferior oblique$|Diaphragm|innermost|tooth|Check lig|Trochlea|larynx|epiglott|levator palp|platysma',re.I)
parts=[]
for p in d['parts']:
    s,n=p['system'],p['name']
    if s not in('muscular','skeletal','connective') or SKIP.search(n): continue
    kind='mus' if (s=='muscular' or MUSC.search(n)) else ('ten' if s=='connective' or 'iliotibial' in n else 'bone')
    v,f=geo(p); parts.append([n,kind,v,f])
def weld(v,f):                                       # doppelte Punkte an Nähten verschmelzen
    _,i,inv=np.unique(np.round(v,5),axis=0,return_index=True,return_inverse=True); f=inv.ravel()[f]; return v[i],f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
skin=weld(*[geo(p) for p in d['parts'] if p['name']=='Skin'][0])
ears=[(p['name'],*geo(p)) for p in d['parts'] if 'xternal ear' in p['name']]
def side(v): return 1 if v[:,0].mean()>0 else -1
def find(rx): return [q for q in parts if re.search(rx,q[0],re.I)]
# ---------- breiter Rückenmuskel ----------
V=[];F=[];o=0
for n,k,v,f in parts:
    if re.search(r'trapez|brachi|deltoid|humer|radi|ulna|carpi|digit|pollic|phalan|meta',n,re.I) and not 'costo' in n: continue
    V.append(v);F.append(f+o);o+=len(v)
bvh=BVHTree.FromPolygons(np.concatenate(V).tolist(),np.concatenate(F).tolist())
def env(th,z):
    c=Vector((0,-.01,z)); dr=Vector((math.sin(th),math.cos(th),0)); h=bvh.ray_cast(c+dr*.5,-dr)
    return (h[0]-c).length if h[0] else np.nan
for sg in(1,-1):
    hum=[q for q in find(r'humerus') if side(q[2])==sg][0][2]; zt=hum[:,2].max()
    sc_=[q for q in find(r'scapula$') if side(q[2])==sg][0][2]; zi=sc_[:,2].min()
    ins=hum[(hum[:,2]<zt-.045)&(hum[:,2]>zt-.075)].mean(0)+np.array([-sg*.012,-.004,0])
    il=[q for q in find(r'hip bone') if side(q[2])==sg][0][2]; zc=il[:,2].max()
    nu,nv=44,60; G=np.zeros((nv,nu,3)); R=np.zeros((nv,nu)); TH=np.zeros((nv,nu)); Z=np.zeros((nv,nu))
    for a in range(nv):
        t=a/(nv-1)
        z0=(zi+.035)*(1-t)+(zc-.105)*t; 
        thm=.0
        for b in range(nu):
            u=b/(nu-1)
            thx=(1.18+.30*t)*u**(1.0)                      # Winkel um den Rumpf nach außen
            ztop=zt-.085-.05*t*0
            zz=z0+(ztop-z0)*(u**(1.35+1.5*t))
            TH[a,b]=thm+thx; Z[a,b]=zz; R[a,b]=env(TH[a,b],zz)
    m=np.nanmedian(R); R=np.where(np.isnan(R),m,R)
    for _ in range(2): R[1:-1,1:-1]=np.maximum(R[1:-1,1:-1],(R[:-2,1:-1]+R[2:,1:-1]+R[1:-1,:-2]+R[1:-1,2:])/4)
    for _ in range(6):
        Q=np.pad(R,1,mode='edge'); R=(Q[1:-1,1:-1]*2+Q[:-2,1:-1]+Q[2:,1:-1]+Q[1:-1,:-2]+Q[1:-1,2:])/6
    u=np.linspace(0,1,nu)[None]; t=np.linspace(0,1,nv)[:,None]
    edge=np.minimum(1,np.minimum(t,1-t)*9)**.5*np.minimum(1,u*6)**.5
    r=R+.0005+.007*np.clip(1-u/.10,0,1)*np.clip((t-.25)/.2,0,1)+edge*(.0015+.0085*np.sin(np.pi*np.clip((u-.2)/.8,0,1))**.8)
    G=np.stack([sg*np.sin(TH)*r,np.cos(TH)*r-.01,Z],2)
    k=np.clip((u-.72)/.28,0,1); k=k*k*(3-2*k)              # Ansatz am Oberarm
    tgt=ins[None,None]+np.stack([0*t,.006-.012*t,.012-.03*t],2)
    G=G*(1-k[...,None])+tgt*k[...,None]
    base=np.stack([sg*np.sin(TH)*(R-.004),np.cos(TH)*(R-.004)-.01,Z],2)*(1-k[...,None])+tgt*k[...,None]
    I=np.arange(nv*nu).reshape(nv,nu); q=np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:],I[:-1,1:]],2).reshape(-1,4)
    f=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); 
    if sg<0: f=f[:,::-1]
    uu=np.broadcast_to(u,(nv,nu)).ravel(); tt=np.broadcast_to(t,(nv,nu)).ravel()
    parts.append([('Left' if sg>0 else 'Right')+' latissimus dorsi','mus',G.reshape(-1,3),f,dict(fib=np.stack([tt*170,uu*2.5,0*uu],1),ten=np.clip((.05+.33*np.clip(tt,0,1)**1.3-uu)/.035,0,1))])
# ---------- Faserkoordinaten + Sehnen ----------
AIM={'trapezius':None}
def attrs(n,v):
    c=v.mean(0); s=side(v); hum=[q for q in find(r'humerus') if side(q[2])==s][0][2]; zt=hum[:,2].max()
    P=v-c; w,E=np.linalg.eigh(P.T@P); ax=E[:,2]; ten=np.zeros(len(v)); conv=None
    if re.search('pectoralis major',n,re.I): conv=hum[(hum[:,2]<zt-.05)&(hum[:,2]>zt-.09)].mean(0)+[s*.03,0,0]
    elif re.search('deltoid',n,re.I): conv=np.array([hum[:,0].mean(),hum[:,1].mean(),zt-.17])
    elif re.search('trapezius',n,re.I): conv=np.array([s*.17,.03,zt+.012])
    elif re.search('external oblique',n,re.I): ax=np.array([-s*.62,-.15,-.75]); ax/=np.linalg.norm(ax)
    elif re.search('infraspin|teres',n,re.I): conv=np.array([hum[:,0].mean(),hum[:,1].mean()+.02,zt-.02])
    elif re.search('gluteus maximus',n,re.I): ax=np.array([s*.72,-.1,-.68]); ax/=np.linalg.norm(ax)
    elif re.search('gluteus med',n,re.I): conv=np.array([s*.17,0,.86])
    if conv is not None:
        D=v-conv; L=np.linalg.norm(D,axis=1); fib=np.concatenate([D/np.maximum(L,.02)[:,None]*np.percentile(L,60)*800],1); al=L
    else:
        al=P@ax; fib=(P-np.outer(al,ax))*800
    fib=fib+np.outer(al,[3,2,1])*8
    if re.search('oblique',n,re.I):                       # Sehnenplatte vorn
        xa=np.abs(v[:,0]); zt_=zt-.0; h=(v[:,2]-.90)/.40; wd=.030+.040*np.clip(h*2.2,0,1); fr=(v[:,1]<-.02)
        inn=np.clip((wd-xa)/.006,0,1)*fr
        ln=lambda x,w: np.clip(1-np.abs(x)/w,0,1)
        semi=ln(xa-wd-.005,.010); cross=sum(ln(v[:,2]-z_-.06*xa*(1 if i else -1),.0065) for i,z_ in enumerate((1.055,1.115,1.175)))*inn
        low=np.clip((.97-v[:,2]-.35*xa)/.03,0,1)*fr*.5
        ten=np.clip(semi*fr+cross+low,0,1)*.85
        fib=fib*(1-inn[:,None])+np.stack([v[:,0]*900,v[:,1]*300,v[:,2]*30],1)*inn[:,None]
    elif re.search('trapezius',n,re.I): ten=np.clip((.016-np.abs(v[:,0]))/.012,0,1)*.8
    elif re.search('gluteus max',n,re.I): ten=np.clip((.02-np.abs(v[:,0]))/.01,0,1)
    elif not SHEET.search(n):
        a=P@ax; lo,hi=np.percentile(a,[.5,99.5]); x=np.clip((a-lo)/(hi-lo),0,1); bn=np.minimum((x*24).astype(int),23)
        cen=np.array([v[bn==i].mean(0) if (bn==i).any() else [np.nan]*3 for i in range(24)]); rad=np.array([np.sqrt(((v[bn==i]-cen[i])**2).sum(1).mean()) if (bn==i).sum()>2 else np.nan for i in range(24)])
        rad=np.interp(np.arange(24),np.where(~np.isnan(rad))[0],rad[~np.isnan(rad)]); rr=np.interp(x*24-.5,np.arange(24),rad)/np.percentile(rad,92)
        ten=np.clip((.50-rr)/.16,0,1)
        if hi-lo<.05: ten*=0
    return fib,ten
# ---------- Materialien ----------
def shader(name,kind):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; b=N['Principled BSDF']
    def A_(n):
        a=N.new('ShaderNodeAttribute'); a.attribute_name=n; return a
    def ramp(src,pts):
        r=N.new('ShaderNodeValToRGB'); L.new(src,r.inputs[0]); e=r.color_ramp.elements
        while len(e)<len(pts): e.new(.5)
        for x,(q,c) in zip(e,pts): x.position=q; x.color=(*c,1)
        return r.outputs[0]
    def mix(f,a,c,mode='MIX'):
        x=N.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type=mode
        for s_,v in((x.inputs[0],f),(x.inputs[6],a),(x.inputs[7],c)):
            if hasattr(v,'node'): L.new(v,s_)
            elif isinstance(v,tuple): s_.default_value=(*v,1)
            else: s_.default_value=v
        return x.outputs[2]
    def noise(vec,sc_,det=3):
        t=N.new('ShaderNodeTexNoise'); L.new(vec,t.inputs['Vector']); t.inputs['Scale'].default_value=sc_; t.inputs['Detail'].default_value=det; return t.outputs[0]
    TEN=(.60,.47,.33); 
    if kind=='bone':
        g=N.new('ShaderNodeTexCoord').outputs['Object']; L.new(ramp(noise(g,60),[(.3,(.40,.30,.20)),(.7,(.62,.50,.36))]),b.inputs['Base Color']); b.inputs['Roughness'].default_value=.5
    else:
        fib=A_('fib').outputs['Vector']; f1=noise(fib,.30,2); f2=noise(fib,.075,2)
        mus=ramp(f1,[(.30,(.085,.012,.007)),(.5,(.235,.045,.022)),(.72,(.43,.125,.062))])
        mus=mix(.45,mus,ramp(f2,[(.3,(.30,.22,.2)),(.7,(1,1,1))]),'MULTIPLY')
        tn=ramp(f1,[(.3,(.36,.25,.16)),(.7,TEN)])
        if kind=='ten': col=tn
        else: col=mix(A_('ten').outputs['Fac'],mus,tn)
        if A.bewegung and kind=='mus':                     # Hauptmuskeln leuchten, der Rest tritt zurück
            fk=A_('fok').outputs['Fac']; col=mix(fk,mix(1.0,col,(.62,.55,.52),'MULTIPLY'),mix(1.0,col,(1.75,1.25,1.05),'MULTIPLY'))
        L.new(col,b.inputs['Base Color'])
        bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=.0012; L.new(f1,bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
        b.inputs['Roughness'].default_value=.47; b.inputs['Specular IOR Level'].default_value=.45
        b.inputs['Coat Weight'].default_value=.06; b.inputs['Coat Roughness'].default_value=.3
    return m
MT={k:shader(k,k) for k in('mus','ten','bone')}
BIG=[(r'deltoid',.006),(r'pectoralis major',.006),(r'trapez',.002),(r'triceps|biceps brachii|brachialis',.0055),(r'brachioradialis|carpi radialis',.0025),(r'latissimus',.0),(r'gluteus max',.004),(r'vastus|rectus femoris|biceps femoris|semitend|semimem',.005),(r'gastrocn',.005),(r'infraspin|teres m',.003)]
def add(n,kind,v,f,ex=None):
    me=bpy.data.meshes.new(n); me.from_pydata(v.tolist(),[],f.tolist()); me.polygons.foreach_set('use_smooth',[True]*len(f)); me.materials.append(MT[kind])
    if kind!='bone':
        fib,ten=(ex['fib'],ex['ten']) if ex else attrs(n,v)
        for rx,am in BIG:
            if am and re.search(rx,n,re.I):
                nn=np.zeros(len(v)*3); me.vertices.foreach_get('normal',nn); nn=nn.reshape(-1,3)
                _,inv=np.unique(np.round(v,5),axis=0,return_inverse=True); inv=inv.ravel(); K=inv.max()+1; W_=np.zeros((K,3)); np.add.at(W_,inv,nn); ed=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); ed=inv[ed]
                am_=np.zeros(K); np.maximum.at(am_,inv,np.clip(ten,0,1)); W_/=np.maximum(np.linalg.norm(W_,axis=1),1e-9)[:,None]
                for _ in range(8):
                    X=W_.copy(); np.add.at(X,ed[:,0],W_[ed[:,1]]); np.add.at(X,ed[:,1],W_[ed[:,0]]); W_=X/np.maximum(np.linalg.norm(X,axis=1),1e-9)[:,None]
                    y=am_.copy(); c_=np.ones(K); np.add.at(y,ed[:,0],am_[ed[:,1]]); np.add.at(c_,ed[:,0],1); am_=y/c_
                nn=W_[inv]; v2=v+nn*(am*(1-am_[inv]))[:,None]; me.vertices.foreach_set('co',v2.astype(np.float32).ravel()); me.update(); break
        a=me.attributes.new('fib','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',np.asarray(fib,np.float32).ravel())
        a=me.attributes.new('ten','FLOAT','POINT'); a.data.foreach_set('value',np.asarray(ten,np.float32))
    ob=bpy.data.objects.new(n,me); sc.collection.objects.link(ob); return ob
HEAD=re.compile(r'frontal bone|parietal|occipital|temporal bone|mandible|maxilla|nasal|zygom|lacrim|sphenoid|ethmoid|vomer|palatine|gingiva|incisor|canine|molar|concha',re.I)
objs=[]
for q in parts:
    if HEAD.search(q[0]) or re.search(r'phalan|metacarp|metatars|cuneif|cuboid|navicul|of toe|big toe',q[0],re.I) or (q[1]=='bone' and q[2][:,2].min()>1.53): continue
    objs.append(add(*q))
# ---------- Haut an Kopf, Händen und Füßen ----------
def skin_mat(name,col,rough=.55,bump=.0003,hair=False):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; b=N['Principled BSDF']
    g=N.new('ShaderNodeTexCoord').outputs['Object']; t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=35; t.inputs['Detail'].default_value=4; L.new(g,t.inputs['Vector'])
    r=N.new('ShaderNodeValToRGB'); L.new(t.outputs[0],r.inputs[0]); e=r.color_ramp.elements; e[0].position=.3; e[1].position=.7
    e[0].color=(*[x*.82 for x in col],1); e[1].color=(*[min(1,x*1.12) for x in col],1); src=r.outputs[0]
    if hair:                                           # kurz geschorenes Haar, als Maske auf der Kopfhaut
        a=N.new('ShaderNodeAttribute'); a.attribute_name='haar'; h=N.new('ShaderNodeTexNoise'); h.inputs['Scale'].default_value=700; L.new(g,h.inputs['Vector'])
        ad=N.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; L.new(h.outputs[0],ad.inputs[0]); ad.inputs[1].default_value=.9; ad.inputs[2].default_value=-.45
        su=N.new('ShaderNodeMath'); L.new(a.outputs['Fac'],su.inputs[0]); L.new(ad.outputs[0],su.inputs[1])
        mr=N.new('ShaderNodeMapRange'); L.new(su.outputs[0],mr.inputs[0]); mr.inputs[1].default_value=.3; mr.inputs[2].default_value=.75; mr.inputs[4].default_value=.93
        x=N.new('ShaderNodeMix'); x.data_type='RGBA'; L.new(mr.outputs[0],x.inputs[0]); L.new(src,x.inputs[6]); x.inputs[7].default_value=(.012,.008,.006,1); src=x.outputs[2]
        ro=N.new('ShaderNodeMapRange'); L.new(mr.outputs[0],ro.inputs[0]); ro.inputs[3].default_value=rough; ro.inputs[4].default_value=.85; L.new(ro.outputs[0],b.inputs['Roughness']); so=N.new('ShaderNodeMapRange'); L.new(mr.outputs[0],so.inputs[0]); so.inputs[3].default_value=.4; so.inputs[4].default_value=.06; L.new(so.outputs[0],b.inputs['Specular IOR Level'])
    L.new(src,b.inputs['Base Color'])
    p=N.new('ShaderNodeTexNoise'); p.inputs['Scale'].default_value=900; L.new(g,p.inputs['Vector']); bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.35; bp.inputs['Distance'].default_value=bump; L.new(p.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
    b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=.4; b.inputs['Subsurface Weight'].default_value=.12; b.inputs['Subsurface Radius'].default_value=(.010,.004,.002); b.inputs['Subsurface Scale'].default_value=1
    return m
TONE=(.205,.092,.048); SKIN=skin_mat('haut',TONE); HEADSKIN=skin_mat('kopfhaut',TONE,hair=True); LIPS=skin_mat('lippen',(.17,.060,.042),.45); HAIR=skin_mat('haar',(.018,.011,.008),.75,.001)
def plain(n,v,f,m):
    me=bpy.data.meshes.new(n); me.from_pydata(v.tolist(),[],f.tolist()); me.polygons.foreach_set('use_smooth',[True]*len(f)); me.materials.append(m); ob=bpy.data.objects.new(n,me); sc.collection.objects.link(ob); objs.append(ob); return ob
def normals(v,f):
    a=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); n=np.zeros_like(v)
    for k in range(3): np.add.at(n,f[:,k],a)
    return n/np.maximum(np.linalg.norm(n,axis=1),1e-12)[:,None]
V=[];F=[];o=0
for ob in objs:                                        # Muskeloberfläche, an die sich der Hautrand anlegt
    me=ob.data; v=np.zeros(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',v); f=np.zeros(len(me.polygons)*3,np.int32); me.polygons.foreach_get('vertices',f); V.append(v.reshape(-1,3)); F.append(f.reshape(-1,3)+o); o+=len(v)//3
hull=BVHTree.FromPolygons(np.concatenate(V).tolist(),np.concatenate(F).tolist())
def skin_piece(n,dist,extra=()):
    """dist: Abstand zur Schnittkante in Metern, größer als 0 bleibt stehen. Am Rand taucht die Haut unter die Muskeln."""
    v,f=skin; ff=f[(dist>0)[f].all(1)]; u=np.unique(ff); mp=-np.ones(len(v),int); mp[u]=np.arange(len(u)); hv=v[u]; hf=mp[ff]
    w=np.clip(1-dist[u]/.035,0,1); w=w*w*(3-2*w); nn=normals(v,f)[u]
    if nn[hv[:,2].argmax()][2]<0: nn=-nn
    near=np.array([hull.find_nearest(Vector(x))[0][:] for x in hv]); hv=hv+(near-nn*.004-hv)*w[:,None]
    for ev,ef in extra: hf=np.concatenate([hf,ef+len(hv)]); hv=np.concatenate([hv,ev])
    return plain(n,hv,hf,SKIN)
v=skin[0]; zj=[q for q in parts if re.search('mandible',q[0],re.I)][0][2][:,2].min()
hd=skin_piece('Haut Kopf',v[:,2]-(zj-.012+np.clip((v[:,1]+.02)/.10,0,1)*.030),[(ev,ef) for _,ev,ef in ears])
hd.data.materials.clear(); hd.data.materials.append(HEADSKIN)
hx=[geo(p) for p in d['parts'] if p['name']=='Hair of head'][0]; hb=BVHTree.FromPolygons(hx[0].tolist(),hx[1].tolist()); hc=np.zeros(len(hd.data.vertices)*3,np.float32); hd.data.vertices.foreach_get('co',hc); hc=hc.reshape(-1,3)
hm=np.array([1.0 if hb.find_nearest(Vector(x))[3]<.0095 else 0. for x in hc]); hm[-sum(len(ev) for _,ev,_ in ears):]=0
hf_=np.zeros(len(hd.data.polygons)*3,np.int32); hd.data.polygons.foreach_get('vertices',hf_); hf_=hf_.reshape(-1,3)
for _ in range(2):
    y=hm.copy(); c_=np.ones(len(hm))
    for a_,b_ in((0,1),(1,2),(2,0),(1,0),(2,1),(0,2)): np.add.at(y,hf_[:,a_],hm[hf_[:,b_]]); np.add.at(c_,hf_[:,a_],1)
    hm=y/c_
at_=hd.data.attributes.new('haar','FLOAT','POINT'); at_.data.foreach_set('value',hm.astype(np.float32))
skin_piece('Haut Füße',.150-v[:,2])
JOINT={}
for sg in(1,-1):
    g=lambda rx:[q for q in parts if re.search(rx,q[0],re.I) and side(q[2])==sg][0][2]
    ra,ul,hu=g('radius$'),g('ulna$'),g('humerus$')
    end=lambda q,e:q[(q[:,2]<q[:,2].min()+.012) if e else (q[:,2]>q[:,2].max()-.012)].mean(0)
    W=(end(ra,1)+end(ul,1))/2; E_=(hu[hu[:,2]<hu[:,2].min()+.02].mean(0)); ax=(W-E_)/np.linalg.norm(W-E_)
    JOINT[sg]=dict(W=W,E=E_); dd=(v-W)@ax+.030; dd[(v[:,0]*sg<.18)|(v[:,2]>1.05)]=-1; skin_piece('Haut Hand',dd)
for p in d['parts']:
    if p['name']=='Lip': plain('Lippe',*geo(p),LIPS)
    elif p['name']=='Eyebrow': plain(p['name'],*geo(p),HAIR)
    elif p['system']=='sensory' and re.search('sclera|iris',p['name'],re.I):
        plain('Auge',*geo(p),skin_mat('auge',(.30,.26,.22) if 'cler' in p['name'] else (.03,.014,.008),.15,0))
# ---------- Kamera, Licht ----------
C=Vector([float(x) for x in A.cam.split(',')]); aim=Vector([float(x) for x in A.aim.split(',')])
cd=bpy.data.cameras.new('c'); cd.lens=A.lens; cd.sensor_fit='VERTICAL'; cd.sensor_height=24
if A.ortho: cd.type='ORTHO'; cd.ortho_scale=A.ortho
cam=bpy.data.objects.new('c',cd); sc.collection.objects.link(cam); sc.camera=cam; cam.location=C; cam.rotation_euler=(aim-C).to_track_quat('-Z','Y').to_euler()
f_=(aim-C); f_.z=0; f_.normalize(); sd=f_.cross(Vector((0,0,1)))
def rel(s,b,h): return Vector((0,0,h))+sd*s+f_*b
def area(loc,e,col,size,tg=(0,0,1.0)):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.color=col; l.size=size; o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(tg)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
if A.light=='map': area(rel(-1.6,-2.6,2.6),200,(1,.93,.84),1.6,(0,0,.9)); area(rel(2.4,-1.2,1.4),80,(1,.8,.62),1.4,(0,0,.8)); area(rel(-2,1.8,1.6),90,(1,.8,.6),1,(0,0,.9)); area(rel(2,1.8,1.6),90,(1,.8,.6),1,(0,0,.9))
else: area(rel(-2.3,-.6,2.7),210,(1,.90,.78),.9); area(rel(2.6,1.3,1.8),230,(1,.68,.44),.7); area(rel(.9,-3,1.9),26,(1,.9,.8),2.2); area(rel(-2.2,1.7,1.5),120,(1,.8,.6),.7)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.02,.014,.01,1); w.node_tree.nodes['Background'].inputs[1].default_value=.7
sc.render.engine='CYCLES'; sc.cycles.samples=A.samples; sc.cycles.use_denoising=True; sc.cycles.max_bounces=3; sc.render.film_transparent=True; sc.view_settings.view_transform='AgX'
sc.render.resolution_x=A.w; sc.render.resolution_y=A.h; sc.render.filepath=A.out
if A.bewegung: exec(open(A.bewegung).read()); sys.exit()
if A.ids:
    # Muskelgruppe je Bildpunkt per Strahl (orthografisch), 2x Überabtastung
    G=[('neck',r'sternocleid|scalen|hyoid|splenius|semispinalis cap'),('deltoids','deltoid'),('pectorals','pectoralis major'),('biceps','biceps brachii|brachialis'),('triceps','triceps brachii'),
    ('abdominals','external oblique|linea alba'),('trapezius_rhomboids','trapez|rhomboid'),('latissimus','latissimus'),('erector_spinae','erector|iliocost|longissimus|spinalis|serratus posterior inf'),
    ('hip_flexors','iliacus|psoas|pectineus|tensor fasc|sartorius'),('gluteals','gluteus'),('quadriceps','vastus|rectus femoris'),('hamstrings','biceps femoris|semitend|semimem'),('calves','gastrocn|soleus')]
    names=[g for g,_ in G]; V=[];F=[];own=[];o=0; back=C.y>0
    for ob in objs:
        me=ob.data; v=np.zeros(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); f=np.zeros(len(me.polygons)*3,np.int32); me.polygons.foreach_get('vertices',f)
        g=next((i for i,(_,rx) in enumerate(G) if re.search(rx,ob.name,re.I)),-1); V.append(v);F.append(f.reshape(-1,3)+o);own+= [g]*(len(f)//3);o+=len(v)
    b=BVHTree.FromPolygons(np.concatenate(V).tolist(),np.concatenate(F).tolist())
    W,H=A.w*2,A.h*2; hs=A.ortho; ws=hs*A.w/A.h; im=np.full((H,W),255,np.uint8); f3=(aim-C).normalized()
    for y in range(H):
        z=C.z+hs*(.5-(y+.5)/H)
        for x in range(W):
            p=Vector((C.x,C.y,z))+sd*(ws*((x+.5)/W-.5)); h=b.ray_cast(p,f3)
            if h[0] is None: continue
            g=own[h[2]]; q=h[0]; n=names[g] if g>=0 else ''
            if n=='trapezius_rhomboids' and (q.z>1.47 or not back): n='neck'
            if n in('latissimus','erector_spinae') and back and q.z<1.24 and abs(q.x)<.035+.045*min(1,max(0,(1.24-q.z)/.2)): n='erector_spinae'
            elif n=='erector_spinae': n='latissimus'
            if n=='hip_flexors' and q.z<.74: n=''
            im[y,x]=names.index(n) if n else 254
    np.save(A.out+'.npy',im); json.dump(names,open(A.out+'.json','w'))
bpy.ops.render.render(write_still=True)
