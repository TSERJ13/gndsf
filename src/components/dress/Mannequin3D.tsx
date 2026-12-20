"use client";

import { useEffect, useRef } from "react";
import type * as THREE_NS from "three";

// A small procedural 3D mannequin for the dress-code page: body, garments,
// tie, hair and shoes are built from simple shapes, so any outfit from the
// rules can be shown without image files. Drag sideways to turn it.

export type Sleeve = "none" | "cap" | "short" | "elbow" | "threeq" | "long" | "puffShort" | "puffLong";
export type Neck = "round" | "boat" | "square" | "v" | "sweetheart" | "collar" | "polo" | "open";
export type Outfit = {
  gender: "M" | "F";
  child?: boolean;
  top?: { kind: "shirt" | "polo" | "blouse" | "bodice" | "bra" | "latinShirt"; color: string; sleeve: Sleeve; neck?: Neck };
  jacket?: { kind: "suit" | "tails" | "vest"; color: string };
  tie?: { kind: "tie" | "bow"; color: string };
  bottom?:
    | { kind: "trousers"; color: string; stripe?: boolean }
    | { kind: "skirt"; color: string; length: "long" | "knee" | "short"; flare: number; pleats?: number; basque?: boolean; waist?: number; fringe?: boolean };
  hair?: "short" | "ponytail" | "bun";
  shoes?: { color: string; heel: number };
  socks?: string;
  skin?: string;
};

const SKIN = "#e7c1a3";

export default function Mannequin3D({ outfit, className, label }: { outfit: Outfit; className?: string; label?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ build: (o: Outfit) => void } | null>(null);
  const latest = useRef(outfit);
  latest.current = outfit;

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      const THREE = await import("three");
      if (disposed || !host.current) return;
      const el = host.current;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      el.appendChild(renderer.domElement);
      renderer.domElement.style.touchAction = "pan-y";
      renderer.domElement.style.cursor = "grab";

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
      camera.position.set(0, 1.0, 4.4);
      camera.lookAt(0, 0.9, 0);

      scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc4ba, 1.15));
      const key = new THREE.DirectionalLight(0xffffff, 1.7);
      key.position.set(2, 3, 3);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0xffe8d8, 0.9);
      rim.position.set(-2.5, 2, -2.5);
      scene.add(rim);

      // soft round floor shadow
      const sh = document.createElement("canvas");
      sh.width = sh.height = 128;
      const g = sh.getContext("2d")!;
      const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      grad.addColorStop(0, "rgba(0,0,0,0.28)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0.001;
      scene.add(floor);

      const figure = new THREE.Group();
      scene.add(figure);
      figure.rotation.y = -0.3;

      // frame the whole figure (arms spread) so it fills the view on any screen
      let aspect = 1;
      const fit = () => {
        const prevY = figure.rotation.y;
        figure.rotation.y = 0;
        const box = new THREE.Box3().setFromObject(figure);
        figure.rotation.y = prevY;
        if (box.isEmpty()) return;
        const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
        const t = Math.tan((camera.fov * Math.PI) / 360);
        const dist = Math.max((size.y * 1.12) / (2 * t), (size.x * 1.08) / (2 * t * aspect)) + size.z;
        camera.position.set(0, c.y + size.y * 0.04, dist);
        camera.lookAt(0, c.y, 0);
      };
      const build = (o: Outfit) => {
        figure.traverse((m) => {
          const mesh = m as THREE_NS.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material as THREE_NS.Material | undefined;
          if (mat) mat.dispose();
        });
        figure.clear();
        buildFigure(THREE, figure, o);
        fit();
      };
      api.current = { build };
      build(latest.current);

      const resize = () => {
        const w = el.clientWidth, h = el.clientHeight;
        aspect = w / Math.max(h, 1);
        fit();
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        camera.aspect = w / Math.max(h, 1);
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(el);

      // drag to turn; slow auto-turn when idle
      let dragging = false, lastX = 0, idleAt = 0, vel = 0;
      const down = (e: PointerEvent) => { e.preventDefault(); dragging = true; lastX = e.clientX; renderer.domElement.style.cursor = "grabbing"; document.body.style.userSelect = "none"; };
      const move = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        lastX = e.clientX;
        vel = dx * 0.012;
        figure.rotation.y += vel;
      };
      const up = () => { if (!dragging) return; dragging = false; idleAt = performance.now(); renderer.domElement.style.cursor = "grab"; document.body.style.userSelect = ""; };
      renderer.domElement.addEventListener("pointerdown", down);
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);

      let visible = true;
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
      io.observe(el);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let raf = 0;
      const tick = (t: number) => {
        raf = requestAnimationFrame(tick);
        if (!visible) return;
        if (!dragging) {
          vel *= 0.92;
          figure.rotation.y += vel;
          if (!reduce && t - idleAt > 2500) figure.rotation.y += 0.004;
        }
        renderer.render(scene, camera);
      };
      raf = requestAnimationFrame(tick);

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        renderer.domElement.removeEventListener("pointerdown", down);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        figure.traverse((m) => {
          const mesh = m as THREE_NS.Mesh;
          mesh.geometry?.dispose();
          (mesh.material as THREE_NS.Material | undefined)?.dispose();
        });
        renderer.dispose();
        renderer.domElement.remove();
        api.current = null;
      };
    })();
    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  useEffect(() => {
    api.current?.build(outfit);
  }, [outfit]);

  return <div ref={host} role="img" aria-label={label} className={className} />;
}

