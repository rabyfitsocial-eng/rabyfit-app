# Körperkarte: ruhige Haltung von vorn oder hinten, einmal normal und einmal mit allen Muskeln farbig, dazu die Muskelgruppe je Bildpunkt
KG=['neck','deltoids','pectorals','biceps','triceps','abdominals','trapezius_rhomboids','latissimus','erector_spinae','hip_flexors','gluteals','quadriceps','hamstrings','calves']
def karte(out,w,h):
    back=C.y>0; body.data.vertices.foreach_set('co',PH.astype(np.float32).ravel()); body.data.update()
    own2=own.copy(); P=PH; ax=np.abs(P[:,0]); z=P[:,2]; o=np.array([names[i] if i>=0 else '' for i in own2],object)
    o[o=='infra']='trapezius_rhomboids'; o[o=='obliques']='abdominals'
    spine=(NB[:,1]>0)&(z<1.24)&(z>.98)&(ax<.035+.045*np.clip((1.24-z)/.2,0,1)); o[(o=='erector_spinae')&~spine]='latissimus'; o[spine]='erector_spinae'
    o[(o=='trapezius_rhomboids')&((z>1.47)|(NB[:,1]<-.2))]='neck'
    leg=np.isin(o,['hip_flexors','adductors','quadriceps','abdominals','',]); hipf=(NB[:,1]<-.1)&(z>.80)&(z<.965)&(ax>.035)&(ax<.17)&(armw==0); o[hipf&leg]='hip_flexors'; o[(o=='hip_flexors')&~hipf]='quadriceps'
    bk_=NB[:,1]>0; o[bk_&(armw==0)&(z>.815)&(z<1.03)&(ax<.20)&np.isin(o,['hamstrings','latissimus','quadriceps','adductors','hip_flexors',''])]='gluteals'; o[bk_&(z>.815)&(z<.98)&(armw==0)&(o=='erector_spinae')]='gluteals'
    o[(z<.52)&np.isin(o,['quadriceps','hamstrings'])]=''; o[(np.abs(armw)>.3)&np.isin(o,['quadriceps','hamstrings','gluteals','latissimus','abdominals','hip_flexors'])]=''
    nk=(z>1.47)&(z<1.575)&(ax<.10)&~((NB[:,1]<-.1)&(z>1.545)); o[nk]='neck'
    if not back: o[(o=='calves')&(NB[:,1]<-.5)]=''
    o[~np.isin(o,KG)]=''; g=np.array([KG.index(x) if x in KG else -1 for x in o])
    S=np.stack([smooth(g==i,24) for i in range(-1,len(KG))],1); g=S.argmax(1)-1; g[(keep<.4)&(g!=0)]=-1
    b_=BVHTree.FromPolygons(P.tolist(),QB.tolist()); W,H=w*2,h*2; hs=A.ortho; ws=hs*w/h; im=np.full((H,W),255,np.uint8); f3=(aim-C).normalized()
    for yy in range(H):
        zz_=C.z+hs*(.5-(yy+.5)/H)
        for xx in range(W):
            r=b_.ray_cast(Vector((C.x,C.y,zz_))+sd*(ws*((xx+.5)/W-.5)),f3)
            if r[0] is None: continue
            q=QB[r[2]]; n=np.argmin(((P[q]-np.array(r[0]))**2).sum(1)); i=g[q[n]]; im[yy,xx]=i if i>=0 else 254
    np.save(out+'.npy',im); json.dump(KG,open(out+'.json','w'))
    for hot_,fn in((0,out),(1,out[:-4]+'_farbig.png')):
        a_=(np.clip(1-S[:,0]*1.0,0,1) if hot_ else np.zeros(len(P)))*np.maximum(keep,S[:,1]); me.attributes['aktiv'].data.foreach_set('value',a_.astype(np.float32)); [(h_.attributes['aktiv'].data.foreach_set('value',(np.ones(len(u_))*hot_*.8).astype(np.float32)),h_.update()) for h_,u_ in KLEIDER]; body.data.update()
        sc.render.resolution_x=w; sc.render.resolution_y=h; sc.render.filepath=fn; bpy.ops.render.render(write_still=True)
