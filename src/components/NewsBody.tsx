// Article text with optional quote blocks:
//   [[quote photo="/news/x.jpg" name="Name" role="Title"]]
//   text…
//   [[/quote]]
// A results table, one line per place: "place | names | details"
//   [[results]]
//   I | Name – Name | City; club; coaches
//   [[/results]]
// A line that is only a YouTube link (youtu.be/… or youtube.com/watch?v=…) becomes an embedded video.
// Everything else is shown as plain paragraphs, as before.
const QUOTE = /\[\[quote([^\]]*)\]\]([\s\S]*?)\[\[\/quote\]\]|\[\[results\]\]([\s\S]*?)\[\[\/results\]\]/g;
const MEDAL = ["bg-gradient-to-br from-[#f6d36b] to-[#d9a520] text-white", "bg-gradient-to-br from-[#d9dde3] to-[#9aa3af] text-white", "bg-gradient-to-br from-[#e0a373] to-[#b0652f] text-white"];

function Results({ raw }: { raw: string }) {
  const rows = raw.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => l.split("|").map((x) => x.trim()));
  return (
    <ol className="space-y-3">
      {rows.map(([place, names, details], i) => (
        <li key={i} className={`flex items-center gap-4 rounded-2xl border bg-white p-4 shadow-sm ${i < 3 ? "border-[#8B1E0F]/20" : "border-neutral-200"}`}>
          <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[15px] font-bold ${i < 3 ? MEDAL[i] : "bg-neutral-100 text-neutral-600"}`}>{place}</span>
          <span className="min-w-0">
            <span className="block text-[17px] font-bold leading-snug text-neutral-900">{names}</span>
            {details && <span className="mt-1 block text-[13.5px] leading-snug text-neutral-500">{details}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
const attr = (s: string, k: string) => new RegExp(`${k}="([^"]*)"`).exec(s)?.[1] ?? "";

const YT_LINE = /^\s*https?:\/\/(?:www\.|m\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|live\/|embed\/))([A-Za-z0-9_-]{11})\S*\s*$/;

/** The id of the first video that sits on a line of its own, or null. */
export function firstVideoId(text: string): string | null {
  for (const line of text.split("\n")) {
    const m = YT_LINE.exec(line);
    if (m) return m[1];
  }
  return null;
}

/** The text without the first line that is only a video link (that video is shown above the article instead). */
export function withoutFirstVideo(text: string): string {
  const lines = text.split("\n");
  const i = lines.findIndex((l) => YT_LINE.test(l));
  if (i >= 0) lines.splice(i, 1);
  return lines.join("\n");
}

export function VideoEmbed({ id }: { id: string }) {
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black shadow-sm">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${id}?rel=0`}
        title="YouTube"
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        className="absolute inset-0 h-full w-full border-0"
      />
    </div>
  );
}

function Paragraphs({ text, k }: { text: string; k: string }) {
  const out: React.ReactNode[] = [];
  let buf: string[] = [];
  const flush = (i: number) => {
    const t = buf.join("\n").trim();
    if (t) out.push(<div key={`${k}p${i}`} className="whitespace-pre-line leading-relaxed">{t}</div>);
    buf = [];
  };
  text.split("\n").forEach((line, i) => {
    const m = YT_LINE.exec(line);
    if (!m) return void buf.push(line);
    flush(i);
    out.push(<VideoEmbed key={`${k}v${i}`} id={m[1]} />);
  });
  flush(-1);
  return <>{out}</>;
}

export default function NewsBody({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(QUOTE)) {
    const before = text.slice(last, m.index).trim();
    if (before) parts.push(<Paragraphs key={`t${last}`} k={`t${last}`} text={before} />);
    if (m[3] !== undefined) {
      parts.push(<Results key={`r${m.index}`} raw={m[3]} />);
      last = m.index! + m[0].length;
      continue;
    }
    const photo = attr(m[1], "photo"), name = attr(m[1], "name"), role = attr(m[1], "role");
    parts.push(
      <figure key={`q${m.index}`} className="relative overflow-hidden rounded-3xl border border-[#8B1E0F]/15 bg-gradient-to-br from-[#fbf6f2] to-white p-5 md:p-7">
        <span aria-hidden className="pointer-events-none absolute -top-6 right-4 select-none font-serif text-[140px] leading-none text-[#8B1E0F]/10">”</span>
        <figcaption className="relative flex items-center gap-4">
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt={name} className="h-20 w-20 shrink-0 rounded-full object-cover ring-4 ring-white shadow-md md:h-24 md:w-24" />
          )}
          <span className="min-w-0">
            <span className="block text-[19px] font-bold leading-tight text-neutral-900 md:text-[21px]">{name}</span>
            {role && <span className="mt-1 block text-[13px] leading-snug text-[#8B1E0F]">{role}</span>}
          </span>
        </figcaption>
        <blockquote className="relative mt-5 whitespace-pre-line border-l-2 border-[#8B1E0F]/40 pl-4 text-[15.5px] italic leading-relaxed text-neutral-700">{m[2].trim()}</blockquote>
      </figure>,
    );
    last = m.index! + m[0].length;
  }
  const rest = text.slice(last).trim();
  if (rest) parts.push(<Paragraphs key="end" k="end" text={rest} />);
  return <div className="space-y-6">{parts}</div>;
}
