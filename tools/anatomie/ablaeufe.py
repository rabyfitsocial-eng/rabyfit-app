from gelenke import near
# Übungsabläufe: aus den Winkeln in moves.ts werden Körperhaltungen. Teil von bewegung.py.
HAND_W = {'pushup': .27, 'pullup': .27, 'back_squat': .33, 'bench': .29, 'db_bench': .27, 'ohp': .24, 'db_ohp': .25}
FOKUS = {
    'quadriceps': 'vastus|rectus femoris', 'hamstrings': 'biceps femoris|semitend|semimem', 'gluteals': 'gluteus', 'calves': 'gastroc|soleus', 'pectorals': 'pectoralis major',
    'deltoids': 'deltoid', 'latissimus': 'latissimus|teres major', 'trapezius_rhomboids': 'trapez|rhomboid|infraspin', 'abdominals': 'external oblique', 'biceps': 'biceps brachii|brachialis',
    'triceps': 'triceps brachii', 'hip_flexors': 'iliacus|psoas|rectus femoris|sartorius|tensor', 'erector_spinae': 'spinalis|longissimus|iliocost', 'spine_mobility': 'trapez|latissimus', 'hip_mobility': 'gluteus|adductor'}
def focus_of(m):
    ids = m['mus'].get(m['mid'], [])
    if not ids or 'full_body' in ids: return None        # ganzer Körper: alles gleich betont
    return '|'.join(FOKUS.get(i, 'NIX') for i in ids)

def lerp_pose(m, t):
    D = {'twist': lambda p: 0, 'curve': lambda p: 0, 'abd1': lambda p: p.get('abd', 8), 'abd2': lambda p: p.get('abd', 8), 'neck': lambda p: p['torso'], 'foot': lambda p: 90, 'thigh2': lambda p: p['thigh'] + 180, 'shin2': lambda p: p['shin'] + 180, 'upperArm2': lambda p: p['upperArm'], 'forearm2': lambda p: p['forearm'],
         'foot2': lambda p: p['shin2'] - 90 if 'shin2' in p else p.get('foot', 90)}
    a, b = m['a'], m['b']; out = {}
    for k in set(a) | set(b):
        x = a.get(k, D[k](a) if k in D else b.get(k)); y = b.get(k, D[k](b) if k in D else a.get(k)); out[k] = x + (y - x) * t
    return out

