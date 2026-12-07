// Automatic e-mails sent from no-reply@gndsf.ge (via src/lib/mail.ts),
// in the site's branded layout (src/lib/emailTemplate.ts).
// Every function here is best-effort: a mail failure is logged and never
// blocks the action that triggered it (approval, registration…).
import { mailConfigured, sendMail } from "./mail";
import { siteUrl } from "./tokens";
import { renderEmailHtml, renderEmailText, type EmailContent } from "./emailTemplate";
import { KIND_LABELS, ROLE_LABELS, dayKey, fmtDay, fmtRange, fmtTime } from "./seminars";

// Resolves true when the mail was handed to the provider.
async function send(
  to: string | string[] | null | undefined,
  subject: string,
  content: EmailContent,
  attachments?: { filename: string; content: Buffer }[],
): Promise<boolean> {
  const list = (Array.isArray(to) ? to : [to]).filter((x): x is string => !!x && x.includes("@"));
  if (!list.length || !mailConfigured()) return false;
  try {
    await sendMail({ to: list, subject, text: renderEmailText(content), html: renderEmailHtml(content), attachments });
    return true;
  } catch (e) {
    console.error(`notify failed (${subject}):`, e);
    return false;
  }
}

function federationInbox() {
  return process.env.FEDERATION_NOTIFY_EMAIL ?? "contact@gndsf.ge";
}

// ── Studios ──

export function clubApplicationReceived(to: string, clubName: string) {
  return send(to, "GNDSF — სტუდიის განაცხადი მიღებულია", {
    heading: "განაცხადი მიღებულია",
    paragraphs: [
      "გამარჯობა,",
      `სტუდია „${clubName}“-ის განაცხადი მიღებულია. ფედერაცია მას მალე განიხილავს და შედეგს ამ მისამართზე გაცნობებთ.`,
    ],
  });
}

export function clubApproved(to: string, clubName: string) {
  return send(to, "GNDSF — სტუდია დამტკიცდა", {
    heading: "სტუდია დამტკიცდა",
    paragraphs: [
      "გილოცავთ!",
      `სტუდია „${clubName}“ დამტკიცდა GNDSF-ის წევრად. შედით კლუბის პანელში იმ ელფოსტითა და პაროლით, რომელიც განაცხადში მიუთითეთ.`,
      "პანელიდან შეგიძლიათ ათლეტების დამატება და წყვილების შექმნა.",
    ],
    cta: { label: "კლუბის პანელში შესვლა", url: `${siteUrl()}/login` },
  });
}

// Federation registered the studio itself: the manager sets a password.
export function clubInvite(to: string, clubName: string, managerName: string, link: string) {
  return send(to, `GNDSF — სტუდია „${clubName}“: კლუბის პანელი`, {
    heading: "მოგესალმებით GNDSF-ის პლატფორმაზე",
    paragraphs: [
      `გამარჯობა, ${managerName}!`,
      `ფედერაციამ სტუდია „${clubName}“ დაარეგისტრირა gndsf.ge-ზე. დააყენეთ პაროლი და შედით კლუბის პანელში.`,
      "პანელიდან შეგიძლიათ: ათლეტების დამატება (ფედერაცია ამტკიცებს), წყვილების შექმნა, ფოტოების ატვირთვა და სტუდიის მონაცემების შეცვლა. პაროლის შეცვლა ნებისმიერ დროს შეგიძლიათ „პარამეტრებში“.",
    ],
    facts: [
      ["სტუდია", clubName],
      ["შესასვლელი ელფოსტა", to],
    ],
    cta: { label: "პაროლის დაყენება", url: link, note: "ბმული მოქმედებს 7 დღე და ერთხელ გამოიყენება." },
  });
}

export function clubRejected(to: string, clubName: string, reason: string | null) {
  return send(to, "GNDSF — სტუდიის განაცხადი არ დამტკიცდა", {
    heading: "განაცხადი არ დამტკიცდა",
    paragraphs: [
      "გამარჯობა,",
      `სამწუხაროდ, სტუდია „${clubName}“-ის განაცხადი არ დამტკიცდა.`,
    ],
    facts: reason ? [["მიზეზი", reason]] : undefined,
    cta: { label: "დაგვიკავშირდით", url: `${siteUrl()}/contact` },
  });
}

