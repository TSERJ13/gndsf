"""Builds GLB mannequins with fitted garment shells from the MakeHuman CC0 base mesh.

For each body type: the body plus garment pieces cut from the body surface
(classified by the nearest skeleton bone), offset outwards and smoothed.
Pieces are separate named meshes; the site shows/colours them per outfit.
"""
import json, sys
import numpy as np, trimesh
sys.path.insert(0, "/tmp/claude-0/mhwork")
from build import F, G, V, shape, tri

OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/claude-0/mhwork/out"

BODIES = {
    "f-adult": {"caucasian-female-young": 1.0},
    "m-adult": {"caucasian-male-young": 1.0},
    "f-teen": {"caucasian-female-young": 0.35, "caucasian-female-child": 0.65},
    "m-teen": {"caucasian-male-young": 0.35, "caucasian-male-child": 0.65},
    "f-child": {"caucasian-female-child": 1.0},
    "m-child": {"caucasian-male-child": 1.0},
}


def faces_of(group):
    return [f for f, g in zip(F, G) if g == group]


def build_body(weights):
    v = shape(weights) * 0.1
    v[:, 1] -= v[:, 1].min()
    J = {}
    for f, g in zip(F, G):
        if g.startswith("joint-"):
            J.setdefault(g[6:], set()).update(f)
    J = {k: v[sorted(i)].mean(0) for k, i in J.items()}
    bf = tri(faces_of("body"))
    used = np.unique(bf)
    remap = -np.ones(len(v), int)
    remap[used] = np.arange(len(used))
    bv = v[used]
    bf = remap[bf]
    # ground at the soles of the body itself
    off = bv[:, 1].min()
    bv[:, 1] -= off
    for k in J:
        J[k] = J[k] - np.array([0, off, 0])
    return bv, bf, J


def seg_dist(p, a, b):
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    q = a + t[:, None] * ab
    return np.linalg.norm(p - q, axis=1), t


def classify(bv, J):
    segs = []
    spine = ["pelvis", "spine-4", "spine-3", "spine-2", "spine-1", "neck"]
    for a, b in zip(spine, spine[1:]):
        segs.append(("torso", J[a], J[b], 0.13))
    segs.append(("neck", J["neck"], J["head"], 0.055))
    segs.append(("head", J["head"], J["head-2"], 0.085))
    for s in "lr":
        segs.append(("torso", J[f"{s}-clavicle"], J[f"{s}-shoulder"], 0.075))
        segs.append((f"uarm-{s}", J[f"{s}-shoulder"], J[f"{s}-elbow"], 0.048))
        segs.append((f"farm-{s}", J[f"{s}-elbow"], J[f"{s}-hand"], 0.04))
        segs.append((f"hand-{s}", J[f"{s}-hand"], J[f"{s}-hand-3"] + (J[f"{s}-hand-3"] - J[f"{s}-hand"]) * 3, 0.03))
        segs.append((f"thigh-{s}", J[f"{s}-upper-leg"], J[f"{s}-knee"], 0.075))
        segs.append((f"shin-{s}", J[f"{s}-knee"], J[f"{s}-ankle"], 0.05))
        segs.append((f"foot-{s}", J[f"{s}-ankle"], J[f"{s}-foot-2"], 0.04))
    best = np.full(len(bv), np.inf)
    lab = np.empty(len(bv), object)
    tt = np.zeros(len(bv))
    for name, a, b, r in segs:
        d, t = seg_dist(bv, a, b)
        nd = d / r
        m = nd < best
        best[m] = nd[m]
        lab[m] = name
        tt[m] = t[m]
    return lab, tt


def vnormals(v, f):
    return trimesh.Trimesh(v, f, process=False).vertex_normals