G_ = 196
def P(**o): return dict(dict(ax=100, ay=G_, shin=0, thigh=0, torso=0, upperArm=180, forearm=180), **o)
SITZ = dict(shin=0, thigh=-90)
VIER = dict(ax=54, shin=90, thigh=0, torso=82, neck=70, foot=250, toes=0, upperArm=180, forearm=180, boden=1)
# Eigene Haltungen, wo das gemeinsame Bewegungsmuster aus moves.ts nicht zur Übung passt.
# boden = Hände flach auf den Boden, griff = Name eines Handziels (siehe ZIEL)
EIGEN = {
    'bw_squat': dict(a=P(upperArm=174, forearm=172, pron=80), b=P(shin=32, thigh=-80, torso=38, neck=18, upperArm=92, forearm=90, pron=150)),
    'deadlift': dict(a=P(ax=110, pron=140), b=P(ax=110, shin=20, thigh=-74, torso=60, neck=36, upperArm=180, forearm=180, pron=140)),
    'walking_lunge': dict(a=P(ax=120, thigh=-8, thigh2=200, shin2=200, foot2=110, upperArm=180, forearm=176, pron=75), b=P(ax=120, shin=12, thigh=-82, thigh2=175, shin2=285, foot2=150, upperArm=180, forearm=176, pron=75)),
    'back_squat': dict(griff='nacken'), 'goblet_squat': dict(griff='goblet', prop='goblet'),
    'leg_press': dict(a=P(px=60, torso=-45, thigh=-130, shin=-130, foot=-40, upperArm=165, forearm=140, neck=-25), b=P(px=60, torso=-45, thigh=-172, shin=-100, foot=-40, upperArm=165, forearm=140, neck=-25), prop='presse'),
    'glute_bridge': dict(),
    'glute_bridge_single': dict(a=P(ax=150, shin=-25, thigh=-137, torso=-90, neck=-90, upperArm=88, forearm=88, thigh2=47, shin2=47, foot2=-35), b=P(ax=150, shin=-14, thigh=-110, torso=-110, neck=-90, upperArm=88, forearm=88, thigh2=68, shin2=68, foot2=-15)),
    'hip_thrust': dict(a=P(ax=150, shin=-14, thigh=-122, torso=-52, neck=-30, upperArm=150, forearm=95), b=P(ax=150, shin=0, thigh=-90, torso=-88, neck=-65, upperArm=115, forearm=80), griff='huefte', prop='huefte'),
    'kb_swing': dict(a=P(shin=12, thigh=-30, torso=62, neck=35, upperArm=203, forearm=205, abd=-4), b=P(upperArm=95, forearm=93, abd=-4), prop='kb'),
    'split_squat': dict(a=P(ax=120, shin=11, thigh=-32, torso=4, thigh2=200, shin2=268, foot2=255), b=P(ax=120, shin=10, thigh=-78, torso=8, thigh2=188, shin2=300, foot2=262), prop='bankhinten', hinten_fest=1),
    'pike_pushup': dict(a=P(ax=40, shin=24, thigh=24, torso=128, neck=138, foot=125), b=P(ax=40, shin=36, thigh=36, torso=140, neck=132, foot=135), boden=.98, prop='none'),
    'row_db': dict(a=P(ax=112, shin=12, thigh=-15, torso=74, neck=60, upperArm=180, forearm=180, upperArm2=165, forearm2=170), b=P(ax=112, shin=12, thigh=-15, torso=74, neck=60, upperArm=238, forearm=170, upperArm2=165, forearm2=170), prop='einehantel'),
    'cable_row': dict(a=P(px=60, thigh=-100, shin=-72, foot=15, torso=14, neck=5, upperArm=105, forearm=98, abd=2), b=P(px=60, thigh=-100, shin=-72, foot=15, torso=-6, neck=0, upperArm=208, forearm=100, abd=8), prop='kabelvorn'),
    'band_row': dict(a=P(shin=8, thigh=-10, torso=4, upperArm=98, forearm=92, abd=2), b=P(shin=8, thigh=-10, torso=0, upperArm=212, forearm=96), prop='bandvorn'),
    'face_pull': dict(a=P(shin=6, thigh=-8, torso=2, upperArm=90, forearm=90), b=P(shin=6, thigh=-8, torso=-2, upperArm=90, forearm=90), griff='gesicht', prop='bandvorn'),
    'lat_pulldown': dict(a=P(px=90, **SITZ, torso=-4), b=P(px=90, **SITZ, torso=-14, neck=0), griff='latzug', prop='latzug'),
    'side_plank': dict(a=P(roll=72, yaw=-90, habd=-5, abd1=8, upperArm=180, forearm=180, abd2=88, upperArm2=180, forearm2=90, foot=110), b=P(roll=76, yaw=-90, habd=-5, abd1=8, abd2=92, upperArm2=180, forearm2=90, foot=110)),
    'back_extension': dict(a=P(px=90, shin=90, thigh=90, foot=235, toes=0, torso=90, neck=88, upperArm=268, forearm=268, pron=150), b=P(px=90, shin=88, thigh=88, foot=235, toes=0, torso=66, neck=64, upperArm=258, forearm=258, pron=150), beckenfest=88),
    'pallof': dict(a=P(shin=8, thigh=-12, torso=3), b=P(shin=8, thigh=-12, torso=3), griff='pallof', prop='bandseite'),
    'russian_twist': dict(a=P(px=80, torso=-38, neck=-15, thigh=-128, shin=-48, foot=65, twist=-38), b=P(px=80, torso=-38, neck=-15, thigh=-128, shin=-48, foot=65, twist=38), griff='ball', prop='ball', hold=False),
    'neck_iso': dict(a=P(neck=-2), b=P(neck=5), griff='stirn', hold=False),
    'dips': dict(a=P(shin=55, thigh=4, torso=6, foot=170, toes=0), b=P(shin=62, thigh=-12, torso=24, neck=12, foot=170, toes=0, upperArm=236, forearm=182), prop='holme'),
    'box_jump': dict(a=P(shin=28, thigh=-65, torso=45, neck=20, upperArm=225, forearm=215), b=P(ax=160, shin=18, thigh=-35, torso=22, neck=10, upperArm=120, forearm=80), prop='kiste'),
    'mb_slam': dict(a=P(torso=-4, upperArm=2, forearm=-6, abd=0, foot=110), b=P(shin=28, thigh=-62, torso=58, neck=45, upperArm=158, forearm=172, abd=0), prop='ball'),
    'mb_chest_throw': dict(a=P(shin=12, thigh=-18, torso=6), b=P(shin=4, thigh=-4, torso=8), griff='stoss', prop='ball'),
    'mb_rot_throw': dict(a=P(shin=18, thigh=-26, torso=14, neck=6, twist=-48, habd=10), b=P(shin=10, thigh=-14, torso=6, twist=42, habd=10), griff='ball', prop='ball'),
    'burpee_iv': dict(a=P(shin=38, thigh=-72, torso=72, neck=50, upperArm=172, forearm=176, foot=118), b=P(torso=0, upperArm=6, forearm=0, foot=150, toes=0)),
    'sprawl_iv': dict(a=P(ax=92, shin=38, thigh=-70, torso=74, neck=50, foot=118), b=P(ax=30, shin=72, thigh=72, torso=74, neck=60, foot=150), boden=1.36),
    'three_point_start': dict(a=P(shin=42, thigh=-58, torso=96, neck=70, foot=112, thigh2=152, shin2=232, foot2=140, upperArm=182, forearm=182, upperArm2=262, forearm2=250), b=P(shin=36, thigh=28, torso=46, neck=25, foot=120, thigh2=105, shin2=205, upperArm=245, forearm=165, upperArm2=130, forearm2=50)),
    'mob_hip_flexor': dict(a=P(ax=125, shin=2, thigh=-88, thigh2=182, shin2=270, foot2=250, toes2=0, upperArm=165, forearm=110), b=P(ax=125, shin=16, thigh=-100, thigh2=206, shin2=270, foot2=250, toes2=0, torso=-4, upperArm=165, forearm=110)),
    'mob_90_90': dict(a=P(px=80, torso=-16, neck=0, thigh=-128, shin=-46, foot=62, upperArm=208, forearm=200, habd1=36, habd2=-30, pron=150), b=P(px=80, torso=-16, neck=0, thigh=-128, shin=-46, foot=62, upperArm=208, forearm=200, habd1=-30, habd2=36, pron=150)),
    'mob_cat_cow': dict(a=P(**dict(VIER, curve=20, neck=48)), b=P(**dict(VIER, curve=-24, neck=135))),
    'mob_t_spine': dict(a=P(**dict(VIER, upperArm=165, forearm=60, abd1=20)), b=P(**dict(VIER, twist=-48, neck=75, upperArm=180, forearm=60, abd1=72)), einhand=1),
    'mob_lunge_rot': dict(a=P(ax=135, shin=4, thigh=-86, thigh2=236, shin2=244, foot2=145, torso=52, neck=42, upperArm=175, forearm=175, upperArm2=178, forearm2=178), b=P(ax=135, shin=4, thigh=-86, thigh2=236, shin2=244, foot2=145, torso=52, neck=42, twist=-55, upperArm=170, forearm=170, abd1=108, upperArm2=178, forearm2=178)),
    'mob_calf': dict(a=P(ax=125, shin=12, thigh=-14, torso=12, thigh2=200, shin2=200, foot2=90, upperArm=82, forearm=62), b=P(ax=125, shin=24, thigh=-26, torso=16, thigh2=207, shin2=209, foot2=90, upperArm=95, forearm=35), prop='wand', griff='wand'),
    'office_shoulders': dict(a=P(px=90, **SITZ, torso=6, neck=4, upperArm=165, forearm=80, abd=10), b=P(px=90, **SITZ, torso=-3, neck=0, upperArm=212, forearm=105, abd=28), prop='stuhl'),
    'office_rotation': dict(a=P(px=90, **SITZ, twist=-36), b=P(px=90, **SITZ, twist=36), griff='kreuz', prop='stuhl'),
    'office_hip_flexor': dict(a=P(ax=125, shin=4, thigh=-8, thigh2=194, shin2=206, foot2=120, upperArm=172, forearm=120), b=P(ax=125, shin=20, thigh=-30, torso=-5, thigh2=207, shin2=222, foot2=132, upperArm=172, forearm=120)),
    'office_calf': dict(a=P(upperArm=150, forearm=92), b=P(ay=186, foot=128, upperArm=154, forearm=98), prop='tisch', griff='tisch'),
    'office_sit_stand': dict(a=P(upperArm=172, forearm=165, pron=80), b=P(shin=8, thigh=-90, torso=25, neck=12, upperArm=102, forearm=94, pron=120), prop='stuhl'), 'bird_dog': dict(a=P(**dict(VIER)), b=P(**dict(VIER, upperArm=78, forearm=78, thigh2=268, shin2=268, foot2=200)), einhand=1),
    'pushup': dict(boden=1, a=dict(ax=30, ay=185, shin=74.5, thigh=74.5, torso=74.5, upperArm=180, forearm=180, hx=148, hy=196, foot=150)), 'pullup': dict(griff='stange'), 'bench': dict(griff='druck'), 'db_bench': dict(griff='druck', prop='dbbank'), 'ohp': dict(griff='kopf'), 'db_ohp': dict(griff='kopf'), 'curl': dict(pron0=1)}

