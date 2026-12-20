"""Dance shoes built around the (flat) foot of a body: oxford, court shoe, strappy sandal.

All are made on the unposed foot; the site lifts the heel at load time and adds the heel itself.
"""
import numpy as np, trimesh
from trimesh.intersections import mesh_plane


def _smooth_boundary(v, f, it=12, lam=0.55):
    e = np.sort(np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), axis=1)
    u, c = np.unique(e, axis=0, return_counts=True)
    b = u[c == 1]
    for _ in range(it):
        acc = np.zeros_like(v); n = np.zeros(len(v))
        np.add.at(acc, b[:, 0], v[b[:, 1]]); np.add.at(acc, b[:, 1], v[b[:, 0]])
        np.add.at(n, b[:, 0], 1); np.add.at(n, b[:, 1], 1)
        m = n > 0
        v[m] += lam * (acc[m] / n[m][:, None] - v[m])
    return v


def _taubin(v, f, it=6):
    e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.vstack([e, e[:, ::-1]])
    for k in range(it * 2):
        acc = np.zeros_like(v); n = np.zeros(len(v))
        np.add.at(acc, e[:, 0], v[e[:, 1]]); np.add.at(n, e[:, 0], 1)
        v = v + (0.5 if k % 2 == 0 else -0.53) * (acc / np.maximum(n, 1)[:, None] - v)
    return v


def foot_info(bv, J, sd):
    sign = 1 if sd == "l" else -1
    a = J[f"{sd}-ankle"]
    sel = (np.sign(bv[:, 0]) == sign) & (bv[:, 1] < a[1] + 0.015)
    p = bv[sel]
    heelZ, toeZ = p[:, 2].min(), p[:, 2].max()
    return {"sel": sel, "pts": p, "heelZ": heelZ, "toeZ": toeZ, "ballZ": heelZ + 0.73 * (toeZ - heelZ), "x": a[0], "ankleY": a[1]}


def profile(fi, n=48):
    """Half-width and height of the foot along its length (smoothed)."""
    p = fi["pts"]; hz, tz = fi["heelZ"], fi["toeZ"]
    zs = np.linspace(hz, tz, n)
    w = np.zeros(n); h = np.zeros(n); cx = np.zeros(n)
    for i, z in enumerate(zs):
        s = np.abs(p[:, 2] - z) < (tz - hz) / n * 1.5
        q = p[s] if s.sum() > 3 else p[np.argsort(np.abs(p[:, 2] - z))[:6]]
        w[i] = (q[:, 0].max() - q[:, 0].min()) / 2; cx[i] = (q[:, 0].max() + q[:, 0].min()) / 2; h[i] = q[:, 1].max()
    k = np.ones(5) / 5
    w = np.convolve(np.pad(w, 2, mode="edge"), k, "valid"); h = np.convolve(np.pad(h, 2, mode="edge"), k, "valid"); cx = np.convolve(np.pad(cx, 2, mode="edge"), k, "valid")
    t = (zs - hz) / (tz - hz)
    # round toe and heel ends
    w *= np.sqrt(np.clip(1 - ((t - 0.5) / 0.5) ** 8, 0.05, 1)) 
    return zs, w, h, cx


def last(fi, scale=(1.1, 1.0, 1.04), lift=0.0, n=48, m=40):
    """Smooth shoe last lofted from the foot's cross-sections (flat bottom, rounded top)."""
    zs, w, h, cx = profile(fi, n)
    w = w * scale[0] + 0.004; h = h * scale[1] + 0.006
    zc = (zs[0] + zs[-1]) / 2; zs = zc + (zs - zc) * scale[2]
    V = []
    for i in range(n):
        for j in range(m):
            a = 2 * np.pi * j / m
            c, s_ = np.cos(a), np.sin(a)
            e = 2.6
            px = np.sign(c) * abs(c) ** (2 / e)
            py = np.sign(s_) * abs(s_) ** (2 / e)
            y = (py + 1) / 2 * h[i] if py > -0.2 else 0.0 + (py + 1) * 0.004
            V.append([cx[i] + px * w[i], y + lift, zs[i]])
    V = np.array(V)
    F = []
    for i in range(n - 1):
        for j in range(m):
            a = i * m + j; b = i * m + (j + 1) % m; c = a + m; d = b + m
            F += [[a, c, b], [b, c, d]]
    # end caps
    V = np.vstack([V, [[cx[0], h[0] * 0.4, zs[0] - 0.003], [cx[-1], h[-1] * 0.4, zs[-1] + 0.003]]])
    i0, i1 = len(V) - 2, len(V) - 1
    for j in range(m):
        F.append([i0, j, (j + 1) % m])
        F.append([i1, (n - 1) * m + (j + 1) % m, (n - 1) * m + j])
    return V, np.array(F)


def keep_faces(v, f, keep_vert):
    fm = keep_vert[f].all(1)
    f = f[fm]
    used = np.unique(f); r = -np.ones(len(v), int); r[used] = np.arange(len(used))
    v2 = v[used].copy(); f2 = r[f]
    v2 = _smooth_boundary(v2, f2)
    return trimesh.Trimesh(v2, f2, process=False)


