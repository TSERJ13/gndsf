// Article text with optional quote blocks:
//   [[quote photo="/news/x.jpg" name="Name" role="Title"]]
//   text…
//   [[/quote]]
// Everything else is shown as plain paragraphs, as before.
const QUOTE = /\[\[quote([^\]]*)\]\]([\s\S]*?)\[\[\/quote\]\]/g;
const attr = (s: string, k: string) => new RegExp(`${k}="([^"]*)"`).exec(s)?.[1] ?? "";

export default function NewsBody({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(QUOTE)) {
    const before = text.slice(last, m.index).trim();
    if (before) parts.push(<div key={`t${last}`} className="whitespace-pre-line leading-relaxed">{before}</div>);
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
  if (rest) parts.push(<div key="end" className="whitespace-pre-line leading-relaxed">{rest}</div>);
  return <div className="space-y-6">{parts}</div>;
}