// ───────────────────────── figure builder ─────────────────────────
// The body is made of smooth parametric surfaces: a torso of stacked
// rounded cross-sections and tapered limbs. Garments reuse the same
// surfaces slightly inflated, so they sit on the body like real clothes.
// Pose: arms spread out sideways, like the figures in the WDSF tables.

type T = typeof THREE_NS;
type V3 = THREE_NS.Vector3;
type Ring = [y: number, w: number, dF: number, dB: number]; // half-width, front and back depth

const TORSO_M: Ring[] = [
  [0.84, 0.15, 0.1, 0.11], [0.9, 0.165, 0.11, 0.125], [0.96, 0.17, 0.11, 0.125], [1.03, 0.158, 0.1, 0.105], [1.1, 0.152, 0.1, 0.1],
  [1.18, 0.162, 0.115, 0.105], [1.26, 0.178, 0.125, 0.11], [1.34, 0.192, 0.122, 0.112], [1.41, 0.2, 0.105, 0.105], [1.455, 0.17, 0.085, 0.09], [1.485, 0.09, 0.06, 0.06], [1.5, 0.055, 0.048, 0.05],
];
const TORSO_F: Ring[] = [
  [0.84, 0.15, 0.1, 0.115], [0.9, 0.172, 0.11, 0.135], [0.96, 0.178, 0.108, 0.135], [1.03, 0.148, 0.095, 0.105], [1.09, 0.128, 0.088, 0.09],
  [1.16, 0.135, 0.098, 0.09], [1.22, 0.148, 0.128, 0.095], [1.27, 0.152, 0.135, 0.098], [1.33, 0.152, 0.11, 0.098], [1.4, 0.163, 0.095, 0.095], [1.45, 0.14, 0.078, 0.082], [1.48, 0.075, 0.052, 0.055], [1.5, 0.048, 0.044, 0.046],
];

function smooth(t: number) { return t * t * (3 - 2 * t); }

