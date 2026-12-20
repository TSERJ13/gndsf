"use client";

import { useEffect, useRef } from "react";
import type * as THREE_NS from "three";

// Realistic 3D mannequin for the dress-code page. Bodies come from the
// MakeHuman CC0 base mesh (public/dress/models, built by
// scripts/dress-models), with garment pieces cut and fitted to each body.
// Here the right pieces are shown and coloured for an outfit; skirts, ties,
// tails, heels and hair buns are added on top, and the feet are lifted
// onto the shoe heels.

export type Sleeve = "none" | "cap" | "short" | "elbow" | "threeq" | "long" | "puffShort" | "puffLong";
export type Neck = "round" | "boat" | "square" | "v" | "sweetheart" | "collar" | "polo" | "open";
export type Outfit = {
  gender: "M" | "F";
  child?: boolean;
  age?: "child" | "teen" | "adult";
  top?: { kind: "shirt" | "polo" | "blouse" | "bodice" | "bra" | "latinShirt"; color: string; sleeve: Sleeve; neck?: Neck };
  jacket?: { kind: "suit" | "tails" | "vest"; color: string };
  tie?: { kind: "tie" | "bow"; color: string };
  bottom?:
    | { kind: "trousers"; color: string; stripe?: boolean }
    | { kind: "skirt"; color: string; length: "long" | "knee" | "short"; flare: number; pleats?: number; basque?: boolean; low?: boolean; fringe?: boolean };
  hair?: "short" | "ponytail" | "bun";
  shoes?: { color: string; heel: number; style?: "oxford" | "court" | "sandal" };
  socks?: string;
  skin?: string;
  // a finished, realistic model (GLB) shown instead of the assembled mannequin
  model?: string;
};

type Foot = { heelZ: number; toeZ: number; ballZ: number; x: number; ankleY: number };
type Meta = {
  height: number;
  waist: number;
  crotch: number;
  hipR: number;
  joints: Record<string, [number, number, number]>;
  profile: [number, number, number, number][];
  feet: Record<"l" | "r", Foot>;
};

