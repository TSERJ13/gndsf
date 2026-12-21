"use client";

import { useId } from "react";

export type SketchNeck = "round" | "boat" | "square" | "v" | "sweetheart" | "polo";
export type SketchSleeve = "cap" | "short" | "elbow" | "threeq" | "long" | "puffShort";
export type SketchSkirt = "half1" | "half2" | "half3" | "pleated" | "basque";

// A fashion sketch of a juvenile girl's dress. Every neckline, sleeve and
// skirt is its own drawn piece, so any combination shows at once and stays
// crisp at any size.

type P = [number, number];
const SKIN = "#f0d6c5";
const SKIN_SHADE = "#e0bba5";
const HAIR = "#3b2519";

function mix(hex: string, to: string, k: number) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}
const f = (n: number) => n.toFixed(1);

// a polyline cut at fraction t of its length
function cut(pts: P[], t: number): P[] {
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let left = t * seg.reduce((s, x) => s + x, 0);
  const out: P[] = [pts[0]];
  for (let i = 0; i < seg.length; i++) {
    if (left >= seg[i]) {
      out.push(pts[i + 1]);
      left -= seg[i];
    } else {
      const k = left / seg[i];
      out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]);
      break;
    }
  }
  return out;
}

// a tapered tube around a polyline (widths per point), closed with round ends
function tube(pts: P[], w: number[]): string {
  const n = pts.length;
  const norm = (i: number): P => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  };
  const L = pts.map((p, i) => [p[0] + norm(i)[0] * w[i] / 2, p[1] + norm(i)[1] * w[i] / 2] as P);
  const R = pts.map((p, i) => [p[0] - norm(i)[0] * w[i] / 2, p[1] - norm(i)[1] * w[i] / 2] as P);
  const end = R[n - 1], endL = L[n - 1];
  return `M${f(L[0][0])},${f(L[0][1])} ${L.slice(1).map((p) => `L${f(p[0])},${f(p[1])}`).join(" ")} A${f(w[n - 1] / 2)},${f(w[n - 1] / 2)} 0 0 1 ${f(end[0])},${f(end[1])} ${R.slice(0, -1).reverse().map((p) => `L${f(p[0])},${f(p[1])}`).join(" ")} Z`.replace(`${f(endL[0])},${f(endL[1])} A`, `${f(endL[0])},${f(endL[1])} A`);
}

// arms in a relaxed A-pose: shoulder → elbow → wrist
const ARM: P[] = [[123, 112], [117, 128], [104, 186], [96, 248]];
const ARM_W = [22, 16, 12, 9];
const mirror = (pts: P[]): P[] => pts.map(([x, y]) => [300 - x, y]);
const SLEEVE_LEN: Record<SketchSleeve, number> = { cap: 0.17, short: 0.32, elbow: 0.55, threeq: 0.77, long: 1, puffShort: 0.25 };

// where each neckline meets the shoulder line, and its shape from the right point back to the left one
const NECK: Record<SketchNeck, { l: number; r: number; back: string }> = {
  round: { l: 134, r: 166, back: "C162,124 138,124 134,104" },
  boat: { l: 122, r: 178, back: "C166,114 134,114 122,107" },
  square: { l: 133, r: 167, back: "L167,128 L133,128 L133,104" },
  v: { l: 136, r: 164, back: "L150,146 L136,104" },
  sweetheart: { l: 131, r: 169, back: "L168,126 C166,136 154,138 150,128 C146,138 134,136 132,126 L131,104" },
  polo: { l: 139, r: 161, back: "L139,104" },
};