function ringAt(rings: Ring[], y: number): Ring {
  if (y <= rings[0][0]) return rings[0];
  for (let i = 1; i < rings.length; i++) {
    if (y <= rings[i][0]) {
      const a = rings[i - 1], b = rings[i];
      const k = smooth((y - a[0]) / (b[0] - a[0]));
      return [y, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
    }
  }
  return rings[rings.length - 1];
}

/** Surface of stacked rounded rings between two heights; `inflate` pushes it outwards. */
function torsoGeo(THREE: T, rings: Ring[], from: number, to: number, inflate: number, opts: { flare?: number; arc?: [number, number] } = {}) {
  const rows = Math.max(8, Math.round((to - from) * 90)), cols = 72;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const y = from + ((to - from) * i) / rows;
    const [, w, dF, dB] = ringAt(rings, y);
    const fl = opts.flare ? opts.flare * Math.max(0, (to - y) / (to - from)) : 0;
    for (let j = 0; j <= cols; j++) {
      const a = opts.arc ? opts.arc[0] + ((opts.arc[1] - opts.arc[0]) * j) / cols : (j / cols) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      // superellipse: a little squarer than an ellipse, like a real ribcage
      const e = 2.5;
      const px = Math.sign(c) * Math.pow(Math.abs(c), 2 / e);
      const pz = Math.sign(s) * Math.pow(Math.abs(s), 2 / e);
      const d = s > 0 ? dF : dB;
      pos.push(px * (w + inflate + fl), y, pz * (d + inflate + fl));
      uv.push(j / cols, i / rows);
    }
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j, b = a + cols + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A tapered tube from `a` to `b`; profile = [t (0..1), radius] pairs. */
function limbGeo(THREE: T, a: V3, b: V3, profile: [number, number][], inflate = 0, t0 = 0, t1 = 1, capped = true) {
  const len = a.distanceTo(b);
  const rAt = (t: number) => {
    for (let i = 1; i < profile.length; i++)
      if (t <= profile[i][0]) {
        const [ta, ra] = profile[i - 1], [tb, rb] = profile[i];
        return ra + (rb - ra) * smooth((t - ta) / (tb - ta));
      }
    return profile[profile.length - 1][1];
  };
  const pts: THREE_NS.Vector2[] = [];
  const n = 28;
  if (capped && t0 === 0) pts.push(new THREE.Vector2(0.0001, 0 - (rAt(0) + inflate) * 0.6));
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    pts.push(new THREE.Vector2(rAt(t) + inflate, t * len));
  }
  if (capped && t1 === 1) pts.push(new THREE.Vector2(0.0001, len + (rAt(1) + inflate) * 0.6));
  const g = new THREE.LatheGeometry(pts, 40);
  // lathe grows along +Y from the origin: rotate onto a→b
  const dir = new THREE.Vector3().subVectors(b, a).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q));
  g.translate(a.x, a.y, a.z);
  return g;
}

