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
      camera.position.set(0, 1.0, 4.1);
      camera.lookAt(0, 0.92, 0);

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
      figure.rotation.y = -0.45;

      const build = (o: Outfit) => {
        figure.traverse((m) => {
          const mesh = m as THREE_NS.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material as THREE_NS.Material | undefined;
          if (mat) mat.dispose();
        });
        figure.clear();
        buildFigure(THREE, figure, o);
      };
      api.current = { build };
      build(latest.current);

      const resize = () => {
        const w = el.clientWidth, h = el.clientHeight;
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
      const down = (e: PointerEvent) => { dragging = true; lastX = e.clientX; renderer.domElement.style.cursor = "grabbing"; };
      const move = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        lastX = e.clientX;
        vel = dx * 0.012;
        figure.rotation.y += vel;
      };
      const up = () => { if (!dragging) return; dragging = false; idleAt = performance.now(); renderer.domElement.style.cursor = "grab"; };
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

type T = typeof THREE_NS;

function buildFigure(THREE: T, root: THREE_NS.Group, o: Outfit) {
  const F = o.gender === "F";
  const s = o.child ? 0.86 : 1; // children are a bit smaller
  const skin = o.skin ?? SKIN;
  const fig = new THREE.Group();
  fig.scale.setScalar(s);
  root.add(fig);

  const mat = (c: string, opts: Partial<THREE_NS.MeshStandardMaterialParameters> = {}) =>
    new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0.02, ...opts });
  const cloth = (c: string) => mat(c, { roughness: c.toLowerCase() === "#111111" || c.toLowerCase() === "#151826" ? 0.45 : 0.7, side: THREE.DoubleSide });
  const add = (geo: THREE_NS.BufferGeometry, m: THREE_NS.Material, x = 0, y = 0, z = 0, parent: THREE_NS.Object3D = fig) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // torso profile [radius, height]; flattened front-to-back afterwards
  const prof: [number, number][] = F
    ? [[0.02, 0.86], [0.12, 0.88], [0.165, 0.95], [0.17, 1.0], [0.145, 1.07], [0.122, 1.13], [0.135, 1.22], [0.158, 1.29], [0.155, 1.34], [0.16, 1.4], [0.14, 1.45], [0.06, 1.485], [0.045, 1.49]]
    : [[0.02, 0.86], [0.13, 0.88], [0.16, 0.95], [0.162, 1.0], [0.152, 1.07], [0.148, 1.13], [0.16, 1.22], [0.175, 1.3], [0.185, 1.37], [0.188, 1.42], [0.155, 1.465], [0.065, 1.49], [0.05, 1.495]];
  const DEPTH = 0.66;
  const rAt = (y: number) => {
    for (let i = 1; i < prof.length; i++) {
      if (y <= prof[i][1]) {
        const [r0, y0] = prof[i - 1], [r1, y1] = prof[i];
        return r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);
      }
    }
    return prof[prof.length - 1][0];
  };
  const lathe = (from: number, to: number, inflate: number, steps = 18) => {
    const pts: THREE_NS.Vector2[] = [];
    for (let i = 0; i <= steps; i++) {
      const y = from + ((to - from) * i) / steps;
      pts.push(new THREE.Vector2(rAt(y) + inflate, y));
    }
    const geo = new THREE.LatheGeometry(pts, 56);
    geo.scale(1, 1, DEPTH);
    return geo;
  };
  const frontZ = (y: number, inflate = 0) => (rAt(y) + inflate) * DEPTH;

  // ── body ──
  add(lathe(0.86, 1.49, 0), mat(skin));
  add(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 20), mat(skin), 0, 1.53, 0);
  const head = add(new THREE.SphereGeometry(0.105, 32, 24), mat(skin), 0, 1.66, 0.005);
  head.scale.set(0.9, 1.12, 0.98);

  // arms (A-pose) — each a group at the shoulder pointing down its local -Y
  const shoulderX = F ? 0.165 : 0.19;
  const arms = [-1, 1].map((side) => {
    const g = new THREE.Group();
    g.position.set(side * shoulderX, 1.43, 0);
    g.rotation.z = side * 0.32;
    fig.add(g);
    add(new THREE.SphereGeometry(F ? 0.042 : 0.05, 18, 14), mat(skin), 0, 0, 0, g);
    add(new THREE.CapsuleGeometry(F ? 0.036 : 0.043, 0.27, 6, 16), mat(skin), 0, -0.155, 0, g);
    add(new THREE.CapsuleGeometry(F ? 0.03 : 0.036, 0.24, 6, 16), mat(skin), 0, -0.44, 0.0, g);
    const hand = add(new THREE.SphereGeometry(F ? 0.036 : 0.042, 16, 12), mat(skin), 0, -0.6, 0, g);
    hand.scale.set(0.8, 1.25, 0.55);
    return g;
  });

  // legs
  const hipX = F ? 0.078 : 0.085;
  const legs = [-1, 1].map((side) => {
    const g = new THREE.Group();
    g.position.set(side * hipX, 0.9, 0);
    g.rotation.z = side * -0.025;
    fig.add(g);
    add(new THREE.CapsuleGeometry(F ? 0.07 : 0.072, 0.34, 6, 18), mat(skin), 0, -0.2, 0, g);
    add(new THREE.CapsuleGeometry(F ? 0.045 : 0.05, 0.36, 6, 16), mat(skin), 0, -0.6, 0, g);
    return g;
  });

  // ── shoes & socks ──
  const shoe = o.shoes ?? { color: "#111111", heel: 0 };
  [-1, 1].forEach((side) => {
    const x = side * (hipX + 0.02);
    const foot = add(new THREE.CapsuleGeometry(0.038, 0.13, 6, 14), mat(shoe.color, { roughness: 0.35 }), x, 0.045 + shoe.heel * 0.6, 0.05);
    foot.rotation.x = Math.PI / 2 - shoe.heel * 2.2;
    foot.scale.set(1, 1, 0.75);
    if (shoe.heel > 0) add(new THREE.CylinderGeometry(0.012, 0.016, shoe.heel, 10), mat(shoe.color), x, shoe.heel / 2, -0.035);
    if (o.socks) add(new THREE.CylinderGeometry(0.05, 0.048, 0.08, 16), cloth(o.socks), x, 0.1 + shoe.heel * 0.5, 0);
  });

  // ── trousers ──
  if (o.bottom?.kind === "trousers") {
    const c = cloth(o.bottom.color);
    add(lathe(0.86, 1.07, 0.012), c);
    legs.forEach((g, i) => {
      add(new THREE.CylinderGeometry(0.094, 0.08, 0.47, 20), c, 0, -0.22, 0, g);
      add(new THREE.CylinderGeometry(0.08, 0.066, 0.47, 20), c, 0, -0.64, 0, g);
      if ((o.bottom as { stripe?: boolean }).stripe) {
        const st = add(new THREE.BoxGeometry(0.008, 0.88, 0.012), mat("#2a2a2a", { roughness: 0.2, metalness: 0.4 }), (i ? 1 : -1) * 0.074, -0.43, 0, g);
        st.rotation.z = i ? 0.02 : -0.02;
      }
    });
  }

  // ── top ──
  const top = o.top;
  if (top) {
    const c = cloth(top.color);
    if (top.kind === "bra") {
      [-1, 1].forEach((side) => {
        const cup = add(new THREE.SphereGeometry(0.058, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), c, side * 0.06, 1.3, frontZ(1.3) - 0.02);
        cup.rotation.x = Math.PI / 2;
        cup.scale.set(1, 0.7, 0.9);
      });
      add(lathe(1.26, 1.3, 0.004), c);
    } else {
      const from = top.kind === "bodice" ? 0.86 : top.kind === "latinShirt" || top.kind === "shirt" || top.kind === "polo" ? 0.92 : 0.95;
      add(lathe(from, 1.475, 0.01), c);
      const neck = top.neck ?? (top.kind === "polo" ? "polo" : top.kind === "shirt" ? "collar" : "round");
      neckline(THREE, fig, neck, top.kind === "latinShirt" ? "open" : neck, frontZ, skin, c);
    }
    if (top.sleeve !== "none") arms.forEach((g) => sleeve(THREE, g, top.sleeve, c, F));
  }

  // ── jacket / tails / vest ──
  if (o.jacket) {
    const jc = cloth(o.jacket.color);
    if (o.jacket.kind === "suit") {
      add(lathe(0.84, 1.475, 0.022), jc);
      arms.forEach((g) => sleeve(THREE, g, "long", jc, F, 0.012));
      lapels(THREE, fig, frontZ, "#ffffff", jc, 1.16);
    } else if (o.jacket.kind === "tails") {
      add(lathe(1.1, 1.475, 0.022), jc);
      arms.forEach((g) => sleeve(THREE, g, "long", jc, F, 0.012));
      // white waistcoat showing at the front
      const wc = add(new THREE.CylinderGeometry(0.1, 0.12, 0.16, 24, 1, true, -0.9, 1.8), cloth("#f4f4f4"), 0, 1.04, 0);
      wc.scale.set(1, 1, 0.95);
      wc.position.z = 0.012;
      lapels(THREE, fig, frontZ, "#f4f4f4", jc, 1.12);
      [-1, 1].forEach((side) => {
        const tail = add(new THREE.BoxGeometry(0.11, 0.58, 0.02), jc, side * 0.06, 0.82, -frontZ(1.05) - 0.03);
        tail.rotation.x = 0.06;
        tail.rotation.z = side * -0.05;
      });
    } else {
      add(lathe(0.98, 1.43, 0.02), jc);
      lapels(THREE, fig, frontZ, top?.color ?? "#ffffff", jc, 1.2);
    }
  }

  // ── tie ──
  if (o.tie) {
    const tc = mat(o.tie.color, { roughness: 0.4 });
    const z = frontZ(1.4, 0.02) + 0.006;
    if (o.tie.kind === "tie") {
      const knot = add(new THREE.BoxGeometry(0.03, 0.03, 0.02), tc, 0, 1.455, z - 0.004);
      knot.rotation.x = -0.25;
      const tie = add(new THREE.CylinderGeometry(0.028, 0.012, 0.3, 4), tc, 0, 1.3, z + 0.004);
      tie.rotation.y = Math.PI / 4;
      tie.scale.set(1, 1, 0.25);
      tie.rotation.x = -0.18;
    } else {
      [-1, 1].forEach((side) => {
        const w = add(new THREE.ConeGeometry(0.025, 0.05, 4), tc, side * 0.026, 1.455, z);
        w.rotation.z = side * Math.PI / 2;
      });
      add(new THREE.SphereGeometry(0.011, 10, 8), tc, 0, 1.455, z + 0.004);
    }
  }

  // ── skirt ──
  if (o.bottom?.kind === "skirt") {
    const b = o.bottom;
    const waistY = b.waist ?? (F ? 1.08 : 1.05);
    const hemY = b.length === "long" ? 0.05 : b.length === "knee" ? 0.46 : 0.62;
    const h = waistY - hemY;
    const rTop = rAt(waistY) + 0.012;
    const rBot = rTop + h * (b.length === "long" ? 0.1 + b.flare * 0.34 : 0.18 + b.flare * 0.9);
    const geo = new THREE.CylinderGeometry(rTop, rBot, h, 120, 14, true);
    const pos = geo.attributes.position as THREE_NS.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const t = (h / 2 - v.y) / h; // 0 at waist → 1 at hem
      const ang = Math.atan2(v.z, v.x);
      const r = Math.hypot(v.x, v.z);
      // soft folds, sharper pleats when asked
      const folds = b.pleats ? 0.05 * Math.abs(Math.sin(ang * b.pleats)) * (0.4 + t) : 0.035 * Math.sin(ang * (5 + b.flare * 4)) * t * t;
      const rr = r * (1 + folds);
      v.x = Math.cos(ang) * rr;
      v.z = Math.sin(ang) * rr;
      // flowing hem
      if (t > 0.85) v.y += Math.sin(ang * (b.pleats ? b.pleats : 6) + 0.6) * 0.018 * b.flare * (t - 0.85) * 6;
      pos.setXYZ(i, v.x, v.y, v.z * (0.78 + 0.18 * t));
    }
    geo.computeVertexNormals();
    add(geo, cloth(b.color), 0, waistY - h / 2, 0);
    if (b.basque) {
      // pointed waist line ("V" basque)
      const pts = [new THREE.Vector2(-0.12, 0), new THREE.Vector2(0, -0.07), new THREE.Vector2(0.12, 0), new THREE.Vector2(0.12, 0.012), new THREE.Vector2(0, -0.058), new THREE.Vector2(-0.12, 0.012)];
      add(new THREE.ShapeGeometry(new THREE.Shape(pts)), mat(darker(b.color), { side: THREE.DoubleSide }), 0, waistY + 0.02, frontZ(waistY, 0.016) + 0.003);
    }
    if (b.fringe) {
      const fm = mat(b.color, { roughness: 0.3, metalness: 0.15 });
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const strand = add(new THREE.CylinderGeometry(0.003, 0.003, 0.12, 4), fm, Math.cos(a) * rBot * 0.97, hemY - 0.05, Math.sin(a) * rBot * 0.94);
        strand.rotation.z = Math.cos(a) * 0.12;
      }
    }
  }

  // ── hair ──
  const hair = o.hair ?? (F ? "bun" : "short");
  const hm = mat(F ? "#3b2418" : "#2b1d16", { roughness: 0.85 });
  const cap = add(new THREE.SphereGeometry(0.112, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), hm, 0, 1.672, -0.006);
  cap.scale.set(0.93, 1.1, 1.02);
  cap.rotation.x = -0.28;
  if (hair === "bun") add(new THREE.SphereGeometry(0.052, 20, 16), hm, 0, 1.73, -0.1);
  if (hair === "ponytail") {
    add(new THREE.SphereGeometry(0.035, 16, 12), hm, 0, 1.69, -0.11);
    const tail = add(new THREE.CapsuleGeometry(0.03, 0.16, 6, 12), hm, 0, 1.58, -0.13);
    tail.rotation.x = 0.25;
  }
}

