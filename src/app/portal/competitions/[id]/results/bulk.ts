"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireCompAccess } from "@/lib/compAccess";
import { recomputeRankings } from "@/lib/rankings";
import { pushPassUpdates } from "@/lib/applePass";
import { matchParticipants, pageTitle, parsePage, splitPaste, titleScore, type MatchedRow } from "@/lib/topturnierBulk";
import type { TopturnierParticipant } from "@/lib/topturnierParse";
import { bestMatch } from "@/lib/nameMatch";
import { defaultRated } from "@/lib/compPoints";
import { toLatin } from "@/lib/translit";

export type BulkItem = {
  source: string;
  title: string;
  catId: string | null;
  parts: TopturnierParticipant[];
  rows: MatchedRow[];
  missing: string[];
  /** counts for the rating (new categories: suggested from the title; existing: their setting) */
  rated: boolean;
};
export type BulkPreview = { items: BulkItem[]; cats: { id: string; label: string }[]; error?: string };

const MAX_PAGES = 150;
/** catId of a page that becomes a new category on save */
const NEW_CAT = "__new";

function safeUrl(raw: string): URL | null {
  try {
    const u = new URL(raw.trim());
    if (!/^https?:$/.test(u.protocol)) return null;
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|\[)/.test(u.hostname) || /^172\.(1[6-9]|2\d|3[01])\./.test(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

async function get(url: string): Promise<string | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { "user-agent": "GNDSF results import" } });
    if (!r.ok || !/text|html/.test(r.headers.get("content-type") ?? "text/html")) return null;
    const buf = new Uint8Array(await r.arrayBuffer());
    // TopTurnier often writes Windows-1252 / ISO-8859-1 pages
    const head = new TextDecoder("latin1").decode(buf.slice(0, 2048));
    const cs = /charset=["']?([\w-]+)/i.exec(head)?.[1]?.toLowerCase();
    try {
      return new TextDecoder(cs && cs !== "utf8" ? cs : "utf-8").decode(buf);
    } catch {
      return new TextDecoder("utf-8").decode(buf);
    }
  } catch {
    return null;
  }
}

function links(html: string, base: URL): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/href\s*=\s*["']([^"'#]+)["']/gi)) {
    try {
      const u = new URL(m[1], base);
      if (u.host === base.host && /\.(html?|php|aspx?)$|\/$/i.test(u.pathname)) out.add(u.href);
    } catch {}
  }
  return [...out];
}

/** Crawl a results site: pages with a result table are kept, others are followed one level deeper. */
async function crawl(start: URL): Promise<{ source: string; html: string }[]> {
  const seen = new Set<string>([start.href]);
  const found: { source: string; html: string }[] = [];
  let queue: { url: string; depth: number }[] = [{ url: start.href, depth: 0 }];
  while (queue.length && seen.size <= MAX_PAGES) {
    const batch = queue.splice(0, 6);
    const pages = await Promise.all(batch.map(async (q) => ({ ...q, html: await get(q.url) })));
    for (const p of pages) {
      if (!p.html) continue;
      if (parsePage(p.html).participants.length) {
        found.push({ source: p.url, html: p.html });
        continue;
      }
      if (p.depth >= 2) continue;
      for (const l of links(p.html, new URL(p.url))) {
        if (seen.has(l) || seen.size > MAX_PAGES) continue;
        seen.add(l);
        queue.push({ url: l, depth: p.depth + 1 });
      }
    }
  }
  return found;
}

async function loadCats(compId: string) {
  return db.compCategory.findMany({
    where: { competitionId: compId, registrations: { some: {} } },
    orderBy: [{ number: "asc" }],
    select: {
      id: true, number: true, name: true, group: true, rated: true,
      registrations: { select: { id: true, startNumber: true, guestName: true, athlete: true, partner: true } },
    },
  });
}