const BASE = "/dress/models";
let metaP: Promise<Record<string, Meta>> | null = null;
const glbP = new Map<string, Promise<THREE_NS.Group>>();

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
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
      const { MeshoptDecoder } = await import("three/examples/jsm/libs/meshopt_decoder.module.js");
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
      const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 30);
      scene.add(new THREE.HemisphereLight(0xffffff, 0xd6cbc0, 1.05));
      const key = new THREE.DirectionalLight(0xffffff, 1.9);
      key.position.set(2.2, 3.2, 3);
      scene.add(key);
      const fill = new THREE.DirectionalLight(0xfff3ea, 0.55);
      fill.position.set(-3, 1.5, 2);
      scene.add(fill);
      const rim = new THREE.DirectionalLight(0xffe2cc, 0.9);
      rim.position.set(-2, 2.5, -3);
      scene.add(rim);

      const sh = document.createElement("canvas");
      sh.width = sh.height = 128;
      const g2 = sh.getContext("2d")!;
      const grad = g2.createRadialGradient(64, 64, 4, 64, 64, 64);
      grad.addColorStop(0, "rgba(0,0,0,0.3)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g2.fillStyle = grad;
      g2.fillRect(0, 0, 128, 128);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0.001;
      scene.add(floor);

      const figure = new THREE.Group();
      figure.rotation.y = -0.35;
      scene.add(figure);

      let aspect = 1;
      const fit = () => {
        const prev = figure.rotation.y;
        figure.rotation.y = 0;
        const box = new THREE.Box3().setFromObject(figure);
        figure.rotation.y = prev;
        if (box.isEmpty()) return;
        const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
        const t = Math.tan((camera.fov * Math.PI) / 360);
        const dist = Math.max((size.y * 1.1) / (2 * t), (size.x * 1.06) / (2 * t * aspect)) + size.z / 2;
        camera.position.set(0, c.y + size.y * 0.03, dist);
        camera.lookAt(0, c.y, 0);
      };

      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const loadBody = (name: string) => {
        if (!glbP.has(name)) glbP.set(name, loader.loadAsync(name.startsWith("/") ? name : `${BASE}/${name}.glb`).then((g) => g.scene));
        return glbP.get(name)!;
      };
      if (!metaP) metaP = fetch(`${BASE}/meta.json`).then((r) => r.json());

      const clear = () => {
        figure.traverse((m) => {
          if (!m.userData.own) return;
          const mesh = m as THREE_NS.Mesh;
          mesh.geometry?.dispose();
          (mesh.material as THREE_NS.Material | undefined)?.dispose?.();
        });
        figure.clear();
      };
      let token = 0;
      const build = async (o: Outfit) => {
        const my = ++token;
        const age = o.age ?? (o.child ? "child" : "adult");
        if (o.model) {
          const src = await loadBody(o.model);
          if (disposed || my !== token) return;
          clear();
          // normalise to a real height for the age, standing on the floor
          const m = src.clone();
          const box = new THREE.Box3().setFromObject(m);
          const k = (age === "child" ? 1.38 : age === "teen" ? 1.58 : 1.75) / (box.max.y - box.min.y);
          m.scale.setScalar(k);
          const c = box.getCenter(new THREE.Vector3());
          m.position.set(-c.x * k, -box.min.y * k, -c.z * k);
          figure.add(m);
          fit();
          return;
        }
        const name = `${o.gender === "F" ? "f" : "m"}-${age}`;
        const [src, metas] = await Promise.all([loadBody(name), metaP!]);
        if (disposed || my !== token) return;
        clear();
        assemble(THREE, figure, src, metas[name], o, age);
        fit();
      };
      api.current = { build: (o) => void build(o) };
      void build(latest.current);

      const resize = () => {
        const w = el.clientWidth, h = el.clientHeight;
        aspect = w / Math.max(h, 1);
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        fit();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(el);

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
          if (!reduce && t - idleAt > 2500) figure.rotation.y += 0.0035;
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
        clear();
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

// ───────────────────────── assembling an outfit ─────────────────────────

type T = typeof THREE_NS;
type V3 = THREE_NS.Vector3;
type Ring = (y: number) => [number, number, number];

function own<O extends THREE_NS.Object3D>(o: O) {
  o.userData.own = true;
  return o;
}

function assemble(THREE: T, root: THREE_NS.Group, src: THREE_NS.Group, M: Meta, o: Outfit, age: string) {
  const F = o.gender === "F";
  const pieces = new Map<string, THREE_NS.Mesh>();
  src.traverse((m) => {
    if ((m as THREE_NS.Mesh).isMesh) pieces.set(m.name, m as THREE_NS.Mesh);
  });

  const skin = new THREE.MeshPhysicalMaterial({ color: o.skin ?? "#efe4da", roughness: 0.42, sheen: 0.25, sheenColor: new THREE.Color("#ffffff"), clearcoat: 0.12, clearcoatRoughness: 0.6 });
  const fabric = (c: string, satin = false) =>
    new THREE.MeshPhysicalMaterial({
      color: c,
      roughness: satin ? 0.34 : 0.72,
      sheen: satin ? 1 : 0.55,
      sheenRoughness: satin ? 0.25 : 0.55,
      sheenColor: new THREE.Color(c).lerp(new THREE.Color("#ffffff"), satin ? 0.5 : 0.3),
      side: THREE.DoubleSide,
    });
  const leather = (c: string, patent = false) => new THREE.MeshPhysicalMaterial({ color: c, roughness: patent ? 0.16 : 0.4, clearcoat: patent ? 1 : 0.35, clearcoatRoughness: 0.12, side: THREE.DoubleSide });

  // ── heel lift: rotate each foot about the ball of the foot, carry the body up with it ──
  const style = o.shoes?.style ?? (!F ? "oxford" : o.bottom?.kind === "skirt" && o.bottom.length === "long" ? "court" : "sandal");
  const heel = o.shoes?.heel ?? (F ? 0.05 : 0.025);
  const block = !F || age !== "adult";
  const feet = M.feet;
  const Lf = feet.l.ballZ - feet.l.heelZ;
  const th = Math.asin(Math.min(0.9, heel / Lf));
  const cos = Math.cos(th), sin = Math.sin(th);
  const rot = (y: number, z: number, bz: number): [number, number] => [y * cos + (bz - z) * sin, bz - (bz - z) * cos + y * sin];
  const ankZ = (feet.l.heelZ + feet.l.ballZ) / 2 - Lf * 0.25;
  const ank = rot(feet.l.ankleY, ankZ, feet.l.ballZ);
  const dY = ank[0] - feet.l.ankleY, dZ = ank[1] - ankZ;
  const blendTop = feet.l.ankleY + 0.14;
  const pose = (g: THREE_NS.BufferGeometry) => {
    const p = g.attributes.position as THREE_NS.BufferAttribute;
    const out = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const f = x >= 0 ? feet.l : feet.r;
      let ny = y + dY, nz = z + dZ;
      if (y < blendTop) {
        const w = y <= f.ankleY ? 1 : 1 - (y - f.ankleY) / (blendTop - f.ankleY);
        const ws = w * w * (3 - 2 * w);
        let ry = y, rz = z;
        if (z < f.ballZ) [ry, rz] = rot(y, z, f.ballZ);
        ny = ws * ry + (1 - ws) * (y + dY);
        nz = ws * rz + (1 - ws) * (z + dZ);
      }
      out[i * 3] = x;
      out[i * 3 + 1] = ny;
      out[i * 3 + 2] = nz;
    }
    const ng = new THREE.BufferGeometry();
    ng.setAttribute("position", new THREE.BufferAttribute(out, 3));
    if (g.index) ng.setIndex(g.index.clone());
    ng.computeVertexNormals();
    return ng;
  };
  const show = (name: string, mat: THREE_NS.Material) => {
    const s = pieces.get(name);
    if (!s) return null;
    return root.add(own(new THREE.Mesh(pose(s.geometry), mat)));
  };
  const add = (geo: THREE_NS.BufferGeometry, mat: THREE_NS.Material, x = 0, y = 0, z = 0) => {
    const mesh = own(new THREE.Mesh(geo, mat));
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  };
  const J = (k: string) => {
    const j = M.joints[k];
    return new THREE.Vector3(j[0], j[1] + dY, j[2] + dZ);
  };
  const ring: Ring = (y) => {
    const P = M.profile;
    const yy = y - dY;
    let a = P[0], b = P[0], k = 0;
    if (yy > P[0][0]) {
      a = b = P[P.length - 1];
      for (let i = 1; i < P.length; i++)
        if (yy <= P[i][0]) {
          a = P[i - 1];
          b = P[i];
          k = (yy - a[0]) / (b[0] - a[0]);
          break;
        }
    }
    return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k + dZ, a[3] + (b[3] - a[3]) * k - dZ];
  };

  show("body", skin);

  // ── shoes + heels ──
  const shoeC = o.shoes?.color ?? (F ? "#d4ae86" : "#111111");
  show(`shoe-${style}`, style === "oxford" ? leather(shoeC, true) : fabric(shoeC, true));
  if (o.socks) show("socks", fabric(o.socks));
  (["l", "r"] as const).forEach((sd) => {
    const f = feet[sd];
    const [hy, hz] = rot(0, f.heelZ + 0.02, f.ballZ);
    const top = hy - 0.001;
    if (top < 0.008) return;
    let geo: THREE_NS.BufferGeometry;
    if (block) {
      geo = new THREE.BoxGeometry(0.03, top, 0.034);
    } else {
      const pts = [new THREE.Vector2(0.0001, 0), new THREE.Vector2(0.0065, 0), new THREE.Vector2(0.0065, 0.004), new THREE.Vector2(0.0052, top * 0.35), new THREE.Vector2(0.008, top * 0.72), new THREE.Vector2(0.015, top), new THREE.Vector2(0.0001, top)];
      geo = new THREE.LatheGeometry(pts, 24);
      geo.translate(0, -top / 2, 0);
    }
    add(geo, leather(shoeC, style === "oxford"), f.x, top / 2, hz + (block ? 0.006 : 0.002));
  });

  // ── trousers ──
  if (o.bottom?.kind === "trousers") {
    show("trousers", fabric(o.bottom.color));
    const tr = root.children[root.children.length - 1] as THREE_NS.Mesh;
    if (o.bottom.stripe && tr) {
      const pa = tr.geometry.attributes.position as THREE_NS.BufferAttribute;
      const y0 = feet.l.ankleY + 0.05 + dY, y1 = M.crotch + 0.1 + dY, n = 14;
      const sm = new THREE.MeshPhysicalMaterial({ color: "#262626", roughness: 0.2, sheen: 1, sheenColor: new THREE.Color("#ffffff") });
      [1, -1].forEach((sd) => {
        const best: (V3 | null)[] = Array(n).fill(null);
        for (let i = 0; i < pa.count; i++) {
          const x = pa.getX(i) * sd, y = pa.getY(i);
          if (x <= 0 || y < y0 || y > y1) continue;
          const k = Math.min(n - 1, Math.floor(((y - y0) / (y1 - y0)) * n));
          if (!best[k] || x > best[k]!.x * sd) best[k] = new THREE.Vector3(pa.getX(i), y, pa.getZ(i));
        }
        const raw = best.filter((v): v is V3 => !!v);
        const pts = raw.map((v, i) => {
          const a = raw[Math.max(0, i - 1)], c = raw[Math.min(raw.length - 1, i + 1)];
          return new THREE.Vector3((a.x + 2 * v.x + c.x) / 4 + sd * 0.002, v.y, (a.z + 2 * v.z + c.z) / 4);
        });
        if (pts.length < 4) return;
        const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.0042, 6, false);
        root.add(own(new THREE.Mesh(tg, sm)));
      });
    }
  }

  // ── tops ──
  const top = o.top;
  if (top) {
    const tm = fabric(top.color, top.kind === "bodice" || top.kind === "bra");
    if (top.kind === "bra") {
      show("top-crop", tm);
      straps(THREE, root, J, ring, tm);
    } else {
      const neck = top.kind === "latinShirt" ? "open" : top.kind === "shirt" || top.kind === "polo" || top.neck === "polo" || top.neck === "collar" ? "collar" : top.neck ?? "round";
      show(`top-${neck}`, tm);
      if (top.kind === "shirt" && !o.jacket) collar(THREE, root, J, ring, tm);
      if (top.neck === "polo" || top.kind === "polo") {
        const n = J("neck");
        add(new THREE.CylinderGeometry(0.05, 0.056, 0.07, 28, 1, true), tm, 0, n.y - 0.005, n.z - 0.012);
      }
    }
    const sl = top.sleeve === "puffShort" ? "short" : top.sleeve === "puffLong" ? "long" : top.sleeve;
    if (sl !== "none") show(`sleeve-${sl}`, tm);
    if (top.sleeve === "puffShort" || top.sleeve === "puffLong") {
      (["l-shoulder", "r-shoulder"] as const).forEach((k) => {
        const s = J(k);
        add(new THREE.SphereGeometry(0.055, 24, 18), tm, s.x * 1.1, s.y - 0.03, s.z).scale.set(0.85, 0.8, 0.85);
      });
    }
  }

  // ── jackets ──
  if (o.jacket) {
    const jm = fabric(o.jacket.color);
    const white = fabric("#f6f6f3");
    if (o.jacket.kind === "vest") show("jacket-vest", jm);
    else {
      show(`jacket-${o.jacket.kind}`, jm);
      show("jacket-sleeves", jm);
      show("shirt-front", white);
      collar(THREE, root, J, ring, white);
      if (o.jacket.kind === "tails") {
        show("waistcoat", white);
        tails(THREE, root, J, ring, jm, M, dY);
      }
    }
  }

  if (o.tie) tie(THREE, root, J, ring, o.tie);

  // ── skirts ──
  if (o.bottom?.kind === "skirt") {
    const sm = fabric(o.bottom.color, true);
    show("briefs", sm);
    skirt(THREE, root, ring, o.bottom, M, dY, sm);
  }

  // ── hair (WDSF: neat; long hair tied back — bun for Standard, sleek ponytail or bun for Latin) ──
  const hm = new THREE.MeshPhysicalMaterial({ color: F ? "#3b2418" : "#2a1b14", roughness: 0.45, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color("#8a6a52") });
  const hs = o.hair ?? (F ? "bun" : "short");
  const h1 = J("head"), h2 = J("head-2");
  const hh = h2.y - h1.y;
  const bodyMesh = root.children[0] as THREE_NS.Mesh;
  root.add(own(new THREE.Mesh(scalp(THREE, bodyMesh.geometry, h1, hh, F), hm)));
  if (F && hs === "bun") {
    add(new THREE.SphereGeometry(hh * 0.33, 28, 20), hm, 0, h1.y + hh * 0.6, h1.z - hh * 0.74).scale.set(1, 0.9, 0.82);
    add(new THREE.TorusGeometry(hh * 0.22, hh * 0.055, 12, 32), hm, 0, h1.y + hh * 0.6, h1.z - hh * 0.62).rotation.x = 0.35;
  }
  if (F && hs === "ponytail") {
    add(new THREE.SphereGeometry(hh * 0.15, 18, 14), hm, 0, h1.y + hh * 0.66, h1.z - hh * 0.76);
    const pts: V3[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      pts.push(new THREE.Vector3(0, h1.y + hh * 0.64 - t * hh * 1.9, h1.z - hh * 0.82 - Math.sin(t * Math.PI * 0.6) * hh * 0.26));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const seg = 40, rad = 16;
    const tg = new THREE.TubeGeometry(curve, seg, hh * 0.12, rad, false);
    const pos = tg.attributes.position as THREE_NS.BufferAttribute;
    const c = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const t = Math.floor(i / (rad + 1)) / seg;
      c.copy(curve.getPoint(t));
      const k = 1 - t * 0.78;
      pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * k, c.y + (pos.getY(i) - c.y) * k, c.z + (pos.getZ(i) - c.z) * k);
    }
    tg.computeVertexNormals();
    add(tg, hm);
  }
}

