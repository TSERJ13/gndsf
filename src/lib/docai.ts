// ── AI document check ──
// Sends the uploaded scan (JPG/PNG image or PDF) to Gemini and asks for the
// document's data as strict JSON. Dates are compared in code; names,
// citizenship and the photo are judged by the model against the registry data.

// Models are tried in order; Google retires models often, so keep fallbacks.
const MODELS = [process.env.GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-flash-latest"].filter(Boolean) as string[];
const IMAGE_MAX = 5 * 1024 * 1024; // API limit per image

export function aiConfigured(): boolean {
  return !!process.env.GEMINI_API_KEY;
}

export type AthleteCtx = {
  firstName: string;
  lastName: string;
  firstNameEn?: string | null;
  lastNameEn?: string | null;
  birthDate: Date;
  citizenshipName?: string | null; // e.g. "Russia"
  personalNumber?: string | null;
  photoUrl?: string | null;
};

export type DocFacts = {
  birthDate?: string; // YYYY-MM-DD
  expiryDate?: string; // YYYY-MM-DD
  docNumber?: string;
  nameMatches?: boolean | null;
  nationalityMatches?: boolean | null;
  photoMatches?: boolean | null;
};

export type Extraction =
  | { ok: true; facts: DocFacts }
  | { ok: false; reason: "notfound" | "toolarge" | "unsupported" | "error" };

async function fetchInline(url: string, fallbackType?: string) {
  const r = await fetch(url);
  if (!r.ok) return null;
  const type = (r.headers.get("content-type") || fallbackType || "").split(";")[0].trim();
  const buf = Buffer.from(await r.arrayBuffer());
  return { type, buf };
}

export async function analyzeDocument(
  url: string,
  contentType: string,
  athlete: AthleteCtx,
): Promise<Extraction> {
  const isImage = contentType === "image/jpeg" || contentType === "image/png";
  const isPdf = contentType === "application/pdf";
  if (!isImage && !isPdf) return { ok: false, reason: "unsupported" };

  try {
    const file = await fetchInline(url, contentType);
    if (!file) return { ok: false, reason: "error" };
    if (isImage && file.buf.length > IMAGE_MAX) return { ok: false, reason: "toolarge" };

    const parts: Record<string, unknown>[] = [
      { inline_data: { mime_type: contentType, data: file.buf.toString("base64") } },
    ];

    let hasPhoto = false;
    if (athlete.photoUrl) {
      try {
        const p = await fetchInline(athlete.photoUrl);
        if (p && p.type.startsWith("image/") && p.buf.length < IMAGE_MAX) {
          parts.push({ inline_data: { mime_type: p.type, data: p.buf.toString("base64") } });
          hasPhoto = true;
        }
      } catch {
        /* photo is optional */
      }
    }

    const en = [athlete.firstNameEn, athlete.lastNameEn].filter(Boolean).join(" ");
    const promptText =
      "The FIRST image/file is an identity document (Georgian ID or a foreign passport), a birth certificate, or a medical certificate." +
      (hasPhoto ? " The SECOND image is the athlete's registered profile photo." : "") +
      `\nRegistered athlete: first name "${athlete.firstName}", last name "${athlete.lastName}"` +
      (en ? ` (Latin: ${en})` : "") +
      (athlete.citizenshipName ? `, citizenship: ${athlete.citizenshipName}` : "") +
      ".\nNames may be written in a different alphabet/transliteration (Georgian, Latin, Cyrillic) — compare by sound/meaning, ignore small spelling variants." +
      "\nRead the document and answer with ONLY this JSON (use null when not visible/not applicable):\n" +
      '{"found": true|false, "birthDate": "YYYY-MM-DD"|null, "expiryDate": "YYYY-MM-DD"|null, "docNumber": string|null, ' +
      '"nameMatches": true|false|null, "nationalityMatches": true|false|null, "photoMatches": true|false|null}\n' +
      "birthDate = date of birth; expiryDate = date the document expires (null if it has none); docNumber = passport/ID document number; " +
      "nameMatches = whether the person's name on the document is the registered athlete; nationalityMatches = whether citizenship on the document equals the registered citizenship; " +
      "photoMatches = be STRICT: true only if face shape, eyes, nose, mouth, ears and hairline clearly belong to the same person; false if they look like different people or you are not confident; null only if there is no profile photo or no face on the document. Dates are often DD.MM.YYYY or like 12 AUG 2013.";
    parts.push({ text: promptText });

    const body = JSON.stringify({
      contents: [{ parts }],
      generationConfig: { responseMimeType: "application/json" },
    });

    let res: Response | null = null;
    for (const m of MODELS) {
      res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${process.env.GEMINI_API_KEY}`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body },
      );
      if (res.status !== 404) break;
      console.error("docai model unavailable:", m);
    }
    if (!res) return { ok: false, reason: "error" };
    if (!res.ok) {
      console.error("docai api error:", res.status, await res.text().catch(() => ""));
      return { ok: false, reason: "error" };
    }
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const parsed = parseModelJson(text) as
      | (DocFacts & { found?: boolean })
      | null;
    const iso = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
    if (!parsed?.found || !iso(parsed.birthDate)) return { ok: false, reason: "notfound" };
    return {
      ok: true,
      facts: {
        birthDate: iso(parsed.birthDate),
        expiryDate: iso(parsed.expiryDate),
        docNumber: typeof parsed.docNumber === "string" ? parsed.docNumber : undefined,
        nameMatches: typeof parsed.nameMatches === "boolean" ? parsed.nameMatches : null,
        nationalityMatches: typeof parsed.nationalityMatches === "boolean" ? parsed.nationalityMatches : null,
        photoMatches: typeof parsed.photoMatches === "boolean" ? parsed.photoMatches : null,
      },
    };
  } catch (e) {
    console.error("docai failed:", e);
    return { ok: false, reason: "error" };
  }
}

export function parseModelJson(text: string): { found: boolean; [k: string]: unknown } | null {
  try {
    const clean = text.replace(/```json|```/g, "").trim();
    const start = clean.indexOf("{");
    const end = clean.lastIndexOf("}");
    if (start === -1 || end === -1) return null;
    return JSON.parse(clean.slice(start, end + 1));
  } catch {
    return null;
  }
}

const fmt = (d: Date) =>
  `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${d.getUTCFullYear()}`;
const norm = (s: string) => s.replace(/[\s-]/g, "").toUpperCase();

// Pure decision: one line per check. Lines start with ✓ (ok), ⚠ (problem) or – (not checked).
export function decideVerification(
  extraction: Extraction,
  athlete: AthleteCtx,
  now: Date = new Date(),
): { status: "MATCH" | "MISMATCH" | "UNREADABLE"; extracted: Date | null; birthMismatch: boolean; note: string } {
  if (!extraction.ok) {
    const notes: Record<string, string> = {
      notfound: "დოკუმენტში დაბადების თარიღი ვერ მოიძებნა.",
      toolarge: "სურათი ძალიან დიდია AI-წაკითხვისთვის (მაქს. 5 MB) — სცადეთ PDF ან შემცირებული ფოტო.",
      unsupported: "AI-წაკითხვა მუშაობს PDF/JPG/PNG ფაილებზე.",
      error: "წაკითხვა ვერ შესრულდა — სცადეთ ხელახლა.",
    };
    return { status: "UNREADABLE", extracted: null, birthMismatch: false, note: notes[extraction.reason] };
  }
  const f = extraction.facts;
  const lines: string[] = [];
  let bad = false;

  const extracted = new Date(`${f.birthDate}T00:00:00Z`);
  const reg = athlete.birthDate;
  const sameBirth =
    extracted.getUTCFullYear() === reg.getUTCFullYear() &&
    extracted.getUTCMonth() === reg.getUTCMonth() &&
    extracted.getUTCDate() === reg.getUTCDate();
  if (sameBirth) lines.push(`✓ დაბადების თარიღი ემთხვევა: ${fmt(extracted)}`);
  else {
    bad = true;
    lines.push(`⚠ დაბადების თარიღი — დოკუმენტში: ${fmt(extracted)} · ბაზაში: ${fmt(reg)}`);
  }

  if (f.nameMatches === true) lines.push("✓ სახელი და გვარი ემთხვევა");
  else if (f.nameMatches === false) {
    bad = true;
    lines.push("⚠ სახელი ან გვარი არ ემთხვევა დოკუმენტს");
  }

  if (f.nationalityMatches === true) lines.push("✓ მოქალაქეობა ემთხვევა");
  else if (f.nationalityMatches === false) {
    bad = true;
    lines.push("⚠ მოქალაქეობა არ ემთხვევა დოკუმენტს");
  }

  if (f.photoMatches === true) lines.push("✓ ფოტო ჰგავს დოკუმენტზე მყოფ პირს (AI-ს შეფასება)");
  else if (f.photoMatches === false) {
    bad = true;
    lines.push("⚠ ფოტო არ ჰგავს დოკუმენტზე მყოფ პირს (AI-ს შეფასება)");
  }

  if (f.expiryDate) {
    const exp = new Date(`${f.expiryDate}T00:00:00Z`);
    if (exp < now) {
      bad = true;
      lines.push(`⚠ დოკუმენტს ვადა გაუვიდა: ${fmt(exp)}`);
    } else lines.push(`✓ ვადა მოქმედია: ${fmt(exp)}-მდე`);
  }

  if (f.docNumber) {
    const pn = athlete.personalNumber;
    if (pn && norm(pn) === norm(f.docNumber)) lines.push(`✓ ნომერი ემთხვევა: ${f.docNumber}`);
    else if (pn && athlete.citizenshipName && !/^\d{11}$/.test(pn)) {
      lines.push(`– დოკუმენტის ნომერი: ${f.docNumber} (ბაზაში: ${pn})`);
    } else lines.push(`– დოკუმენტის ნომერი: ${f.docNumber}`);
  }

  return {
    status: bad ? "MISMATCH" : "MATCH",
    extracted,
    birthMismatch: !sameBirth,
    note: lines.join("\n"),
  };
}
