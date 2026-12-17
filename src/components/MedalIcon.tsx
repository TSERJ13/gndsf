// GNDSF medal mark: federation-red ribbon, metal disc with a soft highlight
// and the place number. Pure SVG so it stays crisp at any size.
const METAL = {
  1: { a: "#FFF1B8", b: "#E8B931", c: "#B8860B", ink: "#6B4E00" },
  2: { a: "#FFFFFF", b: "#CDD2D8", c: "#8E96A0", ink: "#3E454D" },
  3: { a: "#FFD9B5", b: "#D08A4F", c: "#9A5220", ink: "#4A2608" },
} as const;

export default function MedalIcon({ place, size = 40, className = "" }: { place: 1 | 2 | 3; size?: number; className?: string }) {
  const m = METAL[place];
  const id = `md${place}`;
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 40 48" className={className} aria-hidden>
      <defs>
        <radialGradient id={`${id}g`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor={m.a} />
          <stop offset="0.55" stopColor={m.b} />
          <stop offset="1" stopColor={m.c} />
        </radialGradient>
      </defs>
      <path d="M9 0h8l6 17h-8z" fill="#8B1E0F" />
      <path d="M31 0h-8l-6 17h8z" fill="#B83A14" />
      <path d="M17 0h6l-3 9z" fill="#5c1209" opacity=".35" />
      <circle cx="20" cy="31" r="15" fill={`url(#${id}g)`} />
      <circle cx="20" cy="31" r="11.2" fill="none" stroke={m.c} strokeOpacity=".55" strokeWidth="1.2" />
      <text x="20" y="35.6" textAnchor="middle" fontSize="13" fontWeight="900" fill={m.ink} fontFamily="system-ui, sans-serif">
        {place}
      </text>
    </svg>
  );
}
