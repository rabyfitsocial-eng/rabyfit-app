"""Macht die Anatomie-Figur beweglich. Jeder Punkt wird um die Gelenke gedreht, am Gelenk mit weichem Übergang.

Winkel wie in src/lib/moves.ts: 0 = nach oben, 90 = nach vorn, 180 = nach unten, in Weltkoordinaten.
Blender-Achsen: x = Körperseite, -y = vorn, z = oben. sg = +1 linke, -1 rechte Körperseite."""
import re

import numpy as np

RAD = np.pi / 180


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def turn(p, c, axis, deg, w=None):
    """Dreht p um c. axis: 0 = x, 1 = y, 2 = z. w: Anteil je Punkt."""
    a = deg * RAD * (1.0 if w is None else w)
    q = p - c
    i, j = [(1, 2), (2, 0), (0, 1)][axis]
    co, si = np.cos(a), np.sin(a)
    r = q.copy()
    r[:, i] = q[:, i] * co - q[:, j] * si
    r[:, j] = q[:, i] * si + q[:, j] * co
    return r + c


ARM = r"humerus|triceps|biceps brachii|brachialis|coracobr|radius$|ulna$|brachioradialis|carpi|digitorum (superf|prof)|extensor digitorum$|digiti minimi$|pollicis|indicis|pronator|supinator|palmaris|anconeus|of forearm|of hand|retinaculum of wrist|scaphoid|lunate|triquetr|pisiform|trapezium|trapezoid|capitate|hamate|lumbricals of hand|sesamoid.*hand|finger|thumb|Haut Hand"
SCAP = r"scapula$|clavicle|supraspin|infraspin|subscap|teres minor|coracoid|subclav|pectoralis minor"