function buildFigure(THREE: T, root: THREE_NS.Group, o: Outfit) {
  const F = o.gender === "F";
  const fig = new THREE.Group();
  fig.scale.setScalar(o.child ? 0.84 : 1);
  root.add(fig);
  const skinC = o.skin ?? SKIN;
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  const skin = new THREE.MeshPhysicalMaterial({ color: skinC, roughness: 0.48, sheen: 0.3, sheenColor: new THREE.Color("#ffd9c2"), clearcoat: 0.05 });
  const fabric = (c: string, satin = false) =>
    new THREE.MeshPhysicalMaterial({ color: c, roughness: satin ? 0.38 : 0.78, sheen: satin ? 1 : 0.6, sheenRoughness: satin ? 0.3 : 0.6, sheenColor: new THREE.Color(c).lerp(new THREE.Color("#ffffff"), 0.35), side: THREE.DoubleSide });
  const shiny = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.25, metalness: 0.1 });
  const add = (g: THREE_NS.BufferGeometry, m: THREE_NS.Material) => {
    const mesh = new THREE.Mesh(g, m);
    fig.add(mesh);
    return mesh;
  };
  const rings = F ? TORSO_F : TORSO_M;
  const front = (y: number, inf = 0) => ringAt(rings, y)[2] + inf;

  // ── skeleton points (T-pose, arms slightly lowered) ──
  const sh = F ? 0.168 : 0.195; // shoulder joint x
  const armDrop = 0.2; // radians below horizontal
  const upper = F ? 0.27 : 0.3, fore = F ? 0.25 : 0.27;
  const arm = (side: number) => {
    const s = v(side * sh, 1.425, 0);
    const dir = v(side * Math.cos(armDrop), -Math.sin(armDrop), 0);
    const e = s.clone().addScaledVector(dir, upper);
    const w = e.clone().addScaledVector(dir, fore);
    return { s, e, w, dir };
  };
  const hipX = F ? 0.085 : 0.09;
  const leg = (side: number) => ({ h: v(side * hipX, 0.93, 0), k: v(side * (hipX + 0.004), 0.5, 0.008), a: v(side * (hipX + 0.01), 0.085, 0) });
  const ARM_U: [number, number][] = F ? [[0, 0.043], [0.15, 0.042], [0.6, 0.033], [1, 0.03]] : [[0, 0.052], [0.2, 0.05], [0.6, 0.042], [1, 0.036]];
  const ARM_F: [number, number][] = F ? [[0, 0.031], [0.25, 0.033], [1, 0.022]] : [[0, 0.037], [0.3, 0.039], [1, 0.027]];
  const THIGH: [number, number][] = F ? [[0, 0.085], [0.25, 0.08], [0.75, 0.058], [1, 0.047]] : [[0, 0.085], [0.3, 0.078], [0.8, 0.058], [1, 0.05]];
  const SHIN: [number, number][] = F ? [[0, 0.047], [0.28, 0.054], [0.75, 0.034], [1, 0.028]] : [[0, 0.05], [0.25, 0.058], [0.75, 0.038], [1, 0.032]];

  // ── body ──
  add(torsoGeo(THREE, rings, 0.84, 1.5, 0), skin);
  add(limbGeo(THREE, v(0, 1.47, 0), v(0, 1.6, 0.005), [[0, 0.05], [0.5, 0.042], [1, 0.044]]), skin);
  // head: skull + jaw + nose + ears
  const skull = add(new THREE.SphereGeometry(0.1, 40, 30), skin);
  skull.position.set(0, 1.675, -0.004);
  skull.scale.set(0.92, 1.06, 1.06);
  const jaw = add(new THREE.SphereGeometry(0.078, 32, 24), skin);
  jaw.position.set(0, 1.622, 0.014);
  jaw.scale.set(0.95, 1.0, 1.0);
  const nose = add(new THREE.ConeGeometry(0.013, 0.034, 12), skin);
  nose.position.set(0, 1.655, 0.1);
  nose.rotation.x = Math.PI / 2 - 0.35;
  [-1, 1].forEach((sd) => {
    const ear = add(new THREE.SphereGeometry(0.018, 14, 10), skin);
    ear.position.set(sd * 0.09, 1.66, -0.005);
    ear.scale.set(0.45, 1, 0.8);
  });
  const arms = [-1, 1].map((sd) => {
    const A = arm(sd);
    add(new THREE.SphereGeometry(ARM_U[0][1] * 1.08, 24, 18), skin).position.copy(A.s);
    add(limbGeo(THREE, A.s, A.e, ARM_U, 0, 0, 1, false), skin);
    add(new THREE.SphereGeometry(ARM_F[0][1] * 1.05, 20, 14), skin).position.copy(A.e);
    add(limbGeo(THREE, A.e, A.w, ARM_F), skin);
    // hand: palm + fingers + thumb, palm facing down/forward
    const palm = add(new THREE.SphereGeometry(0.036, 20, 14), skin);
    palm.position.copy(A.w).addScaledVector(A.dir, 0.045);
    palm.scale.set(1.25, 0.42, 0.95);
    palm.rotation.z = sd * -armDrop;
    const fingers = add(new THREE.CapsuleGeometry(0.018, 0.05, 6, 10), skin);
    fingers.position.copy(A.w).addScaledVector(A.dir, 0.1);
    fingers.rotation.z = sd * (Math.PI / 2 - armDrop);
    fingers.scale.set(1.6, 1, 0.55);
    const thumb = add(new THREE.CapsuleGeometry(0.01, 0.03, 4, 8), skin);
    thumb.position.copy(A.w).addScaledVector(A.dir, 0.04).add(v(0, 0.004, 0.032));
    thumb.rotation.set(0.6, 0, sd * 1.1);
    return A;
  });
  const legs = [-1, 1].map((sd) => {
    const L = leg(sd);
    add(limbGeo(THREE, L.h, L.k, THIGH, 0, 0, 1, false), skin);
    add(new THREE.SphereGeometry(0.05, 18, 14), skin).position.copy(L.k);
    add(limbGeo(THREE, L.k, L.a, SHIN), skin);
    return L;
  });

  // ── shoes ──
  const shoe = o.shoes ?? { color: "#151515", heel: 0.02 };
  legs.forEach((L) => {
    const heel = shoe.heel;
    const sm = shiny(shoe.color);
    const body = add(new THREE.CapsuleGeometry(0.036, 0.13, 8, 16), sm);
    body.position.set(L.a.x, 0.035 + heel * 0.55, 0.045);
    body.rotation.x = Math.PI / 2 - heel * 3;
    body.scale.set(1.05, 1, F ? 0.62 : 0.78);
    if (F && heel > 0.03) {
      const h = add(new THREE.CylinderGeometry(0.008, 0.012, heel + 0.01, 10), sm);
      h.position.set(L.a.x, (heel + 0.01) / 2, -0.03);
    } else {
      const h = add(new THREE.BoxGeometry(0.06, Math.max(heel, 0.018), 0.05), sm);
      h.position.set(L.a.x, Math.max(heel, 0.018) / 2, -0.03);
    }
    if (o.socks) add(limbGeo(THREE, v(L.a.x, 0.075 + heel * 0.5, 0), v(L.a.x, 0.16 + heel * 0.5, 0), [[0, 0.034], [1, 0.033]], 0.004, 0, 1, false), fabric(o.socks));
  });

  // ── trousers ──
  if (o.bottom?.kind === "trousers") {
    const tm = fabric(o.bottom.color);
    add(torsoGeo(THREE, rings, 0.84, 1.07, 0.012), tm);
    legs.forEach((L, i) => {
      // straight trouser leg: envelope around thigh+shin, slight taper, a little break at the shoe
      const top = L.h.clone().add(v(0, 0.02, 0));
      const bottom = v(L.a.x, 0.06, 0.006);
      add(limbGeo(THREE, top, bottom, [[0, 0.095], [0.3, 0.088], [0.55, 0.074], [1, 0.066]], 0, 0, 1, false), tm);
      // front crease
      const crease = add(new THREE.BoxGeometry(0.004, 0.8, 0.006), fabric(darker(o.bottom!.color)));
      crease.position.set(L.k.x, 0.47, 0.074);
      if ((o.bottom as { stripe?: boolean }).stripe) {
        const st = add(new THREE.BoxGeometry(0.008, 0.86, 0.01), shiny("#2c2c2c"));
        st.position.set(L.k.x + (i ? 1 : -1) * 0.084, 0.49, 0);
      }
    });
  }

  // ── top ──
  const top = o.top;
  const skinMat = skin;
  if (top) {
    const tm = fabric(top.color, top.kind === "bodice" || top.kind === "bra");
    if (top.kind === "bra") {
      // fitted crop top following the bust, with thin straps
      add(torsoGeo(THREE, rings, 1.19, 1.335, 0.006), tm);
      [-1, 1].forEach((sd) => {
        add(limbGeo(THREE, v(sd * 0.065, 1.33, front(1.33, 0.004)), v(sd * 0.09, 1.475, 0.02), [[0, 0.007], [1, 0.006]], 0, 0, 1, false), tm);
        add(limbGeo(THREE, v(sd * 0.09, 1.475, -0.02), v(sd * 0.075, 1.33, -ringAt(rings, 1.33)[3] - 0.004), [[0, 0.006], [1, 0.007]], 0, 0, 1, false), tm);
      });
    } else {
      // a top worn with a skirt is tucked into its waistband
      const skirtWaist = o.bottom?.kind === "skirt" ? o.bottom.waist ?? (F ? 1.08 : 1.05) : null;
      const from = skirtWaist ? skirtWaist - 0.015 : top.kind === "bodice" ? 0.86 : 0.93;
      add(torsoGeo(THREE, rings, from, 1.485, 0.008), tm);
      const neck = top.kind === "latinShirt" ? "open" : top.neck ?? (top.kind === "polo" ? "polo" : top.kind === "shirt" ? "collar" : "round");
      neckline(THREE, fig, neck, front, skinMat, tm);
      if (top.kind === "shirt" || top.kind === "latinShirt") {
        for (let k = 0; k < 6; k++) {
          const b = add(new THREE.SphereGeometry(0.006, 8, 6), shiny("#e8e8e8"));
          const y = 1.4 - k * 0.075;
          b.position.set(0, y, front(y, 0.012));
        }
      }
    }
    if (top.sleeve !== "none") arms.forEach((A) => sleeve(THREE, fig, A, top.sleeve, tm, ARM_U, ARM_F, 0.008));
  }

  // ── jacket / tails / vest ──
  if (o.jacket) {
    const jm = fabric(o.jacket.color);
    const shirtC = top?.color ?? "#ffffff";
    if (o.jacket.kind === "vest") {
      add(torsoGeo(THREE, rings, 0.98, 1.45, 0.018), jm);
      vOpening(THREE, fig, front, shirtC, 0.018, 1.2);
    } else {
      const from = o.jacket.kind === "tails" ? 1.08 : 0.8;
      add(torsoGeo(THREE, rings, from, 1.485, 0.022, { flare: o.jacket.kind === "suit" ? 0.012 : 0 }), jm);
      arms.forEach((A) => sleeve(THREE, fig, A, "long", jm, ARM_U, ARM_F, 0.02));
      vOpening(THREE, fig, front, o.jacket.kind === "tails" ? "#f6f6f4" : shirtC, 0.022, o.jacket.kind === "tails" ? 1.12 : 1.13);
      lapels(THREE, fig, front, jm);
      if (o.jacket.kind === "suit") {
        [1.05, 0.95].forEach((y) => add(new THREE.SphereGeometry(0.008, 10, 8), shiny("#222")).position.set(0, y, front(y, 0.028)));
        [-1, 1].forEach((sd) => {
          const flap = add(new THREE.BoxGeometry(0.075, 0.016, 0.006), jm);
          flap.position.set(sd * 0.1, 0.93, front(0.93, 0.03) - 0.012);
        });
      } else {
        // white waistcoat points showing below the front cut + tails at the back
        add(torsoGeo(THREE, rings, 0.99, 1.1, 0.026, { arc: [Math.PI * 0.2, Math.PI * 0.8] }), fabric("#f6f6f4"));
        [-1, 1].forEach((sd) => {
          const g = new THREE.BoxGeometry(0.1, 0.62, 0.012, 1, 8, 1);
          const p = g.attributes.position as THREE_NS.BufferAttribute;
          for (let i = 0; i < p.count; i++) {
            const y = p.getY(i), k = (0.31 - y) / 0.62; // 0 top → 1 bottom
            p.setX(i, p.getX(i) * (1 - 0.45 * k));
            p.setZ(i, p.getZ(i) - 0.03 * k * k);
          }
          g.computeVertexNormals();
          const tail = add(g, jm);
          tail.position.set(sd * 0.065, 0.79, -ringAt(rings, 1.0)[3] - 0.035);
        });
      }
    }
  }

  // ── tie ──
  if (o.tie) {
    const tc = new THREE.MeshPhysicalMaterial({ color: o.tie.color, roughness: 0.35, sheen: 1, sheenColor: new THREE.Color("#ffffff") });
    const z = front(1.44, 0.016);
    if (o.tie.kind === "tie") {
      const knot = add(new THREE.ConeGeometry(0.018, 0.03, 4), tc);
      knot.position.set(0, 1.455, z);
      knot.rotation.x = Math.PI;
      const g = new THREE.BufferGeometry();
      const pts = [-0.014, 0.0, 0.014, 0.0, 0.03, -0.27, 0, -0.3, -0.03, -0.27];
      g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, pts[0], pts[1], 0, pts[2], pts[3], 0, pts[4], pts[5], 0, pts[6], pts[7], 0, pts[8], pts[9], 0], 3));
      g.setIndex([0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 1, 5]);
      g.computeVertexNormals();
      const blade = add(g, tc);
      blade.position.set(0, 1.44, front(1.3, 0.02));
      blade.rotation.x = -0.12;
    } else {
      [-1, 1].forEach((sd) => {
        const w = add(new THREE.ConeGeometry(0.022, 0.045, 4), tc);
        w.position.set(sd * 0.024, 1.455, z);
        w.rotation.z = sd * Math.PI / 2;
        w.scale.set(1, 1, 0.5);
      });
      add(new THREE.SphereGeometry(0.01, 10, 8), tc).position.set(0, 1.455, z + 0.003);
    }
  }

  // ── skirt ──
  if (o.bottom?.kind === "skirt") {
    const b = o.bottom;
    const waistY = b.waist ?? (F ? 1.08 : 1.05);
    const hemY = b.length === "long" ? 0.04 : b.length === "knee" ? 0.47 : 0.66;
    const h = waistY - hemY;
    const r0 = ringAt(rings, waistY);
    const rTop = r0[1] + 0.012;
    const spread = b.length === "long" ? 0.1 + b.flare * 0.34 : 0.18 + b.flare * 0.9;
    const rows = 26, cols = 160;
    const pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      // fitted over the hips, then flaring out like fabric
      const hip = Math.min(1, t / 0.18);
      for (let j = 0; j <= cols; j++) {
        const a = (j / cols) * Math.PI * 2;
        const base = rTop + 0.02 * Math.sin(hip * Math.PI / 2) + spread * h * Math.pow(Math.max(0, t - 0.08), 1.15);
        const fold = b.pleats ? 0.045 * Math.abs(Math.sin(a * b.pleats)) * (0.3 + t) : (0.03 + 0.02 * b.flare) * Math.sin(a * (5 + Math.round(b.flare * 3)) + t * 1.5) * t * t;
        const depth = (r0[2] + r0[3]) / (2 * r0[1]);
        const zs = depth + (1 - depth) * Math.min(1, t * 1.4);
        let y = waistY - h * t;
        // never tighter than the hips underneath
        const rb = y > 0.84 ? ringAt(rings, y) : null;
        const minR = rb ? Math.max(rb[1], Math.max(rb[2], rb[3]) / zs) * 1.1 + 0.016 : 0;
        const r = Math.max(base, minR) * (1 + fold);
        if (t > 0.9) y += Math.sin(a * (b.pleats || 6) + 0.6) * 0.016 * b.flare * (t - 0.9) * 10;
        pos.push(Math.cos(a) * r, y, Math.sin(a) * r * zs);
      }
    }
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < cols; j++) {
        const a = i * (cols + 1) + j, c = a + cols + 1;
        idx.push(a, c, a + 1, c, c + 1, a + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(g, fabric(b.color, true));
    // waistband over the hips, so the skirt joins the top without a gap
    add(torsoGeo(THREE, rings, waistY - 0.07, waistY + 0.008, 0.016), fabric(b.color, true));
    if (b.basque) {
      const pts = [new THREE.Vector2(-0.13, 0), new THREE.Vector2(0, -0.075), new THREE.Vector2(0.13, 0), new THREE.Vector2(0.13, 0.014), new THREE.Vector2(0, -0.06), new THREE.Vector2(-0.13, 0.014)];
      const m = add(new THREE.ShapeGeometry(new THREE.Shape(pts)), fabric(darker(b.color)));
      m.position.set(0, waistY + 0.02, front(waistY, 0.02) + 0.002);
    }
    if (b.fringe) {
      const fm = shiny(b.color);
      const hemR = rTop + 0.02 + spread * h * Math.pow(0.92, 1.15);
      for (let i = 0; i < 90; i++) {
        const a = (i / 90) * Math.PI * 2;
        const s = add(new THREE.CylinderGeometry(0.0025, 0.0025, 0.14, 4), fm);
        s.position.set(Math.cos(a) * hemR, hemY - 0.06, Math.sin(a) * hemR * 0.96);
        s.rotation.z = Math.cos(a) * 0.15;
        s.rotation.x = -Math.sin(a) * 0.15;
      }
    }
  }

  // ── hair (as in the drawings: boys short, girls bun or ponytail) ──
  const hair = o.hair ?? (F ? "bun" : "short");
  const hm = new THREE.MeshPhysicalMaterial({ color: F ? "#3a2217" : "#2a1b14", roughness: 0.55, sheen: 0.8, sheenColor: new THREE.Color("#7a5a44") });
  const cap = add(new THREE.SphereGeometry(0.106, 40, 24, 0, Math.PI * 2, 0, F ? Math.PI * 0.62 : Math.PI * 0.5), hm);
  cap.position.set(0, 1.682, -0.012);
  cap.scale.set(0.95, 1.07, 1.1);
  cap.rotation.x = F ? -0.5 : -0.35;
  if (F) {
    if (hair === "bun") {
      const bun = add(new THREE.SphereGeometry(0.048, 24, 18), hm);
      bun.position.set(0, 1.735, -0.105);
      bun.scale.set(1, 0.9, 0.85);
    } else {
      add(new THREE.SphereGeometry(0.03, 16, 12), hm).position.set(0, 1.71, -0.11);
      add(limbGeo(THREE, v(0, 1.7, -0.12), v(0, 1.5, -0.14), [[0, 0.03], [0.4, 0.035], [1, 0.008]]), hm);
    }
  }
}