export default function DressSketch({
  neck,
  sleeve,
  skirt,
  color,
  className,
  label,
}: {
  neck: SketchNeck;
  sleeve: SketchSleeve;
  skirt: SketchSkirt;
  color: string;
  className?: string;
  label?: string;
}) {
  const id = useId().replace(/:/g, "");
  const dark = mix(color, "#000000", 0.3);
  const deep = mix(color, "#000000", 0.55);
  const light = mix(color, "#ffffff", 0.38);
  const fab = `url(#fab-${id})`;

  // ── skirt ──
  const basque = skirt === "basque";
  const wy = 200, hy = 306, wl = 127, wr = 173;
  const half = skirt === "half1" ? 54 : skirt === "half3" ? 100 : skirt === "pleated" ? 66 : 78;
  const waves = skirt === "pleated" ? 14 : skirt === "half1" ? 4 : skirt === "half3" ? 8 : 6;
  const waistTop = basque ? `M${wl},${wy - 8} L150,${wy + 16} L${wr},${wy - 8}` : `M${wl},${wy} Q150,${wy + 5} ${wr},${wy}`;
  const hemR = 150 + half, hemL = 150 - half;
  let hem = "";
  for (let i = 0; i < waves; i++) {
    const x0 = hemR - (2 * half * i) / waves, x1 = hemR - (2 * half * (i + 1)) / waves;
    const dip = skirt === "pleated" ? 3 : 9;
    hem += `Q${f((x0 + x1) / 2)},${f(hy + dip)} ${f(x1)},${hy} `;
  }
  const bell = skirt === "pleated" ? 0.15 : 0.32;
  const skirtD = `${waistTop} C${f(wr + half * bell)},${wy + 30} ${f(hemR - 4)},${hy - 40} ${hemR},${hy} ${hem} C${f(hemL + 4)},${hy - 40} ${f(wl - half * bell)},${wy + 30} ${wl},${basque ? wy - 8 : wy} Z`;
  const folds: string[] = [];
  for (let i = 1; i < waves; i++) {
    const bx = hemR - (2 * half * i) / waves;
    const tx = wr - 4 - ((wr - wl - 8) * i) / waves;
    const ty = basque ? wy + 16 - Math.abs(tx - 150) * 1.05 : wy + 4;
    folds.push(`M${f(tx)},${f(ty)} C${f(tx + (bx - tx) * 0.2)},${f(ty + 40)} ${f(bx)},${hy - 40} ${f(bx)},${hy + (skirt === "pleated" ? 2 : 0)}`);
  }

  // ── bodice ──
  const N = NECK[neck];
  const waistL = basque ? `L150,${wy + 16} L173,${wy - 8}` : `Q150,${wy + 5} 173,${wy}`;
  const bodice = `M${N.l},104 L117,110 C112,124 113,138 117,148 C123,166 126,184 127,${basque ? wy - 8 : wy} ${waistL} C174,184 177,166 183,148 C187,138 188,124 183,110 L${N.r},104 ${N.back} Z`;

  // ── arms & sleeves ──
  const armL = ARM, armR = mirror(ARM);
  const t = SLEEVE_LEN[sleeve];
  const sleeveW = (pts: P[]) => pts.map((_, i) => ARM_W[Math.min(i, ARM_W.length - 1)] + (i < 2 ? 6 : 4));
  const sl = cut(armL, t), sr = cut(armR, t);

  // ── legs (left; the right one is mirrored) ──
  const leg = "M131,296 C130,330 133,360 136,384 C134,410 136,440 140,476 L148,476 C148,440 148,410 147,386 C148,356 149,326 149,298 Z";

  return (
    <svg viewBox="0 0 300 540" role="img" aria-label={label} className={className}>
      <defs>
        <linearGradient id={`fab-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor={dark} />
          <stop offset="0.3" stopColor={color} />
          <stop offset="0.47" stopColor={light} />
          <stop offset="0.6" stopColor={color} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`shade-${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.16" />
          <stop offset="0.4" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.14" />
        </linearGradient>
        <linearGradient id={`skin-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor={SKIN_SHADE} />
          <stop offset="0.55" stopColor={SKIN} />
          <stop offset="1" stopColor={SKIN_SHADE} />
        </linearGradient>
        <radialGradient id={`floor-${id}`}>
          <stop offset="0" stopColor="#000" stopOpacity="0.2" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="150" cy="522" rx="58" ry="7" fill={`url(#floor-${id})`} />

      {/* legs, white socks with a bow, light satin shoes with a white block heel */}
      {[undefined, "translate(300 0) scale(-1 1)"].map((tf, i) => (
        <g key={i} transform={tf}>
          <path d={leg} fill={`url(#skin-${id})`} />
          <rect x="141" y="505" width="6.5" height="15" rx="1.4" fill="#fbfbf9" stroke="#d6d2cc" strokeWidth="0.6" />
          <path d="M139.5,468 C139,478 139.5,490 139,500 L148.5,500 C148.5,490 148.5,478 148,468 Z" fill="#fbfbf9" stroke="#dedad4" strokeWidth="0.6" />
          <path d="M139,468 Q144,464.5 148.5,468 L148.7,473 Q144,469.5 139,473 Z" fill="#eeebe6" />
          <path d="M139.5,477 l-6,-4 l0.4,8 Z M139.5,477 l-4.5,6" fill="#fff" stroke="#d2cec7" strokeWidth="0.6" strokeLinejoin="round" />
          <path d="M147.5,495 C151,499 150.5,505 148,508.5 L134,513.5 C127.5,515.5 124,513.5 126.5,509 C128.5,505 134,500 139,496 Z" fill="#ead5bf" stroke="#cdb293" strokeWidth="0.7" />
          <path d="M138.5,497 Q143,493.5 147.5,495.5" fill="none" stroke="#c9ab8a" strokeWidth="1.7" strokeLinecap="round" />
        </g>
      ))}

      {/* arms and hands */}
      {[armL, armR].map((a, i) => (
        <g key={i}>
          <path d={tube(a, ARM_W)} fill={`url(#skin-${id})`} />
          <ellipse cx={a[3][0] + (i ? 1 : -1)} cy={a[3][1] + 11} rx="6" ry="9.5" fill={SKIN} transform={`rotate(${i ? -9 : 9} ${a[3][0]} ${a[3][1] + 11})`} />
        </g>
      ))}

      {/* neck, chest under the neckline, head */}
      <path d="M140,80 L140,104 Q150,110 160,104 L160,80 Z" fill={SKIN_SHADE} />
      <path d="M120,108 Q150,100 180,108 L178,150 L122,150 Z" fill={SKIN} />
      <path d="M136,104 Q150,112 164,104" fill="none" stroke={SKIN_SHADE} strokeWidth="1.2" />
      <ellipse cx="150" cy="58" rx="24" ry="28" fill={SKIN} />
      {/* hair: slicked back with a centre parting and a round bun */}
      <circle cx="150" cy="23" r="12.5" fill={HAIR} />
      <path d="M140,22 q10,-9 20,0" fill="none" stroke="#5b3b29" strokeWidth="1.3" />
      <path d="M126,60 C123,33 137,27 150,27 C163,27 177,33 174,60 C170,45 161,38 150,38 C139,38 130,45 126,60 Z" fill={HAIR} />
      <path d="M150,28 L150,38" stroke="#5b3b29" strokeWidth="1.1" />
      <path d="M131,47 C136,39 143,36 150,36 M169,47 C164,39 157,36 150,36" fill="none" stroke="#5b3b29" strokeWidth="0.8" opacity="0.7" />

      {/* stand collar */}
      {neck === "polo" && (
        <>
          <path d="M138,82 L162,82 L163,105 L137,105 Z" fill={fab} />
          <path d="M138,82 L162,82 L163,105 L137,105 Z" fill="none" stroke={deep} strokeOpacity="0.5" strokeWidth="0.8" />
        </>
      )}

      {/* skirt */}
      <path d={skirtD} fill={fab} />
      <path d={skirtD} fill={`url(#shade-${id})`} />
      {folds.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={deep} strokeOpacity={skirt === "pleated" ? 0.45 : 0.3} strokeWidth={skirt === "pleated" ? 0.8 : 1.4} strokeLinecap="round" />
      ))}
      <path d={skirtD} fill="none" stroke={deep} strokeOpacity="0.55" strokeWidth="0.9" />

      {/* sleeves (under the bodice at the shoulder) */}
      {sleeve !== "puffShort" &&
        [sl, sr].map((s, i) => (
          <g key={i}>
            <path d={tube(s, sleeveW(s))} fill={fab} />
            <path d={tube(s, sleeveW(s))} fill="none" stroke={deep} strokeOpacity="0.5" strokeWidth="0.8" />
          </g>
        ))}

      {/* bodice */}
      <path d={bodice} fill={fab} />
      <path d={bodice} fill={`url(#shade-${id})`} />
      <path d={bodice} fill="none" stroke={deep} strokeOpacity="0.55" strokeWidth="0.9" />
      <path d={`M139,${neck === "v" || neck === "sweetheart" ? 132 : 122} C140,154 141,176 141,${basque ? wy + 4 : wy + 2}`} fill="none" stroke={deep} strokeOpacity="0.25" strokeWidth="0.9" />
      <path d={`M161,${neck === "v" || neck === "sweetheart" ? 132 : 122} C160,154 159,176 159,${basque ? wy + 4 : wy + 2}`} fill="none" stroke={deep} strokeOpacity="0.25" strokeWidth="0.9" />

      {/* puff sleeves on top of the shoulder */}
      {sleeve === "puffShort" &&
        [[113, 122, 1], [187, 122, -1]].map(([x, y, s]) => (
          <g key={x} transform={`rotate(${14 * s} ${x} ${y})`}>
            <ellipse cx={x} cy={y} rx="14" ry="16" fill={fab} />
            <ellipse cx={x} cy={y} rx="14" ry="16" fill="none" stroke={deep} strokeOpacity="0.5" strokeWidth="0.8" />
            <path d={`M${x - 9},${y - 8} Q${x - 2},${y} ${x - 4},${y + 12} M${x + 9},${y - 8} Q${x + 2},${y} ${x + 4},${y + 12}`} fill="none" stroke={deep} strokeOpacity="0.28" strokeWidth="0.8" />
            <path d={`M${x - 11},${y + 10} Q${x},${y + 16} ${x + 11},${y + 10}`} fill="none" stroke={deep} strokeOpacity="0.6" strokeWidth="1.6" />
          </g>
        ))}
    </svg>
  );
}