// ── Athletes ──

export function athleteApprovedToClub(to: string[], athleteName: string, gid: string) {
  return send(to, `GNDSF — ათლეტი დამტკიცდა: ${athleteName}`, {
    heading: "ათლეტი დამტკიცდა",
    paragraphs: [
      `ათლეტი ${athleteName} დამტკიცდა და E-CARD შეიქმნა.`,
      "ათლეტს (ან მშობელს) კაბინეტში შესასვლელი ბმული ცალკე წერილით გაეგზავნა.",
    ],
    facts: [
      ["ათლეტი", athleteName],
      ["GID", gid],
    ],
    cta: { label: "ათლეტების სია", url: `${siteUrl()}/portal/athletes` },
  });
}

export function athleteReturnedToClub(to: string[], athleteName: string, note: string) {
  return send(to, `GNDSF — ათლეტის განაცხადი დაბრუნდა: ${athleteName}`, {
    heading: "განაცხადი დაბრუნდა შესასწორებლად",
    paragraphs: [`ათლეტის „${athleteName}“ განაცხადი დაბრუნდა. შეასწორეთ მონაცემები კლუბის პანელში და ხელახლა გაგზავნეთ.`],
    facts: [["კომენტარი", note]],
    cta: { label: "შესწორება პანელში", url: `${siteUrl()}/portal/athletes` },
  });
}

export function athleteWelcome(to: string, athleteName: string, gid: string, link: string) {
  return send(to, "GNDSF — მოგესალმებით! თქვენი E-CARD მზადაა", {
    heading: "თქვენი E-CARD მზადაა",
    paragraphs: [
      "გამარჯობა,",
      `${athleteName} დარეგისტრირდა საქართველოს სპორტული ცეკვების ეროვნულ ფედერაციაში.`,
      "პირად კაბინეტში ნახავთ ბარათს QR-ით (Apple/Google Wallet-ში დასამატებლად), ქულებს და შედეგებს. შესასვლელად დააყენეთ პაროლი.",
    ],
    facts: [
      ["ათლეტი", athleteName],
      ["GID", gid],
    ],
    cta: { label: "პაროლის დაყენება", url: link, note: "ბმული მოქმედებს 7 დღე." },
  });
}

// ── Everyone ──

export function passwordReset(to: string, link: string) {
  return send(to, "GNDSF — პაროლის აღდგენა", {
    heading: "პაროლის აღდგენა",
    paragraphs: ["გამარჯობა,", "პაროლის აღსადგენად დააჭირეთ ღილაკს.", "თუ ეს თქვენ არ მოგითხოვიათ, უბრალოდ უგულებელყავით ეს წერილი."],
    cta: { label: "ახალი პაროლის დაყენება", url: link, note: "ბმული მოქმედებს 2 საათი." },
  });
}

// Sent after self-service deletion so a deletion nobody asked for gets noticed.
export function accountDeleted(to: string) {
  return send(to, "GNDSF — თქვენი ანგარიში წაიშალა", {
    heading: "ანგარიში წაიშალა",
    paragraphs: [
      "გამარჯობა,",
      "თქვენი GNDSF ანგარიში წაიშალა: ელფოსტა, პაროლი და პირადი მონაცემები მოიხსნა. სპორტული შედეგები და რეიტინგი ფედერაციის ოფიციალური ისტორიის ნაწილია და შენარჩუნდა.",
      "თუ ეს თქვენ არ გაგიკეთებიათ, დაუყოვნებლივ მოგვწერეთ: contact@gndsf.ge.",
    ],
  });
}

// ── Federation ──