mix2 = lambda a, b, t: a + (b - a) * t
# Handziele: (nach oben, nach vorn entlang des Rumpfs, seitlich, Wunsch-Schulterwinkel, Wunsch-Abspreizung)
ZIEL = {
    'nacken': lambda t: (.075, -.10, .30, 15, 40), 'goblet': lambda t: (-.10, .20, .045, -35, 10), 'huefte': lambda t: (-.50, .13, .27, -15, 15), 'gesicht': lambda t: (mix2(.0, .13, t), mix2(.55, .10, t), mix2(.05, .15, t), -80, mix2(8, 72, t)),
    'latzug': lambda t: (mix2(.52, .02, t), mix2(.06, .15, t), .33, mix2(-150, -40, t), 40), 'pallof': lambda t: (-.10, mix2(.20, .52, t), .03, mix2(-30, -80, t), 10), 'ball': lambda t: (-.16, .36, .11, -45, 10), 'stoss': lambda t: (-.07, mix2(.20, .52, t), .12, mix2(-25, -85, t), 25),
    'stirn': lambda t: (.26, .15, .05, -95, 15), 'kreuz': lambda t: (-.03, .10, -.09, -50, 5), 'kopf': lambda t: (mix2(.03, .55, t), mix2(.14, .03, t), .24, mix2(-45, -170, t), 25)}