// Hair grown from the scalp: body triangles above a hairline that runs high on
// the forehead, over the ears and low at the nape, pushed out along the normals.
function scalp(THREE: T, body: THREE_NS.BufferGeometry, h1: V3, hh: number, F: boolean) {
  const pa = body.attributes.position as THREE_NS.BufferAttribute;
  const na = body.attributes.normal as THREE_NS.BufferAttribute;
  const ix = body.index!;
  const cz = h1.z - hh * 0.05;
  const inHair = new Uint8Array(pa.count);
  const lift = new Float32Array(pa.count);
  const thrA = new Float32Array(pa.count).fill(-1e9);
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
    if (y < h1.y - hh * 0.4 || Math.abs(x) > hh * 0.75 || Math.abs(z - cz) > hh * 1.1) continue;
    const phi = Math.atan2(x, z - cz);
    const c1 = Math.cos(phi), c2 = Math.cos(2 * phi);
    const back = F ? -0.15 : 0.02;
    const temple = Math.sin(2 * phi) ** 2 * (Math.abs(phi) < Math.PI / 2 ? 1 : 0);
    const thr = h1.y + hh * (0.2 + 0.335 * c1 - 0.015 * c2 + 0.1 * temple + (back + 0.15) * Math.max(0, -c1));
    thrA[i] = thr;
    const d = y - thr;
    if (d > 0) {
      inHair[i] = 1;
      lift[i] = Math.min(1, d / (hh * 0.12));
    }
  }
  const out = new Float32Array(pa.count * 3);
  const vol = F ? 0.007 : 0.006;
  for (let i = 0; i < pa.count; i++) {
    const k = inHair[i] ? vol * (0.35 + 0.65 * lift[i]) : 0.0012;
    out[i * 3] = pa.getX(i) + na.getX(i) * k;
    out[i * 3 + 1] = (inHair[i] ? pa.getY(i) : Math.max(pa.getY(i), thrA[i])) + na.getY(i) * k;
    out[i * 3 + 2] = pa.getZ(i) + na.getZ(i) * k;
  }
  const keep: number[] = [];
  for (let t = 0; t < ix.count; t += 3) {
    const a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2);
    if (inHair[a] + inHair[b] + inHair[c] >= 1 && thrA[a] > -1e8 && thrA[b] > -1e8 && thrA[c] > -1e8) keep.push(a, b, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(out, 3));
  g.setIndex(keep);
  g.computeVertexNormals();
  return g;
}