export function federationNewApplication(kind: "club" | "athlete", name: string, detail: string) {
  const path = kind === "club" ? "/portal/club-registrations" : "/portal/athletes?status=PENDING";
  return send(federationInbox(), kind === "club" ? `ახალი სტუდიის განაცხადი: ${name}` : `ახალი ათლეტი ელოდება დამტკიცებას: ${name}`, {
    heading: kind === "club" ? "ახალი სტუდიის განაცხადი" : "ახალი ათლეტი ელოდება დამტკიცებას",
    paragraphs: [detail],
    cta: { label: "განხილვა", url: `${siteUrl()}${path}` },
  });
}

// Shown by the settings page's "test mail" button.
export function testMailContent(sender: string): EmailContent {
  return {
    heading: "სატესტო წერილი",
    paragraphs: ["ეს სატესტო წერილია gndsf.ge-დან. თუ ამას კითხულობთ, ავტომატური ფოსტა მუშაობს."],
    facts: [["გამგზავნი", sender]],
    cta: { label: "gndsf.ge", url: siteUrl() },
  };
}

// ── Seminars / congress ──
// Sent from no-reply@gndsf.ge right after a person registers (e-mail is mandatory on the form).

type SeminarForMail = {
  slug: string;
  title: string;
  city: string;
  venue: string | null;
  startDate: Date;
  endDate: Date;
  contactPhone: string | null;
  sessions: { startsAt: Date; endsAt: Date; title: string; room: string | null; kind: keyof typeof KIND_LABELS }[];
};

// Day-by-day programme as a structured block (rendered as a table by the template).
// The most common session kind (e.g. "group masterclass") is not repeated on every row;
// only sessions of another kind get a label, and only when the title does not say it already.
function programme(s: SeminarForMail): Pick<EmailContent, "schedule"> & { note?: string } {
  const list = [...s.sessions].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  if (!list.length) return { note: "სრული გრაფიკი მალე გამოქვეყნდება ღონისძიების გვერდზე — იქ ყოველთვის ახალ ვერსიას ნახავთ." };
  const counts = new Map<string, number>();
  for (const x of list) counts.set(x.kind, (counts.get(x.kind) ?? 0) + 1);
  const common = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const days = new Map<string, typeof list>();
  for (const x of list) days.set(dayKey(x.startsAt), [...(days.get(dayKey(x.startsAt)) ?? []), x]);
  return {
    schedule: {
      title: counts.size === 1 ? `გრაფიკი · ${KIND_LABELS[common as keyof typeof KIND_LABELS]}` : "გრაფიკი",
      days: [...days.values()].map((d) => ({
        label: fmtDay(d[0].startsAt),
        rows: d.map((x) => {
          const kind = x.kind !== common && !x.title.includes(KIND_LABELS[x.kind]) ? KIND_LABELS[x.kind] : "";
          return {
            time: `${fmtTime(x.startsAt)}–${fmtTime(x.endsAt)}`,
            title: x.title,
            detail: [x.room, kind].filter(Boolean).join(" · ") || undefined,
          };
        }),
      })),
    },
  };
}

function seminarFacts(s: SeminarForMail, extra: [string, string][]): [string, string][] {
  return [
    ["ღონისძიება", s.title],
    ["თარიღი", fmtRange(s.startDate, s.endDate)],
    ["ადგილი", [s.city, s.venue].filter(Boolean).join(", ")],
    ...extra,
  ];
}

const seminarCta = (s: SeminarForMail) => ({
  label: "ღონისძიების გვერდი",
  url: `${siteUrl()}/seminars/${s.slug}`,
  note: "გრაფიკი შეიძლება განახლდეს — ყოველთვის ამ გვერდზეა ბოლო ვერსია.",
});

export function seminarRegistered(to: string | null | undefined, s: SeminarForMail, p: { fullName: string; role: keyof typeof ROLE_LABELS; clubName: string | null }) {
  return send(to, `GNDSF — რეგისტრაცია მიღებულია: ${s.title}`, {
    heading: "რეგისტრაცია მიღებულია",
    paragraphs: [
      `გამარჯობა, ${p.fullName}!`,
      `თქვენ წარმატებით დარეგისტრირდით ღონისძიებაზე „${s.title}“. ქვემოთ იხილავთ დეტალებს და გრაფიკს.`,
      programme(s).note ?? "",
      s.contactPhone ? `კითხვებისთვის: ${s.contactPhone}` : "",
    ].filter(Boolean),
    schedule: programme(s).schedule,
    facts: seminarFacts(s, [
      ["მონაწილე", p.fullName],
      ["როლი", ROLE_LABELS[p.role]],
      ...(p.clubName ? ([["სტუდია", p.clubName]] as [string, string][]) : []),
    ]),
    cta: seminarCta(s),
  });
}