function sleeve(THREE: T, fig: THREE_NS.Group, A: { s: V3; e: V3; w: V3; dir: V3 }, kind: Sleeve, m: THREE_NS.Material, U: [number, number][], Fp: [number, number][], inf: number) {
  const upperLen = A.s.distanceTo(A.e), foreLen = A.e.distanceTo(A.w), total = upperLen + foreLen;
  const lens: Record<Sleeve, number> = { none: 0, cap: 0.06, short: 0.13, elbow: upperLen + 0.02, threeq: upperLen + foreLen * 0.55, long: total, puffShort: 0.11, puffLong: total };
  const L = lens[kind];
  if (!L) return;
  const add = (g: THREE_NS.BufferGeometry) => { const mesh = new THREE.Mesh(g, m); fig.add(mesh); return mesh; };
  // shoulder cap so the sleeve joins the bodice
  add(new THREE.SphereGeometry(U[0][1] + inf + 0.006, 24, 16)).position.copy(A.s);
  const uEnd = Math.min(1, L / upperLen);
  add(limbGeo(THREE, A.s, A.e, U, inf + 0.004, 0, uEnd, false));
  if (L > upperLen) {
    add(new THREE.SphereGeometry(Fp[0][1] + inf + 0.006, 18, 12)).position.copy(A.e);
    const fEnd = Math.min(1, (L - upperLen) / foreLen);
    add(limbGeo(THREE, A.e, A.w, Fp.map(([t, r]) => [t, r + 0.006] as [number, number]), inf, 0, fEnd, false));
    if (fEnd >= 0.99) add(limbGeo(THREE, A.w.clone().addScaledVector(A.dir, -0.04), A.w.clone().addScaledVector(A.dir, 0.005), [[0, Fp[Fp.length - 1][1] + 0.012], [1, Fp[Fp.length - 1][1] + 0.012]], inf, 0, 1, false));
  }
  if (kind === "puffShort" || kind === "puffLong") {
    const p = add(new THREE.SphereGeometry(U[0][1] * 1.7, 24, 16));
    p.position.copy(A.s).addScaledVector(A.dir, 0.05);
    p.scale.set(1.2, 1, 1);
  }
}