function straps(THREE: T, root: THREE_NS.Group, J: (k: string) => V3, ring: Ring, m: THREE_NS.Material) {
  const n = J("neck"), s1 = J("spine-1");
  [-1, 1].forEach((s) => {
    const yb = s1.y + 0.07;
    const pts = [
      new THREE.Vector3(s * 0.07, yb, ring(yb)[1] + 0.004),
      new THREE.Vector3(s * 0.085, n.y - 0.035, ring(n.y - 0.04)[1] * 0.6),
      new THREE.Vector3(s * 0.09, n.y - 0.03, 0),
      new THREE.Vector3(s * 0.08, yb, -ring(yb)[2] - 0.004),
    ];
    root.add(own(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.004, 8, false), m)));
  });
}

function collar(THREE: T, root: THREE_NS.Group, J: (k: string) => V3, ring: Ring, m: THREE_NS.Material) {
  const n = J("neck");
  const y = n.y - 0.03;
  const front = ring(y)[1];
  [-1, 1].forEach((s) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.03, 0, s * 0.05, 0.012, -0.014, s * 0.016, -0.034, 0.004], 3));
    g.computeVertexNormals();
    const c = own(new THREE.Mesh(g, m));
    c.position.set(s * 0.008, y, front + 0.013);
    root.add(c);
  });
  const band = own(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.054, 0.035, 28, 1, true), m));
  band.position.set(0, n.y - 0.012, n.z - 0.01);
  root.add(band);
}