def build(m, t):
    mid = m['mid']; m = {**m, **EIGEN.get(mid, {})}; p = lerp_pose(m, t)
    lying = min(abs(m['a']['torso']), abs(m['b']['torso'])) >= 72 or 'curve' in p
    q = from_angles(p, lying); props = {}
    if 'beckenfest' in m: q['spinerel'] += q['pelvis'] - m['beckenfest']; q['pelvis'] = m['beckenfest']; q[1]['hip'] = q[-1]['hip'] = near(p['thigh'] - q['pelvis'])
    if m.get('hinten_fest'):                                # hinterer Fuß bleibt auf der Bank liegen
        k_ = ('hinten', mid)
        if k_ not in HZ: M_ = marks(from_angles(lerp_pose(m, 1), lying)); HZ[k_] = (M_[1]['A'] - M_[-1]['A'])[1:]
        def fuss(x): q[1].update(hip=x[0], knee=x[1]); M_ = marks(q); return np.concatenate([((M_[1]['A'] - M_[-1]['A'])[1:] - HZ[k_]) * 120, [0.]])
        h0, k0 = q[1]['hip'], q[1]['knee']; b_ = min((solve(fuss, [h0 + d_, k0 + e_], [-40, 0], [45, 150], 40) for d_, e_ in ((0, 0), (10, 30), (-20, -30))), key=lambda x: (fuss(x) ** 2).sum()); fuss(b_)
        q[1]['ankle'] = max(-60, min(45, near(p['foot2'] - 90 - (q['pelvis'] + q[1]['hip'] + q[1]['knee']))))
        print('FUSS', mid, round(float(t), 2), np.round(b_, 1), round(float((fuss(b_)**2).sum()**.5/120), 3))
    if m.get('pron0'): q[1]['pron'] = q[-1]['pron'] = 0
    tw, q['twist'] = q['twist'], 0
    M0 = marks(q); fwd = lambda x: -(x - 100) * SC; r_ = p['torso'] * math.pi / 180
    up = np.array([0, -math.sin(r_), math.cos(r_)]); fr = np.array([0, -math.cos(r_), -math.sin(r_)]); g = m.get('griff'); bo = m.get('boden') or p.get('boden')
    if g or bo:
        if bo:
            fl = min(M0[s]['B'][2] - .012 for s in (1, -1)) if m['a']['foot'] < 200 else min(M0[s]['K'][2] - .055 for s in (1, -1)); q[1]['curl'] = q[-1]['curl'] = 4
            if 'hy_' not in m: m0 = marks(from_angles(lerp_pose(m, 0), lying)); HY[mid] = HY.get(mid) or m0[-1]['S'][1] - m0[-1]['A'][1]
        for sg in (1, -1):
            if m.get('einhand') and sg == -1: continue
            S = M0[sg]['S']; s = q[sg]; pin = 'G'
            if bo:
                y = M0[-1]['A'][1] + (-bo if bo not in (1, True) else HY[mid]); T = np.array([sg * (.27 if mid == 'pushup' else .19), y, fl + .018]); pin = 'W'; pref = (-75, 35 if mid == 'pushup' else 10); s['pron'] = 165
            elif g in ('wand', 'tisch'):                          # feste Stelle im Raum
                fz = min(M0[k]['B'][2] - .012 for k in (1, -1)); ry = fwd(p['ax']) - M0[-1]['A'][1]; pin = 'W'; s['curl'] = 4; s['pron'] = 170
                T = np.array([sg * .17, WALL(m, lying, fwd) + .046 - ry, fz + 1.30]) if g == 'wand' else np.array([sg * .20, -.39 - ry, fz + 1.05]); pref = (-75, 12) if g == 'wand' else (-20, 12)
            elif g == 'stange': T = S + np.array([0, -.03 - .10 * t, .56 - .40 * t]); T[0] = sg * .27; pref = (-150, 25)
            elif g == 'druck': T = S + np.array([0, 0, 1.]) * (.54 - .40 * t) - up * (.02 + .08 * t); T[0] = sg * .29; pref = (-60, 55); s['pron'] = 150
            else:
                a_, b_, l_, ps, pa = ZIEL[g](t); T = S + up * a_ + fr * b_; T[0] = sg * l_; pref = (ps, pa); s['pron'] = {'goblet': 20, 'kopf': 150, 'latzug': 150, 'huefte': 150}.get(g, 90)
            def f(x):
                s.update(shoulder=x[0], elbow=x[1], abd=x[2], rot=x[3]); r = marks(q)[sg][pin] - T
                return np.concatenate([r * 120, [(x[2] - pref[1]) * .025, (0 if g == 'nacken' else x[3] * .012), (x[0] - pref[0]) * .015]])
            r_max = 160 if g == 'nacken' else 95; starts = ((0, -130, 130),) if g == 'nacken' else ((0, -60, 0), (0, -130, 50), (0, -130, -50))   # Stange im Nacken: Unterarm nach außen gedreht
            best = min((solve(f, [pref[0] + ds, e0, pref[1], r0], [-185, -150, -25, -95], [70, 0, 115, r_max], 25) for ds, e0, r0 in starts), key=lambda x: (f(x) ** 2).sum()); f(best)
            if g == 'wand': s['wrist'] = max(-88, min(0, near(-(q['pelvis'] + q['spinerel'] + s['shoulder'] + s['elbow'] + 180))))
            if bo or g == 'tisch': s['wrist'] = max(-88, min(0, near(90 - (q['pelvis'] + q['spinerel'] + s['shoulder'] + s['elbow'] + 180))))
    q['twist'] = tw; M0 = marks(q)
    # Körper auf den Boden (oder an die Stange) setzen
    lo = min((rig.pose(v[::7], sub(w, 7), q)[:, 2].min() for ob, v, w in SK if re.search('Haut|gluteus|trapez|gastroc|triceps|tibialis ant|patella|olec|ulna', ob.name)))
    sh = np.array([0., 0., -lo])
    if mid == 'pullup': sh = np.array([0, -M0[-1]['G'][1], 2.02 - M0[-1]['G'][2]])
    elif mid == 'dips': sh = np.array([0, -M0[-1]['G'][1], 1.05 - M0[-1]['G'][2]])
    elif 'px' in p: sh[1] = fwd(p['px']) - M0[-1]['H'][1]
    else: sh[1] = fwd(p['ax']) - M0[-1]['A'][1]
    if mid in ('broad_jump', 'burpee_iv'): sh[2] += (.24 if mid == 'broad_jump' else .16) * ss(.55, 1, np.float64(t))
    if mid == 'box_jump': sh[2] += .42 * ss(0, .55, np.float64(t)); sh[1] = -(M0[-1]['A'][1]) - .68 * ss(.30, 1, np.float64(t))
    if mid in ('cable_row', 'leg_press'): sh[2] += .42 if mid == 'cable_row' else .40
    if mid == 'lat_pulldown' or mid.startswith('office') and 'px' in p: pass
    M1 = {s: {k: x + sh for k, x in M0[s].items()} for s in (1, -1)}
    hand = [M1[s]['G'] for s in (1, -1)]; mh = np.mean(hand, 0); hp = (M1[1]['H'] + M1[-1]['H']) / 2; S_ = (M1[1]['S'] + M1[-1]['S']) / 2
    pr = m['prop']; B = props.setdefault('box', []); C_ = props.setdefault('cyl', []); L_ = props.setdefault('line', [])
    if pr in ('bar', 'bench', 'huefte'): props['bar'] = mh
    if pr in ('dumbbell', 'dbbank'): props['db'] = hand
    if pr == 'einehantel': props['db'] = [M1[-1]['G']]; z = M1[1]['G'][2] - .05; B.append(((.26, M1[1]['G'][1] - .15, z - .04), (.30, 1.0, .08))); B.append(((.26, M1[1]['G'][1] - .15, (z - .08) / 2), (.08, .7, z - .08)))
    if pr == 'pullupBar' and mid == 'pullup': props['rack'] = np.array([0, 0, 2.02])
    if pr in ('bench', 'dbbank'): z = S_[2] - .125; y = S_[1]; B += [((0, y - .28, z - .04), (.30, 1.15, .08)), ((0, y + .15, (z - .08) / 2), (.10, .08, z - .08)), ((0, y - .70, (z - .08) / 2), (.10, .08, z - .08))]
    if pr == 'huefte': y = BENCH_Y(m, rig, fwd, mid, S_, t); B.append(((0, y + .13, .20), (1.1, .34, .40)))
    if pr == 'bankhinten': a = M1[1]['A']; B += [((0.05, a[1] + .10, a[2] - .09), (.75, .32, .08)), ((0.05, a[1] + .10, (a[2] - .13) / 2), (.6, .10, a[2] - .13))]
    if pr == 'presse': c = (M1[1]['B'] + M1[-1]['B']) / 2; props['plate'] = (c, 50); props['rest'] = (hp, S_)
    if pr in ('stuhl', 'chair'):
        HZ[mid] = (np.array(HZ[mid]) if mid in HZ else (hp if 'px' in p else None)); sit = marks_at(m, 1 if mid == 'office_sit_stand' else 0, lying, fwd, p); z = sit[2] - .115
        B += [((0, sit[1] + .03, z - .025), (.44, .44, .05)), ((0, sit[1] + .27, z + .36), (.40, .035, .34))] + [((a, sit[1] + .03 + b, (z - .05) / 2), (.035, .035, z - .05)) for a in (.19, -.19) for b in (.19, -.19)] + [((a, sit[1] + .27, z + .10), (.03, .03, .25)) for a in (.15, -.15)]
    if mid == 'lat_pulldown': z = hp[2] - .115; B += [((0, hp[1] + .02, z - .04), (.40, .40, .08)), ((0, hp[1] + .02, (z - .08) / 2), (.10, .10, z - .08))]; C_.append((mh * [0, 1, 1], .014, 1.0, 'x')); L_.append((mh * [0, 1, 1], np.array([0, mh[1], 2.35])))
    if mid == 'cable_row': z = hp[2] - .115; B += [((0, hp[1] + .02, z - .04), (.34, .60, .08)), ((0, hp[1] + .02, (z - .08) / 2), (.10, .30, z - .08))]
    if pr in ('kabelvorn', 'bandvorn'): e = np.array([0, -1.55, 1.38 if mid == 'face_pull' else (mh[2] if pr == 'bandvorn' else .72)]); L_ += [(h, e) for h in hand] if pr == 'bandvorn' else [(mh, e)]
    if pr == 'kabelvorn': C_.append((mh, .014, abs(hand[0][0] - hand[1][0]) + .10, 'x'))
    if pr == 'bandseite': L_.append((mh, np.array([1.2, mh[1], mh[2]])))
    if pr == 'goblet': props['dbv'] = mh - [0, 0, .03]
    if pr == 'kb': d_ = mh - (M1[1]['S'] + M1[-1]['S']) / 2; d_ /= np.linalg.norm(d_); props['kb'] = (mh, d_)
    if pr == 'ball': props['ball'] = (mh + (np.array([0, 0, -.04]) if mid == 'mb_slam' and t > .5 else 0), .115 if mid == 'russian_twist' else .125)
    if pr == 'holme': C_ += [((h[0], h[1], h[2]), .02, .95, 'y') for h in hand] + [((h[0], h[1] + s * .40, h[2] / 2), .02, h[2], 'z') for h in hand for s in (1, -1)]
    if pr == 'kiste': B.append(((0, -.72, .21), (.62, .52, .42)))
    if pr == 'wand' and not os.environ.get('OHNE_WAND'): w0 = WALL(m, lying, fwd); B.append(((0, w0 - .03, .85), (.55, .05, 1.70)))
    if pr == 'tisch': B += [((0, -.52, 1.0), (1.0, .42, .035))] + [((a, -.52, .49), (.04, .30, .98)) for a in (.44, -.44)]
    return q, sh, props

