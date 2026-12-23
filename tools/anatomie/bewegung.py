# Wird von anatomie.py ausgeführt (--bewegung). Rendert Bewegungsabläufe Bild für Bild.
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(A.bewegung)))
from gelenke import Rig, from_angles, solve, ss

CFG = json.loads(os.environ["BEWEGUNG"])  # moves: Datei, only: Liste, frames: Liste von 0..1, dir: Ziel
SC = .0113                                  # eine Einheit aus moves.ts in Metern

def slab(q, lo, hi): return q[(q[:, 2] > lo) & (q[:, 2] < hi)].mean(0)
JN = {}
for sg in (1, -1):
    g = lambda rx: [q for q in parts if re.search(rx, q[0], re.I) and side(q[2]) == sg][0][2]
    fe, ti, ta, hu = g('femur$'), g('tibia$'), g('talus$'), g('humerus$')
    zt = fe[:, 2].max(); top = fe[(fe[:, 2] > zt - .045)]; H = top[np.abs(top[:, 0]) < np.abs(top[:, 0]).min() + .045].mean(0)
    K = slab(fe, 0, fe[:, 2].min() + .035); K[1] += .008
    An = ta.mean(0)
    zt = hu[:, 2].max(); S = hu[hu[:, 2] > zt - .045].mean(0); S[0] -= sg * .008
    E_, W = JOINT[sg]['E'], JOINT[sg]['W']
    j = dict(H=H, K=K, A=An, S=S, E=E_, W=W, ball=-.105)
    u = E_ - S; f = W - E_
    j['ur'] = -math.degrees(math.atan2(u[0], -u[2])) * -1
    # Unterarm: erst seitlich, dann nach vorn gerade stellen
    j['fr'] = math.degrees(math.atan2(f[0], -f[2])) - math.degrees(math.atan2(u[0], -u[2]))
    j['fx'] = 0
    mc = W + (W - E_) / np.linalg.norm(W - E_) * .06
    j['finger'] = (lambda sg, mc: lambda v: ss(-.040, -.022, -(v[:, 0] * sg - (mc[0] * sg)) + .0))(sg, mc)
    JN[sg] = j
rig = Rig(JN)
# Vorzeichen der Geradestellung einmal numerisch bestimmen und Gelenke danach neu messen
from gelenke import turn
for sg, j in JN.items():
    u = j['E'] - j['S']
    for s_ in (1, -1):
        e = turn(j['E'][None], j['S'], 1, s_ * abs(j['ur']))[0]
        if abs(e[0] - j['S'][0]) < 1e-3: j['ur'] = s_ * abs(j['ur']); break
    du = math.atan2(u[0], -u[2]); f = j['W'] - j['E']; df = math.atan2(f[0], -f[2])
    w0 = turn(j['W'][None], j['E'], 1, math.degrees(du - df))[0]; w1 = turn(j['W'][None], j['E'], 1, math.degrees(df - du))[0]
    ang = lambda p: abs(math.atan2((p - j['E'])[0], -(p - j['E'])[2]) - du)
    j['fr'] = math.degrees(du - df) if ang(w0) < ang(w1) else math.degrees(df - du)
    w0 = turn(j['W'][None], j['E'], 1, j['fr'])[0]
    j['fx'] = 0
    j['E2'] = turn(j['E'][None], j['S'], 1, j['ur'])[0]; j['W2'] = turn(w0[None], j['S'], 1, j['ur'])[0]
    j['fx'] = 0
print('GELENK', {k: {a: np.round(b, 3).tolist() for a, b in j.items() if a in 'HKASEW'} for k, j in JN.items()})

SK = []
for ob in objs:
    me = ob.data; v = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3).astype(float)
    SK.append((ob, v, rig.weights(v, rig.classify(ob.name))))
# Messpunkte: Gelenke wandern mit
def marks(q):
    out = {}
    for sg, j in JN.items():
        L_ = j['W'] + (j['W'] - j['E']) / np.linalg.norm(j['W'] - j['E']) * .085; L_ = L_ + [0, -.012, 0]
        a = np.array([j['S'], j['E'], j['W'], L_]); a = rig.pose(a, rig.weights(a, 'arm'), q)
        b = np.array([j['H'], j['K'], j['A'], [j['A'][0], j['ball'], .01]]); wl = rig.weights(b, 'femur'); b = rig.pose(b, wl, q)
        out[sg] = dict(zip('SEWG', a)) | dict(zip(('H', 'K', 'A', 'B'), b))
    return out
moves = {i: m for m in json.load(open(CFG['moves'])) for i in m['ids']}
exec(open(os.path.join(os.path.dirname(os.path.abspath(A.bewegung)), 'ablaeufe.py')).read())
os.makedirs(CFG['dir'], exist_ok=True)
info = {}
for mid in (CFG.get('only') or list(moves)):
    m = dict(moves[mid], mid=mid)
    foc = focus_of(m)
    for ob, v, w in SK:
        at = ob.data.attributes.get('fok') or ob.data.attributes.new('fok', 'FLOAT', 'POINT')
        at.data.foreach_set('value', np.full(len(v), .45 if foc is None else 1. if re.search(foc, ob.name, re.I) else 0., np.float32))
    # Erst alle Haltungen berechnen, dann den Ausschnitt passend zum ganzen Ablauf wählen
    built = [build(m, t) for t in CFG['frames']]; cs = []
    right = cam.matrix_world.to_3x3() @ Vector((1, 0, 0)); upv = cam.matrix_world.to_3x3() @ Vector((0, 1, 0))
    bpy.context.view_layer.update(); right = np.array(cam.matrix_world.to_3x3() @ Vector((1, 0, 0))); upv = np.array(cam.matrix_world.to_3x3() @ Vector((0, 1, 0)))
    for q, shift, props in built:
        P3 = np.concatenate([rig.pose(v[::9], sub(w, 9), q) + shift for ob, v, w in SK] + prop_points(props)); cs.append([(P3 @ right).min(), (P3 @ right).max(), (P3 @ upv).min(), (P3 @ upv).max()])
    cs = np.array(cs); x0, y0 = cs[:, 0].min() - .04, cs[:, 2].min() - .04; x1, y1 = cs[:, 1].max() + .04, cs[:, 3].max() + .04
    wd, hg = x1 - x0, y1 - y0; px = CFG.get('px', 400) / max(hg, wd * .72)
    sc.render.resolution_x = round(wd * px / 2) * 2; sc.render.resolution_y = round(hg * px / 2) * 2; cd.ortho_scale = hg
    mid_ = right * (x0 + x1) / 2 + upv * (y0 + y1) / 2; bk = np.array(cam.matrix_world.to_3x3() @ Vector((0, 0, 1))); cam.location = Vector(mid_ + bk * 6)
    info[mid] = [sc.render.resolution_x, sc.render.resolution_y]
    for i, (q, shift, props) in enumerate(built):
        for ob, v, w in SK:
            ob.data.vertices.foreach_set('co', (rig.pose(v, w, q) + shift).astype(np.float32).ravel()); ob.data.update()
        po = make_props(props, first=i == 0)
        sc.render.filepath = os.path.join(CFG['dir'], f'{mid}_{i:02d}.png'); bpy.ops.render.render(write_still=True)
    clear_props()
    json.dump(info[mid], open(os.path.join(CFG['dir'], mid + '.json'), 'w'))