export async function previewBulkResults(compId: string, formData: FormData): Promise<BulkPreview> {
  await requireCompAccess(compId);
  const cats = await loadCats(compId);
  const catList = cats.map((c) => ({ id: c.id, label: `${c.number}. ${c.name} · ${c.group}` }));

  const pages: { source: string; html: string }[] = [];
  for (const f of formData.getAll("files")) {
    if (!(f instanceof File) || !f.size || f.size > 5_000_000) continue;
    const buf = new Uint8Array(await f.arrayBuffer());
    let text = new TextDecoder("utf-8").decode(buf);
    if (text.includes("\ufffd")) text = new TextDecoder("windows-1252").decode(buf);
    pages.push({ source: f.name, html: text });
  }
  const url = String(formData.get("url") ?? "").trim();
  if (url) {
    const u = safeUrl(url);
    if (!u) return { items: [], cats: catList, error: "url" };
    pages.push(...(await crawl(u)));
  }
  const paste = String(formData.get("text") ?? "").trim();
  if (paste) splitPaste(paste).forEach((p, i) => pages.push({ source: `#${i + 1}`, html: p }));

  const order = (src: string) => Number(/^(\d+)-/.exec(src)?.[1] ?? 9999);
  pages.sort((a, b) => order(a.source) - order(b.source));
  const items: BulkItem[] = [];
  const taken = new Set<string>();
  for (const pg of pages) {
    const parsed = parsePage(pg.html);
    if (!parsed.participants.length) continue;
    const title = pageTitle(pg.html) || pg.html.split("\n").find((l) => l.trim().length > 3)?.trim().slice(0, 80) || pg.source;
    // pick the category whose entries the most participants match, title as a tie-breaker
    let best: { id: string; score: number; m: ReturnType<typeof matchParticipants> } | null = null;
    for (const c of cats) {
      const m = matchParticipants(parsed.participants, c.registrations);
      const score = m.rows.length + titleScore(title, c) * 0.9 - (taken.has(c.id) ? 0.5 : 0);
      if (!best || score > best.score) best = { id: c.id, score, m };
    }
    const ok = best && (best.m.rows.length > 0 || best.score >= 0.6);
    if (ok) taken.add(best!.id);
    items.push({
      source: pg.source,
      title,
      // no matching category (e.g. a tournament run without online entries): create it from the page
      catId: ok ? best!.id : NEW_CAT,
      parts: parsed.participants,
      rows: ok ? best!.m.rows : [],
      missing: ok ? best!.m.missing : [],
      rated: ok ? cats.find((c) => c.id === best!.id)!.rated : defaultRated(title),
    });
  }
  return { items, cats: catList, error: pages.length && !items.length ? "none" : undefined };
}

export async function rematchBulkItem(compId: string, catId: string, parts: TopturnierParticipant[]) {
  await requireCompAccess(compId);
  const regs = await db.compRegistration.findMany({
    where: { categoryId: catId, competitionId: compId },
    select: { id: true, startNumber: true, guestName: true, athlete: true, partner: true },
  });
  return matchParticipants(parts, regs);
}

const DANCE_CODES = new Set(["W", "T", "V", "VW", "F", "Q", "SF", "S", "CHA", "R", "PD", "J"]);