function tie(THREE: T, root: THREE_NS.Group, J: (k: string) => V3, ring: Ring, t: NonNullable<Outfit["tie"]>) {
  const m = new THREE.MeshPhysicalMaterial({ color: t.color, roughness: 0.3, sheen: 1, sheenColor: new THREE.Color("#ffffff") });
  const n = J("neck");
  const y = n.y - 0.04;
  const z = ring(y)[1] + 0.018;
  const put = (g: THREE_NS.BufferGeometry, x: number, yy: number, zz: number) => {
    const mesh = own(new THREE.Mesh(g, m));
    mesh.position.set(x, yy, zz);
    root.add(mesh);
    return mesh;
  };
  if (t.kind === "bow") {
    [-1, 1].forEach((s) => put(new THREE.SphereGeometry(0.024, 16, 12), s * 0.024, y, z).scale.set(1.1, 0.7, 0.45));
    put(new THREE.SphereGeometry(0.009, 12, 10), 0, y, z + 0.004);
  } else {
    put(new THREE.SphereGeometry(0.012, 12, 10), 0, y, z).scale.set(1, 1, 0.7);
    const len = 0.34;
    const shape = new THREE.Shape([new THREE.Vector2(-0.011, 0), new THREE.Vector2(0.011, 0), new THREE.Vector2(0.03, -len + 0.03), new THREE.Vector2(0, -len), new THREE.Vector2(-0.03, -len + 0.03)]);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 2 });
    const z2 = ring(y - len)[1] + 0.014;
    put(g, 0, y - 0.008, z - 0.004).rotation.x = -Math.atan2(z - z2, len) * 0.9;
  }
}