HY = {}; HZ = {}
def marks_at(m, t, lying, fwd, p0):
    """Hüftmitte der Sitzhaltung, damit der Stuhl steht, während sich die Figur bewegt."""
    k = ('sitz', m['mid'])
    if k not in HZ:
        p = lerp_pose(m, t); q = from_angles(p, lying); M = marks(q); lo = min(rig.pose(v[::7], sub(w, 7), q)[:, 2].min() for ob, v, w in SK if 'Haut' in ob.name)
        h = (M[1]['H'] + M[-1]['H']) / 2; h[2] -= lo; h[1] = fwd(p['px']) if 'px' in p else h[1] + fwd(p['ax']) - M[-1]['A'][1]; HZ[k] = h
    return HZ[k]
def BENCH_Y(m, rig, fwd, mid, S_, t): HZ.setdefault(('bank', mid), S_[1]); return HZ[('bank', mid)]
def WALL(m, lying, fwd):
    if 'wand' not in HZ: M_ = marks(from_angles(lerp_pose(m, 0), lying)); HZ['wand'] = M_[-1]['S'][1] + fwd(m['a']['ax']) - M_[-1]['A'][1] - .53
    return HZ['wand']

def sub(w, n): return {k: ([x[::n] for x in y] if isinstance(y, list) else {a: b[::n] for a, b in y.items()}) for k, y in w.items()}
def prop_points(p):
    o = []
    if 'bar' in p: c = np.array([0, p['bar'][1], p['bar'][2]]); o.append(np.array([c + [s * .80, a, b] for s in (1, -1) for a, b in ((.2, 0), (-.2, 0), (0, .2), (0, -.2))]))
    if 'db' in p: o.append(np.array([np.array(c) + [s * .13, 0, b] for c in p['db'] for s in (1, -1) for b in (.05, -.05)]))
    if 'rack' in p: o.append(np.array([p['rack'] + [s * .65, 0, 0] for s in (1, -1)]))
    for c, z in p.get('box', []): o.append(np.array([[c[0] + a * z[0] / 2, c[1] + b * z[1] / 2, c[2] + e * z[2] / 2] for a in (1, -1) for b in (1, -1) for e in (1, -1)]))
    for k, r in (('kb', .22), ('ball', .13), ('dbv', .10), ('plate', .30)):
        if k in p: c = np.array(p[k][0] if isinstance(p[k], tuple) else p[k]); o.append(np.array([c + [0, a, b] for a, b in ((r, 0), (-r, 0), (0, r), (0, -r))]))
    if 'plate' in p:                                       # ganze Platte und Lehne der Beinpresse
        c, r = np.array([0, *p['plate'][0][1:]]), p['plate'][1] * math.pi / 180; v = np.array([0, math.cos(r), math.sin(r)]); n = np.array([0, -math.sin(r), math.cos(r)])
        o.append(np.array([c + [a * .33, 0, 0] + v * b * .25 + n * e for a in (1, -1) for b in (1, -1) for e in (.03, .08)]))
        h, s_ = (np.array([0, *x[1:]]) for x in p['rest']); u = (s_ - h) / np.linalg.norm(s_ - h); k = np.array([0, u[2], -u[1]]); k = k if k[1] > 0 else -k; m_ = (h + s_) / 2 + u * .08 + k * .145
        o.append(np.array([m_ + [a * .22, 0, 0] + u * b * .44 + k * e * .05 for a in (1, -1) for b in (1, -1) for e in (1, -1)] + [h + [a * .22, -.10 + b * .21, -.20] for a in (1, -1) for b in (1, -1)]))
    for c, r, l, ax in p.get('cyl', []): o.append(np.array([np.array(c) + np.eye(3)['xyz'.index(ax)] * s * (l / 2 + r) for s in (1, -1)]))
    return o