def smooth(v, f, mask, it=3, lam=0.5, taubin=True):
    """Laplacian smoothing on masked vertices (removes anatomy under clothes)."""
    n = len(v)
    edges = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    edges = np.vstack([edges, edges[:, ::-1]])
    # Taubin smoothing: alternate shrink/inflate so the piece keeps its size
    for k in range(it * 2):
        acc = np.zeros_like(v)
        cnt = np.zeros(n)
        np.add.at(acc, edges[:, 0], v[edges[:, 1]])
        np.add.at(cnt, edges[:, 0], 1)
        avg = acc / np.maximum(cnt, 1)[:, None]
        f_ = lam if (k % 2 == 0 or not taubin) else -0.53
        v = np.where(mask[:, None], v + f_ * (avg - v), v)
    return v


def smooth_boundary(v, f, it=14, lam=0.55):
    """Smooth the open edges of a cut piece so necklines and hems are clean curves."""
    e = np.sort(np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), axis=1)
    uniq, cnt = np.unique(e, axis=0, return_counts=True)
    b = uniq[cnt == 1]
    if not len(b):
        return v
    for _ in range(it):
        acc = np.zeros_like(v); c = np.zeros(len(v))
        np.add.at(acc, b[:, 0], v[b[:, 1]]); np.add.at(acc, b[:, 1], v[b[:, 0]])
        np.add.at(c, b[:, 0], 1); np.add.at(c, b[:, 1], 1)
        m = c > 0
        v[m] = v[m] + lam * (acc[m] / c[m][:, None] - v[m])
    return v


def piece(bv, bf, vn, keep, offset, smooth_it=0, warp=None):
    """Faces whose three vertices are kept, pushed out along the normals."""
    fm = keep[bf].all(1)
    f = bf[fm]
    if not len(f):
        return None
    used = np.unique(f)
    remap = -np.ones(len(bv), int)
    remap[used] = np.arange(len(used))
    v = bv[used] + vn[used] * (offset if np.isscalar(offset) else offset[used][:, None])
    f = remap[f]
    if warp is not None:
        v = warp(v)
    if smooth_it:
        v = smooth(v, f, np.ones(len(v), bool), smooth_it)
    v = smooth_boundary(v, f)
    return trimesh.Trimesh(v, f, process=False)


def radial_loosen(J, side_of, rmin_fn):
    """Push leg/arm points out from the bone axis to at least rmin (loose trousers)."""
    def warp(v):
        out = v.copy()
        for s in "lr":
            a, b = J[f"{s}-upper-leg"], J[f"{s}-ankle"]
            sel = side_of(v, s)
            if not sel.any():
                continue
            p = v[sel]
            ab = b - a
            t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
            q = a + t[:, None] * ab
            d = p - q
            r = np.linalg.norm(d, axis=1)
            rm = rmin_fn(t)
            k = np.maximum(r, rm) / np.maximum(r, 1e-6)
            out[sel] = q + d * k[:, None]
        return out
    return warp


def neck_cut(bv, J, kind):
    """True for vertices removed by a neckline of the given shape."""
    nk = J["neck"]
    x, y, z = bv[:, 0], bv[:, 1], bv[:, 2]
    front = z > nk[2] - 0.02
    top = nk[1] - 0.02
    sh = abs(J["l-shoulder"][0])
    if kind == "round":
        return front & (((x / (0.085)) ** 2 + ((top - y) / 0.07) ** 2) < 1) | (y > top)
    if kind == "v":
        return front & (y > top - 0.14 * (1 - np.abs(x) / 0.085)) | (y > top)
    if kind == "open":
        return front & (y > top - 0.27 * (1 - np.abs(x) / 0.075)) | (y > top)
    if kind == "square":
        return front & (np.abs(x) < 0.08) & (y > top - 0.1) | (y > top)
    if kind == "boat":
        return (y > top - 0.035 - 0.02 * (1 - np.abs(x) / sh).clip(0)) & (np.abs(x) < sh * 0.85) | (y > top)
    if kind == "sweetheart":
        lobes = top - 0.11 + 0.035 * np.cos(np.clip(x / 0.045, -np.pi, np.pi) * 1.0)
        return front & (np.abs(x) < 0.095) & (y > np.minimum(lobes, top - 0.06)) | (y > top)
    if kind in ("collar", "polo", "high"):
        return y > top + 0.035
    return y > top