export function seminarIndividualRequested(
  to: string | null | undefined,
  s: SeminarForMail,
  p: { fullName: string; clubName: string },
) {
  return send(to, `GNDSF — ინდივიდუალური გაკვეთილის მოთხოვნა მიღებულია: ${s.title}`, {
    heading: "მოთხოვნა მიღებულია",
    paragraphs: [
      `გამარჯობა, ${p.fullName}!`,
      `თქვენი მოთხოვნა ინდივიდუალურ გაკვეთილზე ღონისძიებაზე „${s.title}“ მივიღეთ. ორგანიზატორი დაგიკავშირდებათ და შეგითანხმებთ ლექტორსა და დროს.`,
      s.contactPhone ? `კითხვებისთვის: ${s.contactPhone}` : "",
    ].filter(Boolean),
    facts: seminarFacts(s, [["მონაწილე", p.fullName], ["სტუდია", p.clubName]]),
    cta: seminarCta(s),
  });
}

// Sent when the organizer schedules an individual request: the participant's own lesson table
// (the matching PDF is attached by the caller).
export function seminarRequestScheduled(
  to: string | null | undefined,
  s: SeminarForMail,
  p: {
    fullName: string;
    clubName: string | null;
    partnerName: string | null;
    lessons: { startsAt: Date; endsAt: Date; coach: string | null; hall: string | null }[];
    amount: string | null;
    note: string | null;
  },
  attachments?: { filename: string; content: Buffer }[],
) {
  const lessons = [...p.lessons].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const days = new Map<string, { startsAt: Date; endsAt: Date; coach: string | null; hall: string | null; n: number }[]>();
  lessons.forEach((x, i) => days.set(dayKey(x.startsAt), [...(days.get(dayKey(x.startsAt)) ?? []), { ...x, n: i + 1 }]));
  return send(
    to,
    `GNDSF — თქვენი ინდივიდუალური გაკვეთილების განრიგი: ${s.title}`,
    {
      heading: "ინდივიდუალური გაკვეთილები დაგეგმილია",
      paragraphs: [
        `გამარჯობა, ${p.fullName}!`,
        `თქვენი მოთხოვნა ღონისძიებაზე „${s.title}“ დამტკიცდა. გაკვეთილების განრიგი ქვემოთაა${attachments?.length ? " და PDF ცხრილი თან გიერთვით" : ""}.`,
        p.note ? `შენიშვნა: ${p.note}` : "",
        s.contactPhone ? `კითხვებისთვის: ${s.contactPhone}` : "",
      ].filter(Boolean),
      schedule: {
        title: `გაკვეთილები (${lessons.length})`,
        days: [...days.values()].map((d) => ({
          label: fmtDay(d[0].startsAt),
          rows: d.map((x) => ({
            time: `${fmtTime(x.startsAt)}–${fmtTime(x.endsAt)}`,
            title: `გაკვეთილი ${x.n}`,
            detail: [x.coach, x.hall].filter(Boolean).join(" · ") || undefined,
          })),
        })),
      },
      facts: seminarFacts(s, [
        ["მონაწილე", p.fullName],
        ...(p.partnerName ? [["მეწყვილე", p.partnerName] as [string, string]] : []),
        ...(p.clubName ? [["სტუდია", p.clubName] as [string, string]] : []),
        ...(() => { const names = [...new Set(lessons.map((x) => x.coach).filter((x): x is string => !!x))]; return names.length ? [["ლექტორი", names.join(", ")] as [string, string]] : []; })(),
        ["გაკვეთილების რაოდენობა", String(lessons.length)],
        ...(p.amount ? [["გადასახდელი", p.amount] as [string, string]] : []),
      ]),
      cta: seminarCta(s),
    },
    attachments,
  );
}