class Rig:
    def __init__(self, joints):
        self.J = joints  # je Seite H, K, A, S, E, W

    def classify(self, name):
        n = re.sub(r"^(left|right) ", "", name.lower())
        n = n.replace(" left ", " ").replace(" right ", " ")
        if re.search(r"digitorum longus|digitorum brevis|hallucis|of foot|biceps femoris", n):
            return "leg"
        if re.search(ARM, n, re.I):
            return "arm"
        if "deltoid" in n:
            return "delt"
        if re.search(r"pectoralis major|latissimus|teres major", n):
            return "sheet"
        if re.search(SCAP, n, re.I):
            return "scap"
        if re.search(r"hip bone|sacrum|vertebra|coccyx", n):
            return "axial"
        if "femur" in n:
            return "femur"
        if re.search(r"kopf|lippe|eyebrow|auge", n):
            return "head"
        return "body"

    def weights(self, v, cls):
        """Alle Übergänge werden einmal in der Ausgangshaltung berechnet."""
        w = {}
        x, y, z = v.T
        for sg in (1, -1):
            j = self.J[sg]
            on = (x * sg > 0).astype(float) if cls != "axial" else np.zeros(len(v))
            S, E, W = j["S"], j["E"], j["W"]
            u = (E - S) / np.linalg.norm(E - S)
            fa = (W - E) / np.linalg.norm(W - E)
            d = (v - S) @ u
            L = np.linalg.norm(E - S)
            if cls == "arm":
                sh = ss(-0.05, 0.03, d)
            elif cls == "delt":
                sh = ss(-0.055, 0.085, d)
            elif cls in ("sheet", "scap"):
                t = np.clip(d, 0, L)
                r = np.linalg.norm(v - S - t[:, None] * u, axis=1)
                sh = ss(0.080, 0.012, r) * (1 if cls == "sheet" else 0)
            else:
                sh = np.zeros(len(v))
            r3 = np.linalg.norm(v - S, axis=1)
            arm = on * (cls == "arm")
            t = (v - E) @ fa
            Lf = np.linalg.norm(W - E)
            w[sg] = dict(
                sh=sh * on,
                lift=on * (np.maximum(sh, ss(0.17, 0.03, r3)) if cls in ("arm", "delt", "sheet", "scap", "body") else 0),
                el=arm * ss(-0.035, 0.035, t),
                tw=arm * np.clip(t / Lf, 0, 1),
                wr=arm * ss(Lf - 0.02, Lf + 0.03, t),
                f1=arm * ss(Lf + 0.080, Lf + 0.100, t) * j["finger"](v),
                f2=arm * ss(Lf + 0.112, Lf + 0.130, t) * j["finger"](v),
            )
            H, K, A = j["H"], j["K"], j["A"]
            if cls in ("arm", "delt", "sheet", "scap", "axial", "head"):
                hip = kn = an = toe = np.zeros(len(v))
            else:
                front = ss(0.03, -0.06, y - H[1])
                zc = H[2] - 0.045 + 0.55 * (np.abs(x) - 0.07) + 0.035 * front - 0.045 * (1 - front)
                hip = on * (1.0 if cls == "femur" else ss(-0.075, 0.075, zc - z) * (z < 1.05))
                kn = on * ss(-0.05, 0.05, K[2] - z)
                an = on * ss(-0.02, 0.05, A[2] + 0.015 - z)
                toe = an * ss(j["ball"] + 0.012, j["ball"] - 0.02, y)
            w[sg].update(hip=hip * np.ones(len(v)), kn=kn, an=an, toe=toe)
        zt = np.maximum(z, 1.4) if cls in ("arm", "delt", "sheet", "scap") else z
        if cls == "sheet":
            zt = np.maximum(z, 1.4 * np.maximum(w[1]["sh"], w[-1]["sh"]))
        w["spine"] = [ss(c - 0.06, c + 0.06, zt) for c in (0.99, 1.06, 1.13, 1.20)]
        nk = ss(0.12, 0.06, np.abs(x)) if cls not in ("arm", "delt", "sheet", "scap") else np.zeros(len(v))
        if cls == "head":
            nk = np.ones(len(v))
        w["neck"] = [nk * ss(1.42, 1.50, z), nk * ss(1.49, 1.55, z)]
        return w

    def straight(self, v, w):
        """Arme aus der leicht abgespreizten Ausgangshaltung senkrecht stellen."""
        for sg in (1, -1):
            j, k = self.J[sg], w[sg]
            v = turn(v, j["E"], 1, j["fr"], k["el"])
            v = turn(v, j["E"], 0, j["fx"], k["el"])
            v = turn(v, j["S"], 1, j["ur"], k["sh"])
        return v

    def pose(self, v, w, q):
        """q: pelvis, torso, neck, twist, roll und je Seite thigh, shin, foot, upper, fore, abd, rot, pron, wrist, curl"""
        v = self.straight(v, w)
        for sg in (1, -1):
            j, k, s = self.J[sg], w[sg], q[sg]
            E, W = j["E2"], j["W2"]
            if k["el"].any() or k["sh"].any() or k["lift"].any():
                c1 = W + [0, 0, -0.092]
                c2 = W + [0, 0, -0.124]
                v = turn(v, c2, 0, -s["curl"], k["f2"])
                v = turn(v, c1, 0, -s["curl"], k["f1"])
                v = turn(v, W, 2, -sg * s["pron"], k["tw"])
                v = turn(v, W, 0, s["wrist"], k["wr"])
                v = turn(v, E, 0, s["elbow"], k["el"])
                S = j["S"]
                v = turn(v, S, 2, sg * s["rot"], k["sh"])
                v = turn(v, S, 1, -sg * s["abd"], k["sh"])
                v = turn(v, S, 0, s["shoulder"], k["sh"])
                up = 0.05 * ss(50, 175, abs(s["shoulder"])) + 0.03 * ss(40, 120, s["abd"])
                v = v + k["lift"][:, None] * np.array([-sg * 0.35 * up, 0, up])
            if k["hip"].any():
                v = turn(v, [j["A"][0], j["ball"], 0.02], 0, s["toe"], k["toe"])
                v = turn(v, j["A"], 0, s["ankle"], k["an"])
                v = turn(v, j["K"], 0, s["knee"], k["kn"])
                v = turn(v, j["H"], 1, -sg * s["habd"], k["hip"])
                v = turn(v, j["H"], 0, s["hip"], k["hip"])
        for c, k in zip(((0, 0.015, 1.52), (0, 0.03, 1.46)), reversed(w["neck"])):
            v = turn(v, np.array(c), 0, q["neckrel"] / 2, k)
        for c, k in reversed(list(zip((0.99, 1.06, 1.13, 1.20), w["spine"]))):
            c = np.array([0, 0.03, c])
            v = turn(v, c, 2, q["twist"] / 4, k)
            v = turn(v, c, 0, q["spinerel"] / 4, k)
        hc = np.array([0, self.J[1]["H"][1], self.J[1]["H"][2]])
        v = turn(v, hc, 0, q["pelvis"])
        if q["roll"]:
            v = turn(v, hc, 1, q["roll"])
        if q["yaw"]:
            v = turn(v, hc, 2, q["yaw"])
        return v