PROPS = []
def metal(name, col, rough, met):
    x = bpy.data.materials.get(name) or bpy.data.materials.new(name); x.use_nodes = True; b = x.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = met; return x
STEEL = metal('stahl', (.32, .29, .26), .32, 1); IRON = metal('eisen', (.035, .032, .030), .5, .3); LEATHER = metal('polster', (.05, .035, .028), .6, 0)
def cyl(c, r, l, mt, bev=0):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=l, location=c, rotation=(0, math.pi / 2, 0), vertices=48); o = bpy.context.active_object; o.data.materials.append(mt); bpy.ops.object.shade_smooth_by_angle()
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3
    PROPS.append(o)
def clear_props():
    while PROPS: bpy.data.objects.remove(PROPS.pop(), do_unlink=True)
def make_props(p, first):
    clear_props()
    if 'bar' in p:
        c = Vector(p['bar']); c.x = 0; cyl(c, .014, 1.9, STEEL)
        for s in (1, -1): cyl(c + Vector((s * .72, 0, 0)), .225, .045, IRON, .008); cyl(c + Vector((s * .775, 0, 0)), .15, .035, IRON, .006)
    if 'db' in p:
        for c in p['db']:
            c = Vector(c); cyl(c, .014, .16, STEEL)
            for s in (1, -1): cyl(c + Vector((s * .095, 0, 0)), .050, .065, IRON, .008)
    if 'rack' in p: cyl(Vector(p['rack']), .016, 1.3, STEEL)
    for c, z in p.get('box', []):
        bpy.ops.mesh.primitive_cube_add(size=1, location=c); o = bpy.context.active_object; o.scale = z; bpy.ops.object.transform_apply(location=False, rotation=False); b = o.modifiers.new('b', 'BEVEL'); b.width = min(.012, min(z) * .3); b.segments = 3; o.data.materials.append(LEATHER if .06 < min(z) else IRON); PROPS.append(o)
    for c, r, l, ax in p.get('cyl', []):
        cyl(Vector(c), r, l, STEEL); PROPS[-1].rotation_euler = {'x': (0, math.pi / 2, 0), 'y': (math.pi / 2, 0, 0), 'z': (0, 0, 0)}[ax]
    for a, b in p.get('line', []): rod(a, b, .007, IRON if 'bar' not in p else STEEL)
    if 'dbv' in p:
        c = Vector(p['dbv']); cyl(c, .016, .16, STEEL); PROPS[-1].rotation_euler = (0, 0, 0)
        for s in (1, -1): cyl(c + Vector((0, 0, s * .10)), .062, .075, IRON, .008); PROPS[-1].rotation_euler = (0, 0, 0)
    if 'ball' in p: bpy.ops.mesh.primitive_uv_sphere_add(radius=p['ball'][1], location=Vector(p['ball'][0]), segments=48, ring_count=24); o = bpy.context.active_object; bpy.ops.object.shade_smooth(); o.data.materials.append(LEATHER); PROPS.append(o)
    if 'kb' in p:
        c, d_ = (Vector(x) for x in p['kb']); bpy.ops.mesh.primitive_uv_sphere_add(radius=.095, location=c + d_ * .15, segments=48, ring_count=24); o = bpy.context.active_object; bpy.ops.object.shade_smooth(); o.data.materials.append(IRON); PROPS.append(o)
        cyl(c, .016, .13, IRON)
        for s in (1, -1): rod(c + Vector((s * .065, 0, 0)), c + d_ * .11 + Vector((s * .05, 0, 0)), .014, IRON)
    if 'plate' in p:
        c, a = p['plate']; r = a * math.pi / 180; n = Vector((0, -math.sin(r), math.cos(r))); bpy.ops.mesh.primitive_cube_add(size=1, location=Vector((0, c[1], c[2])) + n * .055); o = bpy.context.active_object; o.scale = (.62, .46, .035); o.rotation_euler = (r, 0, 0); o.data.materials.append(IRON); PROPS.append(o)
        h, s_ = (Vector(x) for x in p['rest']); u = (s_ - h).normalized(); nn_ = Vector((0, u.z, -u.y)); nn_ = nn_ if nn_.y > 0 else -nn_
        bpy.ops.mesh.primitive_cube_add(size=1, location=(h + s_) / 2 + u * .08 + nn_ * .145); o = bpy.context.active_object; o.scale = (.42, .07, .85); o.rotation_euler = (math.atan2(-u.y, u.z), 0, 0); o.data.materials.append(LEATHER); PROPS.append(o)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, h.y - .10, h.z - .16)); o = bpy.context.active_object; o.scale = (.42, .40, .07); o.data.materials.append(LEATHER); PROPS.append(o)
def rod(a, b, r, mt):
    a, b = Vector(a), Vector(b); bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=(b - a).length, location=(a + b) / 2, vertices=24); o = bpy.context.active_object; o.rotation_euler = (b - a).to_track_quat('Z', 'Y').to_euler(); o.data.materials.append(mt); bpy.ops.object.shade_smooth(); PROPS.append(o)
