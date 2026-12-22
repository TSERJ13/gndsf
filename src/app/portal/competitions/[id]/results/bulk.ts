"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireCompAccess } from "@/lib/compAccess";
import { recomputeRankings } from "@/lib/rankings";
import { pushPassUpdates } from "@/lib/applePass";
import { matchParticipants, pageTitle, parsePage, splitPaste, titleScore, type MatchedRow } from "@/lib/topturnierBulk";
import type { TopturnierParticipant } from "@/lib/topturnierParse";

export type BulkItem = {
  source: string;
  title: string;
  catId: string | null;
  parts: TopturnierParticipant[];
  rows: MatchedRow[];
  missing: string[];
};
export type BulkPreview = { items: BulkItem[]; cats: { id: string; label: string }[]; error?: string };

const MAX_PAGES = 150;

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
      id: true, number: true, name: true, group: true,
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
      catId: ok ? best!.id : null,
      parts: parsed.participants,
      rows: ok ? best!.m.rows : [],
      missing: ok ? best!.m.missing : parsed.participants.map((p) => `${p.placement}. ${p.name}`),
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

export async function applyBulkResults(compId: string, items: { catId: string; rows: MatchedRow[] }[], publish: boolean) {
  await requireCompAccess(compId);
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
      ...(publish ? [db.compCategory.update({ where: { id: it.catId }, data: { resultsPublished: true } })] : []),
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
  return { saved, categories: items.filter((i) => ok.has(i.catId)).length };
}