function tails(THREE: T, root: THREE_NS.Group, J: (k: string) => V3, ring: Ring, m: THREE_NS.Material, M: Meta, dY: number) {
  const w = J("spine-3");
  const back = ring(w.y)[2];
  const knee = M.joints["l-knee"][1] + dY + 0.05;
  const h = w.y - knee;
  [-1, 1].forEach((s) => {
    const g = new THREE.PlaneGeometry(0.11, h, 6, 18);
    const p = g.attributes.position as THREE_NS.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const t = (h / 2 - y) / h;
      p.setXYZ(i, x * (1 - 0.5 * t) + s * 0.012 * t, y, -Math.cos((x / 0.055) * 0.9) * 0.018 - 0.035 * t * t);
    }
    g.computeVertexNormals();
    const mesh = own(new THREE.Mesh(g, m));
    mesh.position.set(s * 0.06, (w.y + knee) / 2, -back - 0.024);
    mesh.rotation.y = s * 0.12;
    root.add(mesh);
  });
}

function skirt(THREE: T, root: THREE_NS.Group, ring: Ring, b: Extract<NonNullable<Outfit["bottom"]>, { kind: "skirt" }>, M: Meta, dY: number, mat: THREE_NS.MeshPhysicalMaterial) {
  const waistY = (b.low ? M.crotch + 0.12 : M.waist + 0.04) + dY;
  const H = M.height;
  const hemY = b.length === "long" ? 0.02 : b.length === "knee" ? M.joints["l-knee"][1] + dY + 0.035 * (H / 1.6) : M.crotch + dY - 0.17 * (H / 1.65);
  const h = waistY - hemY;
  const r0 = ring(waistY);
  const cz0 = (r0[1] - r0[2]) / 2, ax0 = r0[0] + 0.014, az0 = (r0[1] + r0[2]) / 2 + 0.014;
  const spread = b.length === "long" ? 0.1 + b.flare * 0.36 : 0.1 + b.flare * 0.5;
  const rows = 34, cols = 180;
  const pos: number[] = [], idx: number[] = [];
  let mx = 0, mz = 0, hx = 0, hz = 0, tHip = 0.01;
  for (let i = 0; i <= rows; i++) {
    const rb = ring(waistY - (h * i) / rows);
    if (rb[0] + 0.014 > hx) {
      hx = rb[0] + 0.014;
      tHip = Math.max(0.01, i / rows);
    }
    hz = Math.max(hz, (rb[1] + rb[2]) / 2 + 0.014);
  }
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const y = waistY - h * t;
    const rb = ring(y);
    const k = Math.min(1, t * 3);
    // fabric hangs from the widest point above it: running max of the body
    const e = t >= tHip ? 1 : ((u) => u * u * (3 - 2 * u))(t / tHip);
    mx = Math.max(rb[0] + 0.014, ax0 + (hx - ax0) * e);
    mz = Math.max(mz, (rb[1] + rb[2]) / 2 + 0.014, az0 + (hz - az0) * e);
    const cz = (rb[1] - rb[2]) / 2, ax = mx, az = mz;
    const grow = spread * h * Math.pow(Math.max(0, t - 0.06), 1.12);
    const fx = ax0 + 0.02 + grow, fz = az0 + 0.02 + grow;
    const ccz = cz * (1 - k) + cz0 * k;
    for (let j = 0; j <= cols; j++) {
      const a = (j / cols) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      let px = c * Math.max(ax, ax * (1 - k) + fx * k);
      let pz = s * Math.max(az, az * (1 - k) + fz * k);
      // keep outside the body ellipse even where the centres differ
      const bx = c * ax, bz = s * az + cz;
      if (Math.hypot(px, pz + ccz) < Math.hypot(bx, bz)) {
        px = bx;
        pz = bz - ccz;
      }
      const wob = 1 + (b.pleats ? 0.05 * Math.abs(Math.sin(a * b.pleats)) * (0.25 + t) : (0.028 + 0.025 * b.flare) * Math.sin(a * (6 + Math.round(b.flare * 3)) + t * 1.3) * t * t);
      let yy = y;
      if (t > 0.9) yy += Math.sin(a * (b.pleats || 7) + 0.6) * 0.016 * b.flare * (t - 0.9) * 10;
      pos.push(px * wob, yy, pz * wob + ccz);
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
  root.add(own(new THREE.Mesh(g, mat)));
  if (b.fringe) {
    const fm = new THREE.MeshPhysicalMaterial({ color: mat.color, roughness: 0.3, sheen: 1 });
    const n = 150;
    const hemR = ax0 + 0.02 + spread * h * Math.pow(0.94, 1.12);
    const inst = own(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.13, 4), fm, n));
    const d = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      d.position.set(Math.cos(a) * hemR, hemY - 0.055, Math.sin(a) * (hemR - ax0 + az0) + cz0);
      d.rotation.set(-Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    root.add(inst);
  }
  if (b.basque) {
    const z = ring(waistY + 0.02)[1] + 0.016;
    const pts = [new THREE.Vector2(-0.12, 0), new THREE.Vector2(0, -0.07), new THREE.Vector2(0.12, 0), new THREE.Vector2(0.12, 0.012), new THREE.Vector2(0, -0.058), new THREE.Vector2(-0.12, 0.012)];
    const m2 = own(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), mat));
    m2.position.set(0, waistY + 0.03, z);
    root.add(m2);
  }
}