def near(a):
    return (a + 180) % 360 - 180


def from_angles(p, lying=False):
    """Übersetzt eine Pose (absolute Winkel wie in moves.ts) in Gelenkwinkel. Seite -1 ist der Kamera zugewandt."""
    t = p["torso"]
    pelvis = (t if lying else t * 0.8) + p.get("curve", 0)
    q = dict(pelvis=pelvis, spinerel=t - pelvis - p.get("curve", 0), neckrel=near(p.get("neck", t) - t + p.get("curve", 0)), twist=p.get("twist", 0), roll=p.get("roll", 0), yaw=p.get("yaw", 0))
    sh1, th1 = p["shin"], p["thigh"]
    sh2, th2 = p.get("shin2", sh1 + 180) - 180, p.get("thigh2", th1 + 180) - 180
    f1 = p.get("foot", 90)
    f2 = p.get("foot2", p["shin2"] - 90 if "shin2" in p else f1)
    for sg, k, sh, th, f, ua, fo in ((-1, "1", sh1, th1, f1, p["upperArm"], p["forearm"]), (1, "2", sh2, th2, f2, p.get("upperArm2", p["upperArm"]), p.get("forearm2", p["forearm"]))):
        o = lambda n, std: p.get(n + k, p.get(n, std))
        a = near(ua - 180 - t)
        if a > 80:
            a -= 360
        e = near(fo - ua)
        if e > 20:
            e -= 360
        q[sg] = dict(hip=near(th - pelvis), knee=near(sh - th), ankle=max(-60, min(45, near(f - 90 - sh))), toe=-min(55, max(0, near(f - 90))) * o("toes", 1),
                     habd=o("habd", 3), shoulder=a, elbow=max(-150, min(0, e)), abd=o("abd", 8), rot=o("rot", 0), pron=o("pron", 60), wrist=o("wrist", 0), curl=o("curl", 25))
    return q


def solve(f, x0, lo, hi, it=40):
    """Kleine Ausgleichsrechnung, um Hände auf einen Griffpunkt zu bringen."""
    x = np.array(x0, float)
    lam = 1e-3
    r = f(x)
    for _ in range(it):
        Jm = np.stack([(f(x + h) - r) / 0.5 for h in np.eye(len(x)) * 0.5], 1)
        dx = -np.linalg.solve(Jm.T @ Jm + lam * np.eye(len(x)), Jm.T @ r)
        xn = np.clip(x + np.clip(dx, -25, 25), lo, hi)
        rn = f(xn)
        if rn @ rn < r @ r:
            x, r, lam = xn, rn, lam / 3
        else:
            lam *= 6
    return x