// The full individual-lessons table, e-mailed to the organizer / admin who asked for it.
export function seminarScheduleToStaff(
  to: string | null | undefined,
  title: string,
  attachments: { filename: string; content: Buffer }[],
) {
  return send(
    to,
    `GNDSF — ინდივიდუალური გაკვეთილების ცხრილი: ${title}`,
    {
      heading: "ინდივიდუალური გაკვეთილების ცხრილი",
      paragraphs: [`თან გიერთვით ღონისძიების „${title}“ ყველა ინდივიდუალური გაკვეთილის სრული ცხრილი (PDF).`],
    },
    attachments,
  );
}

export function seminarSlotsBooked(
  to: string | null | undefined,
  s: SeminarForMail,
  p: { fullName: string; clubName: string; slots: { startsAt: Date; endsAt: Date; coach: string; room: string | null }[] },
) {
  const slots = [...p.slots].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  return send(to, `GNDSF — ინდივიდუალური გაკვეთილი დაჯავშნილია: ${s.title}`, {
    heading: "დრო დაჯავშნილია",
    paragraphs: [
      `გამარჯობა, ${p.fullName}!`,
      `თქვენი ინდივიდუალური გაკვეთილები ღონისძიებაზე „${s.title}“ დაჯავშნილია:`,
      slots.map((x) => `${fmtDay(x.startsAt)}, ${fmtTime(x.startsAt)}–${fmtTime(x.endsAt)} — ${x.coach}${x.room ? ` (${x.room})` : ""}`).join("\n"),
      programme(s).note ?? "",
      s.contactPhone ? `კითხვებისთვის: ${s.contactPhone}` : "",
    ].filter(Boolean),
    schedule: programme(s).schedule,
    facts: seminarFacts(s, [["მონაწილე", p.fullName], ["სტუდია", p.clubName]]),
    cta: seminarCta(s),
  });
}


// Seminar programme (or judges' exam schedule) for registered participants — a separate letter
// from the individual-lessons table; each person only gets the kind that concerns them.
export function seminarProgramMail(
  to: string | null | undefined,
  s: SeminarForMail,
  p: { fullName: string; kind: "sem" | "exam"; sessions: { startsAt: Date; endsAt: Date; title: string; lecturer: string | null; room: string | null }[]; publicUrl: string },
) {
  const sessions = [...p.sessions].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const days = new Map<string, typeof sessions>();
  sessions.forEach((x) => days.set(dayKey(x.startsAt), [...(days.get(dayKey(x.startsAt)) ?? []), x]));
  const exam = p.kind === "exam";
  return send(
    to,
    `GNDSF — ${exam ? "საკვალიფიკაციო გამოცდის განრიგი" : "სემინარების განრიგი"}: ${s.title}`,
    {
      heading: exam ? "საკვალიფიკაციო გამოცდის განრიგი" : "სემინარების განრიგი",
      paragraphs: [
        `გამარჯობა, ${p.fullName}!`,
        exam ? `გიგზავნით ღონისძიების „${s.title}“ საკვალიფიკაციო გამოცდის განრიგს.` : `გიგზავნით ღონისძიების „${s.title}“ სემინარების განრიგს.`,
        s.contactPhone ? `კითხვებისთვის: ${s.contactPhone}` : "",
      ].filter(Boolean),
      schedule: {
        title: exam ? "გამოცდა" : "სემინარები",
        days: [...days.values()].map((d) => ({
          label: fmtDay(d[0].startsAt),
          rows: d.map((x) => ({ time: `${fmtTime(x.startsAt)}–${fmtTime(x.endsAt)}`, title: x.title, detail: [x.lecturer, x.room].filter(Boolean).join(" · ") || undefined })),
        })),
      },
      facts: seminarFacts(s, []),
      cta: { label: "სრული განრიგი", url: p.publicUrl, note: "გრაფიკი შეიძლება განახლდეს — ყოველთვის ამ ბმულზეა ბოლო ვერსია." },
    },
  );
}
