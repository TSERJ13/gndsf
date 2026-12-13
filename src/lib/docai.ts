import { toLatin } from "@/lib/translit";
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
  // personal / national ID number of the holder (Georgian: 11 digits)
  personalNumber?: string;
  nameMatches?: boolean | null;
  // names exactly as printed on the document (native script and Latin line)
  docFirstName?: string;
  docLastName?: string;
  docFirstNameLatin?: string;
  docLastNameLatin?: string;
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
      ".\nNames must match EXACTLY, letter by letter (only a different alphabet on the same document line may differ); any different letter or a different form of the name (e.g. ELENE vs ELENIKO) is NOT a match." +
      "\nRead the document and answer with ONLY this JSON (use null when not visible/not applicable):\n" +
      '{"found": true|false, "birthDate": "YYYY-MM-DD"|null, "expiryDate": "YYYY-MM-DD"|null, "docNumber": string|null, "personalNumber": string|null, ' +
      '"firstName": string|null, "lastName": string|null, "firstNameLatin": string|null, "lastNameLatin": string|null, ' +
      '"nameMatches": true|false|null, "nationalityMatches": true|false|null, "photoMatches": true|false|null}\n' +
      "firstName/lastName = given name and surname copied EXACTLY as printed in the document's native script (e.g. Georgian); firstNameLatin/lastNameLatin = as printed in Latin letters, if the document has them; " +
      "birthDate = date of birth; expiryDate = date the document expires (null if it has none); docNumber = passport/ID document (card) number; personalNumber = the holder's personal/national identification number (Georgian documents: the 11-digit პირადი ნომერი / Personal No; foreign documents: personal/national ID number if printed, else null) — copy digits exactly; " +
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
    const p = (parsed ?? {}) as Record<string, unknown>;
    const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
    const iso = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
    if (!parsed?.found || !iso(parsed.birthDate)) return { ok: false, reason: "notfound" };
    return {
      ok: true,
      facts: {
        birthDate: iso(parsed.birthDate),
        expiryDate: iso(parsed.expiryDate),
        docNumber: typeof parsed.docNumber === "string" ? parsed.docNumber : undefined,
        personalNumber: str(p.personalNumber),
        nameMatches: typeof parsed.nameMatches === "boolean" ? parsed.nameMatches : null,
        docFirstName: str(p.firstName),
        docLastName: str(p.lastName),
        docFirstNameLatin: str(p.firstNameLatin),
        docLastNameLatin: str(p.lastNameLatin),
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

  // Names are compared in code (the model only reads them): the given name
  // must be the same name, not a variant (Elene ≠ Eleniko).
  const nameCheck = compareNames(f, athlete);
  const nameOk = nameCheck ?? f.nameMatches ?? null;
  const shown = [f.docFirstName ?? f.docFirstNameLatin, f.docLastName ?? f.docLastNameLatin].filter(Boolean).join(" ");
  if (nameOk === true) lines.push("✓ სახელი და გვარი ემთხვევა");
  else if (nameOk === false) {
    bad = true;
    lines.push(`⚠ სახელი ან გვარი არ ემთხვევა${shown ? ` — დოკუმენტში: ${shown} · ბაზაში: ${athlete.firstName} ${athlete.lastName}` : " დოკუმენტს"}`);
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

  // Personal number: compared exactly with the registry. Georgians are checked
  // against the 11-digit personal number; foreigners may be registered with a
  // personal ID or a passport number, so either one on the document counts.
  const pn = athlete.personalNumber?.trim();
  const onDoc = [f.personalNumber, f.docNumber].filter(Boolean) as string[];
  if (pn) {
    const hit = onDoc.find((v) => norm(v) === norm(pn));
    if (hit) lines.push(`✓ პირადი ნომერი ემთხვევა: ${hit}`);
    else if (onDoc.length) {
      bad = true;
      lines.push(`⚠ პირადი ნომერი არ ემთხვევა — დოკუმენტში: ${f.personalNumber ?? f.docNumber} · ბაზაში: ${pn}`);
    } else lines.push("– პირადი ნომერი დოკუმენტში ვერ მოიძებნა");
  } else if (onDoc.length) {
    lines.push(`– ბაზაში პირადი ნომერი არ არის · დოკუმენტში: ${f.personalNumber ?? f.docNumber}`);
  }
  if (f.docNumber && f.docNumber !== f.personalNumber) lines.push(`– დოკუმენტის ნომერი: ${f.docNumber}`);

  return {
    status: bad ? "MISMATCH" : "MATCH",
    extracted,
    birthMismatch: !sameBirth,
    note: lines.join("\n"),
  };
}

// Exact comparison: one different letter means a different name.
// Only letter case and extra spaces are ignored.
const exact = (v: string) => v.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
const isGeorgian = (v: string) => /[\u10D0-\u10FF]/.test(v);

/** true / false when the document's names were read, null when they were not.
 *  Georgian on the document is compared with the Georgian registry name;
 *  a Latin-only document (foreign passport) with the registry's English name. */
export function compareNames(f: DocFacts, a: AthleteCtx): boolean | null {
  if (f.docFirstName && f.docLastName && isGeorgian(f.docFirstName + f.docLastName)) {
    return exact(f.docFirstName) === exact(a.firstName) && exact(f.docLastName) === exact(a.lastName);
  }
  const first = f.docFirstNameLatin ?? f.docFirstName;
  const last = f.docLastNameLatin ?? f.docLastName;
  if (!first || !last) return null;
  const regFirst = a.firstNameEn || toLatin(a.firstName);
  const regLast = a.lastNameEn || toLatin(a.lastName);
  return exact(first) === exact(regFirst) && exact(last) === exact(regLast);
}