function sleeve(THREE: T, arm: THREE_NS.Group, kind: Sleeve, m: THREE_NS.Material, F: boolean, extra = 0) {
  const r = (F ? 0.045 : 0.053) + extra;
  const len: Record<Sleeve, number> = { none: 0, cap: 0.07, short: 0.14, elbow: 0.3, threeq: 0.43, long: 0.56, puffShort: 0.12, puffLong: 0.56 };
  const L = len[kind];
  if (!L) return;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.98, r * (L > 0.3 ? 0.78 : 0.95), L, 20, 1, true), m);
  mesh.position.y = -L / 2 + 0.02;
  arm.add(mesh);
  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(r * 1.02, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), m);
  shoulder.position.y = 0.015;
  arm.add(shoulder);
  if (kind === "puffShort" || kind === "puffLong") {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r * 1.55, 20, 14), m);
    puff.scale.set(1, 1.15, 1);
    puff.position.y = -0.05;
    arm.add(puff);
  }
  if (L >= 0.5) {
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.035, 18), m);
    cuff.position.y = -L + 0.03;
    arm.add(cuff);
  }
}

// skin-coloured cut-out on the chest showing the neckline shape
function neckline(THREE: T, fig: THREE_NS.Group, neck: Neck, shape: Neck, frontZ: (y: number, i?: number) => number, skin: string, garment: THREE_NS.Material) {
  const sm = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.6, side: THREE.DoubleSide });
  const z = frontZ(1.41, 0.01) + 0.004;
  let pts: [number, number][] = [];
  if (shape === "v") pts = [[-0.07, 0.07], [0, -0.09], [0.07, 0.07]];
  else if (shape === "open") pts = [[-0.06, 0.07], [0, -0.17], [0.06, 0.07]];
  else if (shape === "square") pts = [[-0.065, 0.07], [-0.065, -0.04], [0.065, -0.04], [0.065, 0.07]];
  else if (shape === "boat") pts = [[-0.11, 0.07], [-0.09, 0.04], [0, 0.025], [0.09, 0.04], [0.11, 0.07]];
  else if (shape === "sweetheart") pts = [[-0.08, 0.07], [-0.08, -0.02], [-0.04, -0.06], [0, -0.03], [0.04, -0.06], [0.08, -0.02], [0.08, 0.07]];
  else if (shape === "round") pts = Array.from({ length: 13 }, (_, i) => { const a = Math.PI + (i / 12) * Math.PI; return [Math.cos(a) * 0.06, 0.07 + Math.sin(a) * 0.05] as [number, number]; });
  if (pts.length) {
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
    const m = new THREE.Mesh(geo, sm);
    m.position.set(0, 1.4, z);
    m.rotation.x = -0.12;
    fig.add(m);
  }
  if (neck === "collar") {
    [-1, 1].forEach((side) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.008), garment);
      c.position.set(side * 0.028, 1.47, frontZ(1.46, 0.02) + 0.01);
      c.rotation.z = side * 0.5;
      fig.add(c);
    });
  }
  if (neck === "polo") {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.06, 0.07, 20, 1, true), garment);
    p.position.y = 1.505;
    fig.add(p);
  }
}

function lapels(THREE: T, fig: THREE_NS.Group, frontZ: (y: number, i?: number) => number, shirt: string, jacket: THREE_NS.Material, bottom: number) {
  // shirt "V" visible between the lapels
  const z = frontZ(1.38, 0.022) + 0.004;
  const v = new THREE.Shape([new THREE.Vector2(-0.075, 0.08), new THREE.Vector2(0, bottom - 1.4), new THREE.Vector2(0.075, 0.08)]);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(v), new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.7, side: THREE.DoubleSide }));
  m.position.set(0, 1.4, z);
  m.rotation.x = -0.1;
  fig.add(m);
  [-1, 1].forEach((side) => {
    const lap = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.006), jacket);
    lap.position.set(side * 0.055, 1.34, z + 0.004);
    lap.rotation.z = side * 0.3;
    fig.add(lap);
  });
}

function darker(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  const f = (v: number) => Math.max(0, Math.round(v * 0.72));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("")}`;
}