def tube(pts, r, sides=10):
    """Smooth round tube along a polyline."""
    pts = np.asarray(pts); n = len(pts)
    V = []
    for i in range(n):
        t = pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]
        t /= np.linalg.norm(t) + 1e-9
        up = np.array([0, 1.0, 0]) if abs(t[1]) < 0.9 else np.array([1.0, 0, 0])
        a = np.cross(t, up); a /= np.linalg.norm(a); b = np.cross(t, a)
        for k in range(sides):
            ang = 2 * np.pi * k / sides
            V.append(pts[i] + r * (np.cos(ang) * a + np.sin(ang) * b))
    F = []
    for i in range(n - 1):
        for k in range(sides):
            p0 = i * sides + k; p1 = i * sides + (k + 1) % sides
            F += [[p0, p0 + sides, p1], [p1, p0 + sides, p1 + sides]]
    return trimesh.Trimesh(np.array(V), np.array(F), process=False)


def sole(fi, thick=0.006, scale=1.06):
    """Flat sole following the foot outline, rounded toe and heel."""
    zs, w, h, cx = profile(fi, 40)
    zc = (zs[0] + zs[-1]) / 2
    left = [(cx[i] - w[i] * scale - 0.004, zc + (zs[i] - zc) * 1.03) for i in range(len(zs))]
    right = [(cx[i] + w[i] * scale + 0.004, zc + (zs[i] - zc) * 1.03) for i in range(len(zs))][::-1]
    from shapely.geometry import Polygon
    poly = Polygon(left + right).buffer(0.003, resolution=8).simplify(0.0005)
    m = trimesh.creation.extrude_polygon(poly, thick)
    v = m.vertices.copy()
    v = np.c_[v[:, 0], v[:, 2], v[:, 1]]
    return trimesh.Trimesh(v, m.faces[:, ::-1], process=False)


def strap_at(fi, scale, t, tilt=0.0, r=0.0035, ymin=0.006, lift=0.0):
    """Tube arching over the last at fraction t of the foot length; tilt slants it."""
    zs, w, h, cx = profile(fi)
    w = w * scale[0] + 0.006; h = h * scale[1] + 0.008
    i = int(np.clip(t, 0, 1) * (len(zs) - 1))
    pts = []
    for k in range(25):
        a = np.pi * k / 24
        c, s_ = np.cos(a), np.sin(a)
        px = np.sign(c) * abs(c) ** (2 / 2.6); py = abs(s_) ** (2 / 2.6)
        y = max(ymin, (py + 1) / 2 * h[i]) + lift
        pts.append([cx[i] + px * w[i], y, zs[i] + tilt * px * 0.05])
    pts = np.array(pts)
    return tube(pts, r)


def make(bv, J, style):
    out = []
    for sd in "lr":
        fi = foot_info(bv, J, sd)
        hz, tz = fi["heelZ"], fi["toeZ"]
        L = tz - hz
        if style == "oxford":
            sc = (1.1, 1.0, 1.05)
            v, f = last(fi, sc)
            m = keep_faces(v, f, v[:, 1] < fi["ankleY"] - 0.006)
            out.append(m)
            out.append(sole(fi, 0.009))
        elif style == "court":
            sc = (1.06, 0.97, 1.04)
            v, f = last(fi, sc)
            z = v[:, 2]; y = v[:, 1]
            top = np.interp(z, [hz, hz + 0.2 * L, hz + 0.6 * L, tz], [0.06, 0.055, 0.03, 0.03])
            out.append(keep_faces(v, f, ~((y > top) & (z < hz + 0.66 * L))))
            out.append(sole(fi, 0.005))
            out.append(strap_at(fi, sc, 0.33, 0.0, 0.0025))
        else:  # strappy sandal
            sc = (1.03, 0.95, 1.02)
            v, f = last(fi, sc)
            z = v[:, 2]; y = v[:, 1]
            out.append(sole(fi, 0.006))
            out.append(keep_faces(v, f, (z < hz + 0.2 * L) & (y < 0.06)))
            for t, tl in [(0.7, -0.3), (0.77, 0.3), (0.84, -0.3), (0.9, 0.3)]:
                out.append(strap_at(fi, sc, t, tl, 0.0042))
            out.append(strap_at(fi, sc, 0.48, 1.2, 0.0036))
            out.append(strap_at(fi, sc, 0.48, -1.2, 0.0036))
            out.append(strap_at(fi, sc, 0.22, 0.0, 0.0032, ymin=0.045))
    return trimesh.util.concatenate([m for m in out if m is not None])


def feet_meta(bv, J):
    res = {}
    for sd in "lr":
        fi = foot_info(bv, J, sd)
        res[sd] = {k: round(float(fi[k]), 4) for k in ["heelZ", "toeZ", "ballZ", "x", "ankleY"]}
    return res