/** A category made from a TopTurnier page title, with an entry per participant (athletes matched by name, others as guests). */
async function createFromPage(compId: string, title: string, parts: TopturnierParticipant[], rated: boolean) {
  const comp = await db.competition.findUniqueOrThrow({ where: { id: compId }, select: { startDate: true } });
  const last = await db.compCategory.findFirst({ where: { competitionId: compId }, orderBy: { number: "desc" }, select: { number: true } });
  // "28/Nov/2026 - 24 - OPEN S 5-dance Adult 2007+ S Cha R Pd J Latin -" → "S 5-dance Adult 2007+ S Cha R Pd J Latin"
  const name = title.replace(/^\d{1,2}\/\w{3}\/\d{4}\s*-\s*(\d+\s*-\s*)?/, "").replace(/^OPEN\s+/i, "").replace(/\s*-\s*$/, "").trim() || title;
  // a leading "S" marks a solo category, not a samba
  const words = name.replace(/^S\s+/, "").split(/\s+/);
  const dances = words.filter((w) => DANCE_CODES.has(w.toUpperCase())).join(" ");
  const solo = /^S\s/.test(name) || /solo/i.test(name) || parts.every((p) => !/\s[/&]\s|\s-\s/.test(p.name));
  const group = /latin|\blat\b/i.test(name) && /st\s*\+\s*l|standard.*latin|10-?dance/i.test(name) ? "St+Lat" : /latin|\blat\b|\blt\b/i.test(name) ? "Latin" : /standard|\bst\b/i.test(name) ? "Standard" : "";
  const cat = await db.compCategory.create({
    data: { competitionId: compId, number: (last?.number ?? 0) + 1, name, group, format: solo ? "SOLO" : "COUPLE", dances, day: comp.startDate, rated },
  });
  const athletes = await db.athlete.findMany({
    where: { status: "APPROVED" },
    select: { id: true, firstName: true, lastName: true, firstNameEn: true, lastNameEn: true, clubMemberships: { where: { endDate: null }, select: { clubId: true }, take: 1 } },
  });
  const byId = new Map(athletes.map((a) => [a.id, a]));
  const cands = athletes.map((a) => ({
    entryId: a.id,
    labels: [`${a.firstName} ${a.lastName}`, `${a.lastName} ${a.firstName}`, `${a.firstNameEn ?? toLatin(a.firstName)} ${a.lastNameEn ?? toLatin(a.lastName)}`, `${toLatin(a.firstName)} ${toLatin(a.lastName)}`],
  }));
  // exact name (Georgian or Latin, either order)
  // (all of them: two athletes can share a name)
  const exactIds = (name: string) => cands.filter((c) => bestMatch(toLatin(name), [c], 0.99)).map((c) => c.entryId);
  // same surname and the first name starts the same way ("ელენე" ~ "ელენიკო") — used only for a known couple's partner
  const lat = (x: string) => toLatin(x).toLowerCase().trim();
  const close = (name: string, a: { firstName: string; lastName: string; firstNameEn: string | null; lastNameEn: string | null }) => {
    const w = lat(name).split(/\s+/);
    if (w.length < 2) return false;
    const lasts = [lat(a.lastName), (a.lastNameEn ?? "").toLowerCase()].filter(Boolean);
    const firsts = [lat(a.firstName), (a.firstNameEn ?? "").toLowerCase()].filter(Boolean);
    const [f1, l1] = lasts.includes(w[w.length - 1]) ? [w[0], w[w.length - 1]] : [w[w.length - 1], w[0]];
    return lasts.includes(l1) && firsts.some((f) => f.slice(0, 3) === f1.slice(0, 3));
  };
  const pairs = solo ? [] : await db.partnership.findMany({ where: { endDate: null }, select: { leaderId: true, followerId: true } });

  const used = new Set<string>();
  let matched = 0;
  for (const p of parts) {
    let athleteId: string | null = null, partnerId: string | null = null;
    if (solo) {
      const m = bestMatch(toLatin(p.name), cands.filter((c) => !used.has(c.entryId)), 0.99);
      athleteId = m?.entryId ?? null;
    } else {
      // "ლუკა ახვლედიანი / ანა გიუაშვილი": one partner exact, the other exact or close, and they are a couple
      const [n1, n2] = p.name.split(/\s+[/&]\s+/);
      if (n1 && n2) {
        const e1 = exactIds(n1), e2 = exactIds(n2);
        const pair = pairs.find((q) => {
          const ids = [q.leaderId, q.followerId];
          const fits = (ex: string[], n: string, id: string) => ex.includes(id) || close(n, byId.get(id)!);
          // one partner by exact name, the other by exact or close name
          return ids.some((id, k) => e1.includes(id) && fits(e2, n2, ids[1 - k])) || ids.some((id, k) => e2.includes(id) && fits(e1, n1, ids[1 - k]));
        });
        if (pair && byId.has(pair.leaderId) && byId.has(pair.followerId) && !used.has(pair.leaderId)) {
          athleteId = pair.leaderId;
          partnerId = pair.followerId;
        }
      }
    }
    const a = athleteId ? byId.get(athleteId) : undefined;
    if (a) { used.add(a.id); matched++; }
    await db.compRegistration.create({
      data: {
        competitionId: compId,
        categoryId: cat.id,
        athleteId: a?.id ?? null,
        partnerId,
        clubId: a?.clubMemberships[0]?.clubId ?? null,
        guestName: a ? null : p.name,
        guestClub: a ? null : p.country || null,
        startNumber: p.startNumber,
        place: p.placement,
        placeTo: p.placementTie ? p.placementTie[1] : null,
        round: p.roundLabel || null,
      },
    });
  }
  return { catId: cat.id, saved: parts.length, matched };
}

export async function applyBulkResults(compId: string, items: { catId: string; rows: MatchedRow[]; title?: string; parts?: TopturnierParticipant[]; rated?: boolean }[], publish: boolean) {
  await requireCompAccess(compId);
  const created: string[] = [];
  let createdSaved = 0;
  for (const it of items.filter((i) => i.catId === NEW_CAT && i.parts?.length && i.title)) {
    const r = await createFromPage(compId, it.title!, it.parts!, it.rated !== false);
    created.push(r.catId);
    createdSaved += r.saved;
    if (publish) await db.compCategory.update({ where: { id: r.catId }, data: { resultsPublished: true } });
  }
  items = items.filter((i) => i.catId !== NEW_CAT);
  const catIds = items.map((i) => i.catId);
  const owned = await db.compCategory.findMany({ where: { id: { in: catIds }, competitionId: compId }, select: { id: true } });
  const ok = new Set(owned.map((c) => c.id));
  let saved = 0;
  for (const it of items) {
    if (!ok.has(it.catId)) continue;
    await db.$transaction([
      ...it.rows.map((r) =>
        db.compRegistration.updateMany({
          where: { id: r.regId, categoryId: it.catId },
          data: { place: r.place, placeTo: r.placeTo, round: r.round },
        }),
      ),
      db.compCategory.update({ where: { id: it.catId }, data: { ...(publish ? { resultsPublished: true } : {}), ...(it.rated !== undefined ? { rated: it.rated } : {}) } }),
    ]);
    saved += it.rows.length;
  }
  try {
    await recomputeRankings(db);
    revalidatePath("/rankings");
    await pushPassUpdates().catch((e) => console.error("wallet push", e));
  } catch (e) {
    console.error("recomputeRankings failed", e);
  }
  revalidatePath(`/competitions/${compId}`);
  revalidatePath(`/portal/competitions/${compId}/results`);
  return { saved: saved + createdSaved, categories: items.filter((i) => ok.has(i.catId)).length + created.length };
}