def main():
    import os
    os.makedirs(OUT, exist_ok=True)
    meta = {}
    for name, w in BODIES.items():
        F_ = name.startswith("f")
        bv, bf, J = build_body(w)
        lab, tt = classify(bv, J)
        # mannequin finish: smooth chest and groin (no anatomical detail)
        yb = bv[:, 1]
        tors = np.array([str(l) == "torso" for l in lab])
        chest = tors & (yb > J["spine-2"][1] - 0.04) & (yb < J["spine-1"][1] + 0.09) & (bv[:, 2] > J["spine-1"][2])
        groin = (yb < J["pelvis"][1] + 0.02) & (yb > J["pelvis"][1] - 0.16) & (np.abs(bv[:, 0]) < 0.07) & (bv[:, 2] > J["pelvis"][2] - 0.02)
        bv = smooth(bv, bf, chest | groin, 5, 0.6, taubin=False)
        vn = vnormals(bv, bf)
        H = bv[:, 1].max()
        is_ = lambda *prefix: np.array([any(str(l).startswith(p) for p in prefix) for l in lab])
        torso = is_("torso")
        neck = is_("neck")
        uarm, farm, hand = is_("uarm"), is_("farm"), is_("hand")
        thigh, shin, foot = is_("thigh"), is_("shin"), is_("foot")
        y = bv[:, 1]
        waist = J["spine-3"][1]
        crotch = J["pelvis"][1] - 0.075 * (H / 1.75)
        scene = trimesh.Scene()
        parts = {}

        def add(key, m):
            if m is not None and len(m.faces):
                scene.add_geometry(m, node_name=key, geom_name=key)
                parts[key] = True

        add("body", trimesh.Trimesh(bv, bf, process=False))
        # upper-body tops: torso down to the hips, neckline cut variants
        hipcut = y > crotch - 0.01
        for nk in ["round", "v", "open", "square", "boat", "sweetheart", "collar"]:
            keep = (torso | (neck & (y < J["neck"][1] - 0.0))) & hipcut & ~neck_cut(bv, J, nk)
            add(f"top-{nk}", piece(bv, bf, vn, keep, 0.006, 1))
        # crop top for Latin (bust band)
        bust_lo, bust_hi = J["spine-1"][1] - 0.115, J["spine-1"][1] + 0.08
        add("top-crop", piece(bv, bf, vn, torso & (y > bust_lo) & (y < bust_hi), 0.01, 7))
        # sleeves by length: t along upper arm (0..1) then forearm (1..2)
        armpos = np.where(uarm, tt, np.where(farm, 1 + tt, np.where(hand, 3, -1)))
        L = {"cap": 0.18, "short": 0.42, "elbow": 1.05, "threeq": 1.55, "long": 2.0}
        for k, lim in L.items():
            keep = (armpos >= 0) & (armpos <= lim) | (torso & (np.abs(bv[:, 0]) > abs(J["l-shoulder"][0]) - 0.03) & (y > J["l-shoulder"][1] - 0.09))
            add(f"sleeve-{k}", piece(bv, bf, vn, keep, 0.0075, 1))
        # loose jacket sleeves and torso
        add("jacket-sleeves", piece(bv, bf, vn, (armpos >= 0) & (armpos <= 1.99) | (torso & (np.abs(bv[:, 0]) > abs(J["l-shoulder"][0]) - 0.035) & (y > J["l-shoulder"][1] - 0.1)), 0.017, 3))
        for kind in ["suit", "tails", "vest"]:
            lo = (crotch + 0.02) if kind == "suit" else (waist - 0.01 if kind == "tails" else waist - 0.06)
            cut = bv[:, 2] > J["neck"][2] - 0.01
            depth = {"suit": J["spine-3"][1] + 0.02, "tails": J["spine-3"][1] + 0.0, "vest": J["spine-2"][1] - 0.01}[kind]
            vcut = cut & (y > depth + (J["neck"][1] - depth) * (np.abs(bv[:, 0]) / 0.075)) & (y < J["neck"][1] + 0.05)
            keep = (torso | (neck & (y < J["neck"][1] - 0.01))) & (y > lo) & ~vcut & (y < J["neck"][1] + 0.0)
            if kind == "vest":
                keep &= ~((np.abs(bv[:, 0]) > abs(J["l-shoulder"][0]) - 0.04) & (y > J["spine-1"][1] - 0.02))
            add(f"jacket-{kind}", piece(bv, bf, vn, keep, 0.018 if kind != "vest" else 0.013, 3))
        # shirt V showing in the jacket opening (white), waistcoat front for tails
        add("shirt-front", piece(bv, bf, vn, torso & (bv[:, 2] > J["neck"][2] - 0.03) & (y > waist - 0.02) & (y < J["neck"][1] - 0.01) & (np.abs(bv[:, 0]) < 0.1), 0.012, 1))
        # white waistcoat front (tail suit)
        add("waistcoat", piece(bv, bf, vn, torso & (bv[:, 2] > J["neck"][2] - 0.04) & (y > waist - 0.075) & (y < J["spine-1"][1] + 0.03), 0.015, 2))
        # trousers: pelvis + legs, loose straight legs
        legs = thigh | shin | (foot & (y > J["l-ankle"][1] - 0.005))
        keep = (legs | (torso & (y < waist + 0.02))) & ~(foot & (y < J["l-ankle"][1] - 0.005))
        side = lambda v, s: (np.sign(v[:, 0]) == (1 if s == "l" else -1)) & (v[:, 1] < crotch + 0.04)
        leg_len = J["l-upper-leg"][1] - J["l-ankle"][1]
        rmin = lambda t: (0.095 - 0.03 * t) * (H / 1.75)
        add("trousers", piece(bv, bf, vn, keep, 0.012, 3, radial_loosen(J, side, rmin)))
        # leotard / tights region under skirts (pelvis) for dresses
        add("briefs", piece(bv, bf, vn, (torso & (y < waist - 0.02)) | (thigh & (y > crotch - 0.01)), 0.009, 3))
        # shoes: feet below the ankle, smoothed into a shoe shape
        import shoes as SH
        for st in ["oxford", "court", "sandal"]:
            add(f"shoe-{st}", SH.make(bv, J, st))
        add("socks", piece(bv, bf, vn, shin & (y < J["l-ankle"][1] + 0.11), 0.004, 1))
        # hair cap: scalp (head vertices above the ears / behind the face)
        hd, h2 = J["head"], J["head-2"]
        scalp = is_("head") & ((bv[:, 1] > hd[1] + (h2[1] - hd[1]) * 0.55) | ((bv[:, 2] < hd[2] - 0.035) & (bv[:, 1] > hd[1] - 0.02)))
        add("hair", piece(bv, bf, vn, scalp, 0.009, 4))
        # torso profile for procedural skirts / jacket hems (half width, front, back depth per height)
        prof = []
        for yy in np.linspace(crotch - 0.05, J["neck"][1], 40):
            s = torso & (np.abs(y - yy) < 0.012)
            if s.sum() < 6:
                continue
            p = bv[s]
            prof.append([round(float(yy), 4), round(float(np.abs(p[:, 0]).max()), 4), round(float(p[:, 2].max()), 4), round(float(-p[:, 2].min()), 4)])
        hips = bv[(y < crotch + 0.12) & (y > crotch - 0.12)]
        meta[name] = {
            "height": round(float(H), 3),
            "waist": round(float(waist), 4),
            "crotch": round(float(crotch), 4),
            "joints": {k: [round(float(c), 4) for c in J[k]] for k in ["neck", "head", "head-2", "l-shoulder", "r-shoulder", "l-knee", "l-ankle", "r-ankle", "spine-1", "spine-2", "spine-3", "pelvis"]},
            "profile": prof,
            "hipR": round(float(np.abs(hips[:, 0]).max()), 4),
            "parts": sorted(parts),
            "feet": SH.feet_meta(bv, J),
        }
        scene.export(f"{OUT}/{name}.glb")
        print(name, "H", round(float(H), 3), "parts", len(parts))
    json.dump(meta, open(f"{OUT}/meta.json", "w"))


if __name__ == "__main__":
    main()