// skin-coloured cut-out on the chest showing the neckline shape
function neckline(THREE: T, fig: THREE_NS.Group, neck: Neck, front: (y: number, i?: number) => number, skin: THREE_NS.Material, garment: THREE_NS.Material) {
  let pts: [number, number][] = [];
  if (neck === "v") pts = [[-0.07, 0.07], [0, -0.1], [0.07, 0.07]];
  else if (neck === "open") pts = [[-0.055, 0.07], [0, -0.19], [0.055, 0.07]];
  else if (neck === "square") pts = [[-0.068, 0.07], [-0.068, -0.045], [0.068, -0.045], [0.068, 0.07]];
  else if (neck === "boat") pts = [[-0.12, 0.07], [-0.1, 0.035], [0, 0.018], [0.1, 0.035], [0.12, 0.07]];
  else if (neck === "sweetheart") pts = [[-0.085, 0.07], [-0.085, -0.02], [-0.045, -0.065], [0, -0.035], [0.045, -0.065], [0.085, -0.02], [0.085, 0.07]];
  else if (neck === "round") pts = Array.from({ length: 15 }, (_, i) => { const a = Math.PI + (i / 14) * Math.PI; return [Math.cos(a) * 0.065, 0.07 + Math.sin(a) * 0.06] as [number, number]; });
  if (pts.length) {
    const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))), skin);
    m.position.set(0, 1.41, front(1.41, 0.011));
    m.rotation.x = -0.28;
    fig.add(m);
  }
  if (neck === "collar") {
    [-1, 1].forEach((sd) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.035, 0, sd * 0.055, 0.02, 0, sd * 0.018, -0.03, 0], 3));
      g.computeVertexNormals();
      const c = new THREE.Mesh(g, garment);
      c.position.set(sd * 0.012, 1.45, front(1.45, 0.02));
      c.rotation.x = -0.3;
      fig.add(c);
    });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.035, 24, 1, true), garment);
    band.position.y = 1.49;
    fig.add(band);
  }
  if (neck === "polo") {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.058, 0.08, 24, 1, true), garment);
    p.position.y = 1.51;
    fig.add(p);
  }
}

function vOpening(THREE: T, fig: THREE_NS.Group, front: (y: number, i?: number) => number, color: string, inf: number, bottom: number) {
  const shape = new THREE.Shape([new THREE.Vector2(-0.07, 0.07), new THREE.Vector2(0, bottom - 1.41), new THREE.Vector2(0.07, 0.07)]);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshPhysicalMaterial({ color, roughness: 0.7, sheen: 0.5, side: THREE.DoubleSide }));
  m.position.set(0, 1.41, front(1.3, inf) + 0.003);
  m.rotation.x = -0.12;
  fig.add(m);
}

function lapels(THREE: T, fig: THREE_NS.Group, front: (y: number, i?: number) => number, jacket: THREE_NS.Material) {
  [-1, 1].forEach((sd) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([sd * 0.07, 0.08, 0, sd * 0.11, 0.03, 0, sd * 0.06, -0.04, 0, sd * 0.002, -0.24, 0], 3));
    g.setIndex(sd > 0 ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2]);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, jacket);
    m.position.set(0, 1.4, front(1.3, 0.03) + 0.004);
    m.rotation.x = -0.12;
    fig.add(m);
  });
}

function darker(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  const f = (v: number) => Math.max(0, Math.round(v * 0.72));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("")}`;
}
