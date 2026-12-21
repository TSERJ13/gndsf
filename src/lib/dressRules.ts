// WDSF Dress Regulations (2016 AGM, Rome), in plain words for the dress-code
// page. Every text is bilingual {ka, en}; the page picks the visitor's language.
import type { Outfit } from "@/components/dress/Mannequin3D";

export type L = { ka: string; en: string };
export type Age = "juv" | "jun1" | "senior";
export type Gender = "M" | "F";
export type Disc = "ST" | "LA";
export type Verdict = "no" | "limit" | "free";

export const AGES: { key: Age; label: L; sub: L }[] = [
  { key: "juv", label: { ka: "იუვენალები", en: "Juvenile" }, sub: { ka: "Juvenile", en: "Youngest" } },
  { key: "jun1", label: { ka: "იუნიორები I", en: "Junior I" }, sub: { ka: "Junior I", en: "Junior I" } },
  { key: "senior", label: { ka: "უფროსები", en: "Junior II+" }, sub: { ka: "Junior II+", en: "Youth · Adult · Senior" } },
];

export const C = {
  black: "#151515",
  navy: "#151826",
  white: "#f5f5f3",
  red: "#c0192c",
  royal: "#2346b5",
  teal: "#0f8b8d",
  wine: "#8b1e0f",
  purple: "#6d2bb3",
  gold: "#d8a531",
};

export type Look = { id: string; name: L; outfit: Outfit; items: { text: L; color?: string }[] };

// Realistic mannequin photos in /public/dress. A look shows its photo when the
// file is listed here, otherwise the 3D model.
const PHOTOS = new Set<string>();
const PHOTO_OF: Record<string, string> = {
  "juv-m": "m-juv", "jun1-m-st": "m-jun1-st", tails: "m-tails", suit: "m-suit", "la-m:jun1": "m-jun1-la", "la-m:senior": "m-la",
  "juv-f-st": "f-juv-st", "juv-f-la": "f-juv-la", "f-st:jun1": "f-jun1-st", "f-st:senior": "f-st", "f-la:jun1": "f-jun1-la", "f-la:senior": "f-la",
};
export function photoFor(age: Age, id: string): string | null {
  const name = PHOTO_OF[`${id}:${age}`] ?? PHOTO_OF[id];
  return name && PHOTOS.has(name) ? `/dress/${name}.jpg` : null;
}
export const JUV_EXAMPLES = ["f-juv-ex1", "f-juv-ex2", "f-juv-ex3", "f-juv-ex4"].filter((n) => PHOTOS.has(n)).map((n) => `/dress/${n}.jpg`);

const shoesM = { color: C.black, heel: 0.025 };
const shoesF = (h: number) => ({ color: "#d9b38c", heel: h });

/** What may be worn — the outfit(s) for each age × gender × discipline. */
export function looks(age: Age, g: Gender, d: Disc): Look[] {
  if (g === "M") {
    if (age === "juv")
      return [
        {
          id: "juv-m",
          name: { ka: "თეთრი პერანგი და შავი შარვალი", en: "White shirt, black trousers" },
          outfit: { gender: "M", child: true, model: "/dress/real/juv-m.glb", top: { kind: "shirt", color: C.white, sleeve: "long" }, bottom: { kind: "trousers", color: C.black, stripe: true }, tie: { kind: "tie", color: C.black }, socks: C.black, shoes: shoesM },
          items: [
            { text: { ka: "თეთრი, გრძელსახელოიანი პერანგი ან თეთრი/შავი ყელიანი (polo neck) მაისური", en: "White long-sleeved shirt or white/black polo-neck top" }, color: C.white },
            { text: { ka: "მხოლოდ შავი შარვალი (გვერდზე ატლასის ზოლი დაშვებულია)", en: "Black only trousers (satin side stripe allowed)" }, color: C.black },
            { text: { ka: "მხოლოდ შავი ჰალსტუხი ან პეპელა", en: "Black only tie or bow tie" }, color: C.black },
            { text: { ka: "მხოლოდ შავი წინდები", en: "Black only socks" }, color: C.black },
            { text: { ka: "პერანგი ჩატანებულია, სახელოები არ იკეცება, ბრჭყვიალა ან ჭრელი ქსოვილი აკრძალულია", en: "Shirt tucked in, no rolled sleeves, no shiny or patterned fabric" } },
          ],
        },
      ];
    if (d === "LA")
      return [
        {
          id: "la-m",
          name: { ka: "ნებისმიერი ფერის პერანგი", en: "Any colour shirt" },
          outfit: { gender: "M", age: age === "jun1" ? "teen" : "adult", top: { kind: "latinShirt", color: age === "jun1" ? C.royal : C.black, sleeve: "long" }, bottom: { kind: "trousers", color: age === "jun1" ? C.royal : C.navy }, shoes: shoesM },
          items: [
            { text: { ka: "ნებისმიერი ფერის პერანგი ან ზედა (ჩატანებული ან გარეთ)", en: "Shirt/top in any colour (tucked in or out)" } },
            { text: { ka: "გახსნა — მაქსიმუმ მკერდის ძვლამდე", en: "May be opened down to the breastbone" } },
            { text: { ka: "შარვალი ნებისმიერი ფერის, კანის ფერის გარდა", en: "Trousers in any colour except skin colour" } },
            ...(age === "senior" ? [{ text: { ka: "გახსნის ზღვარი — ქამრის ბალთის ცენტრი", en: "Shirt may open to the centre of the belt buckle" } }] : []),
          ],
        },
      ];
    if (age === "jun1")
      return [
        {
          id: "jun1-m-st",
          name: { ka: "პერანგი, ჟილეტი და ჰალსტუხი", en: "Shirt, vest and tie" },
          outfit: { gender: "M", age: "teen", top: { kind: "shirt", color: C.white, sleeve: "long" }, jacket: { kind: "vest", color: C.black }, bottom: { kind: "trousers", color: C.black }, tie: { kind: "tie", color: C.black }, socks: C.black, shoes: shoesM },
          items: [
            { text: { ka: "თეთრი გრძელსახელოიანი პერანგი ან თეთრი/შავი ყელიანი მაისური", en: "White long-sleeved shirt or white/black polo-neck top" }, color: C.white },
            { text: { ka: "შავი ჟილეტი — სურვილისამებრ", en: "Black vest — optional" }, color: C.black },
            { text: { ka: "მხოლოდ შავი შარვალი და შავი წინდები", en: "Black only trousers and socks" }, color: C.black },
            { text: { ka: "შავი ჰალსტუხი ჩვეულებრივ პერანგზე, ან თეთრი პეპელა ფრთისებრსაყელოიან პერანგზე", en: "Black tie with a plain shirt, or white bow tie with a wing-collar shirt" } },
          ],
        },
      ];
    return [
      {
        id: "tails",
        name: { ka: "ფრაკი", en: "Tail suit" },
        outfit: { gender: "M", top: { kind: "shirt", color: C.white, sleeve: "long" }, jacket: { kind: "tails", color: C.black }, bottom: { kind: "trousers", color: C.black, stripe: true }, tie: { kind: "bow", color: C.white }, socks: C.black, shoes: shoesM },
        items: [
          { text: { ka: "შავი ფრაკი და შავი შარვალი", en: "Black tails and trousers" }, color: C.black },
          { text: { ka: "თეთრი ჟილეტი, თეთრი ფრაკის პერანგი", en: "White waistcoat and tail shirt" }, color: C.white },
          { text: { ka: "თეთრი პეპელა", en: "White bow tie" }, color: C.white },
        ],
      },
      {
        id: "suit",
        name: { ka: "კოსტიუმი", en: "Jacket suit" },
        outfit: { gender: "M", top: { kind: "shirt", color: C.white, sleeve: "long" }, jacket: { kind: "suit", color: C.black }, bottom: { kind: "trousers", color: C.black }, tie: { kind: "tie", color: C.black }, socks: C.black, shoes: shoesM },
        items: [
          { text: { ka: "შავი (ან მუქი ლურჯი) პიჯაკი და შარვალი", en: "Black (or midnight blue) jacket and trousers" }, color: C.black },
          { text: { ka: "თეთრი პერანგი და შავი ჰალსტუხი, ან ფრაკის პერანგი და თეთრი პეპელა", en: "White shirt with black tie, or tail shirt with white bow tie" }, color: C.white },
        ],
      },
    ];
  }

  // female
  if (age === "juv") {
    // the one-colour dress is allowed in both disciplines; Standard also allows a white top with a black skirt
    const dress: Look =
      {
        id: "juv-f-la",
        name: { ka: "ერთფეროვანი მარტივი კაბა", en: "Simple one-colour dress" },
        outfit: { gender: "F", child: true, model: "/dress/real/juv-f.glb", top: { kind: "bodice", color: C.red, sleeve: "short", neck: "round" }, bottom: { kind: "skirt", color: C.red, length: "knee", flare: 0.65 }, hair: "bun", socks: C.white, shoes: shoesF(0.03) },
        items: [
          { text: { ka: "მარტივი ერთფეროვანი კაბა (კანის ფერის გარდა) + შორტი", en: "Simple one-colour dress (not skin colour) + panties" }, color: C.red },
          { text: { ka: "ან ერთფეროვანი ლეოტარდი, იმავე ფერის ქვედაბოლოთი", en: "Or a one-colour leotard with a same-colour skirt attached" } },
          { text: { ka: "დაშვებული ყელი, სახელო და ქვედაბოლო — იხილეთ ქვემოთ, კონსტრუქტორში", en: "Allowed necklines, sleeves and skirts — see the builder below" } },
        ],
      };
    if (d === "ST")
      return [
        dress,
        {
          id: "juv-f-st",
          name: { ka: "თეთრი ბლუზა და შავი ქვედაბოლო", en: "White blouse, black skirt" },
          outfit: { gender: "F", child: true, top: { kind: "blouse", color: C.white, sleeve: "short", neck: "round" }, bottom: { kind: "skirt", color: C.black, length: "knee", flare: 0.55 }, hair: "bun", socks: C.white, shoes: shoesF(0.03) },
          items: [
            { text: { ka: "თეთრი ბლუზა, ლეოტარდი ან მაისური", en: "White blouse, leotard or T-shirt" }, color: C.white },
            { text: { ka: "მხოლოდ შავი ქვედაბოლო", en: "Black only skirt" }, color: C.black },
            { text: { ka: "სიგრძე: მუხლზე მაქს. 10 სმ-ით მაღლა, მუხლისთავის ქვემოთ — არა", en: "Length: at most 10 cm above the knee, not below the kneecap" } },
          ],
        },
      ];
    return [dress];
  }
  const color = age === "jun1" ? (d === "ST" ? C.royal : C.teal) : d === "ST" ? C.purple : C.red;
  if (d === "ST")
    return [
      {
        id: "f-st",
        name: { ka: "სტანდარტის კაბა", en: "Standard dress" },
        outfit: { gender: "F", age: age === "jun1" ? "teen" : "adult", top: { kind: "bodice", color, sleeve: age === "senior" ? "long" : "none", neck: age === "senior" ? "v" : "round" }, bottom: { kind: "skirt", color, length: "long", flare: 0.75 }, hair: "bun", shoes: shoesF(0.05) },
        items: [
          { text: age === "jun1" ? { ka: "საშეჯიბრო კაბა — ნებისმიერი ფერის, კანის ფერის გარდა", en: "Competition dress — any colour except skin colour" } : { ka: "საშეჯიბრო კაბა — ნებისმიერი ფერის", en: "Competition dress — any colour" }, color },
          { text: { ka: "გრძელი ქვედაბოლო, ორივე მუხლს ფარავს; ჭრილი — მაქსიმუმ მუხლამდე", en: "Long skirt covering both knees; a split may not go above the knee" } },
          { text: { ka: "ორნაწილიანი კაბა აკრძალულია", en: "Two-piece dresses are not allowed" } },
        ],
      },
    ];
  return [
    {
      id: "f-la",
      name: { ka: "ლათინურის კაბა", en: "Latin dress" },
      outfit: age === "senior"
        ? { gender: "F", top: { kind: "bra", color, sleeve: "none" }, bottom: { kind: "skirt", color, length: "short", flare: 0.5, fringe: true, low: true }, hair: "ponytail", shoes: shoesF(0.06) }
        : { gender: "F", age: "teen", top: { kind: "bodice", color, sleeve: "none", neck: "v" }, bottom: { kind: "skirt", color, length: "short", flare: 0.6, fringe: true }, hair: "ponytail", shoes: shoesF(0.05) },
      items: [
        { text: age === "jun1" ? { ka: "საშეჯიბრო კაბა — ნებისმიერი ფერის, კანის ფერის გარდა", en: "Competition dress — any colour except skin colour" } : { ka: "საშეჯიბრო კაბა — ნებისმიერი ფერის", en: "Competition dress — any colour" }, color },
        { text: { ka: "ქვედაბოლო ქსოვილის, ფოჩების, ბუმბულის ან მძივების; გვერდებზე შეიძლება იყოს გახსნილი", en: "Skirt of fabric, fringe, feathers or beads; may be open at the sides" } },
        { text: { ka: "უძრავად დგომისას ქვედაბოლომ წინიდან და უკნიდან სრულად უნდა დაფაროს შორტი", en: "Standing still, the skirt must fully cover the panties front and back" } },
        { text: { ka: "ორნაწილიანი დაშვებულია, მაგრამ ზედა ნაწილი მხოლოდ ბიკინი არ უნდა იყოს", en: "Two-piece allowed, but the top must not be a bikini top only" } },
      ],
    },
  ];
}

/** Rows of the WDSF tables 2–6 for one age group and gender. */
export function ruleRows(age: Age, g: Gender): { icon: "sparkle" | "shoe" | "hair" | "makeup" | "gem"; title: L; verdict: Verdict; lines: L[] }[] {
  const free = (title: L, icon: "sparkle" | "shoe" | "hair" | "makeup" | "gem") => ({ icon, title, verdict: "free" as const, lines: [{ ka: "შეზღუდვა არ არის", en: "No restriction" }] });
  const T = {
    deco: { ka: "დეკორაცია და ბრჭყვიალა", en: "Decorations and light effects" },
    shoes: { ka: "ფეხსაცმელი, წინდები, კოლგოტი", en: "Shoes, socks, tights" },
    hair: { ka: "ვარცხნილობა", en: "Hairstyle" },
    makeup: { ka: "მაკიაჟი", en: "Make-up" },
    jewel: { ka: "დეკორატიული სამკაული", en: "Decoration jewellery" },
  };
  const rows = [];
  // decorations
  if (age === "senior") rows.push(free(T.deco, "sparkle"));
  else if (age === "juv" || g === "M")
    rows.push({ icon: "sparkle" as const, title: T.deco, verdict: "no" as const, lines: [{ ka: "ნებისმიერი დეკორაცია აკრძალულია", en: "Any decoration is not allowed" }, { ka: "ბრჭყვიალა ქსოვილი (მეტალიკი, ბლესტკი, თვალები) აკრძალულია", en: "Fabric with light effects (metallic, glitter, sequins) not allowed" }] });
  else
    rows.push({ icon: "sparkle" as const, title: T.deco, verdict: "limit" as const, lines: [{ ka: "ბრჭყვიალა დეკორაცია (სტრაზი, თვალები, მძივები) — აკრძალულია", en: "Decoration with light effects (rhinestones, sequins, beads) — not allowed" }, { ka: "უბრჭყვიალო დეკორაცია (ბუმბული, ყვავილი, ბაფთა, ფოჩი, მაქმანი) — დაშვებულია", en: "Decoration without light effects (feathers, flowers, bows, fringe, lace) — allowed" }, { ka: "ბრჭყვიალა ქსოვილი — აკრძალულია", en: "Fabric with light effects — not allowed" }] });
  // shoes
  if (g === "M") {
    if (age === "juv") rows.push({ icon: "shoe" as const, title: T.shoes, verdict: "limit" as const, lines: [{ ka: "ქუსლი — მაქსიმუმ 2,5 სმ", en: "Heel — max 2.5 cm" }, { ka: "შავი წინდები სავალდებულოა", en: "Black socks must be worn" }] });
    else rows.push(free(T.shoes, "shoe"));
  } else if (age === "juv") rows.push({ icon: "shoe" as const, title: T.shoes, verdict: "limit" as const, lines: [{ ka: "ქუსლი — ბლოკი, მაქსიმუმ 3,5 სმ", en: "Heel — block, max 3.5 cm" }, { ka: "ნებისმიერი ფერის მოკლე წინდები დაშვებულია", en: "Short socks in any colour allowed" }, { ka: "კოლგოტი — მხოლოდ კანის ფერის; ბადისებრი აკრძალულია", en: "Tights — skin colour only; mesh not allowed" }] });
  else if (age === "jun1") rows.push({ icon: "shoe" as const, title: T.shoes, verdict: "limit" as const, lines: [{ ka: "ქუსლი — მაქსიმუმ 5 სმ", en: "Heel — max 5 cm" }, { ka: "მოკლე წინდები დაშვებულია", en: "Short socks allowed" }, { ka: "ბადისებრი კოლგოტი აკრძალულია", en: "Mesh tights not allowed" }] });
  else rows.push(free(T.shoes, "shoe"));
  // hair
  if (g === "M") rows.push({ icon: "hair" as const, title: T.hair, verdict: "limit" as const, lines: [{ ka: "გრძელი თმა შეკრული უნდა იყოს კუდად", en: "Long hair must be worn in a pony tail" }] });
  else if (age === "juv") rows.push({ icon: "hair" as const, title: T.hair, verdict: "no" as const, lines: [{ ka: "დეკორაცია, ხელოვნური თმა და ფერადი ლაქი — აკრძალულია", en: "Decoration, artificial hair parts and coloured hairspray — not allowed" }] });
  else if (age === "jun1") rows.push({ icon: "hair" as const, title: T.hair, verdict: "limit" as const, lines: [{ ka: "ბრჭყვიალა დეკორაცია და ფერადი ლაქი — აკრძალულია", en: "Decoration with light effects and coloured hairspray — not allowed" }, { ka: "უბრჭყვიალო დეკორაცია — დაშვებულია", en: "Decoration without light effects — allowed" }] });
  else rows.push(free(T.hair, "hair"));
  // make-up
  if (age === "senior") rows.push(free(T.makeup, "makeup"));
  else rows.push({ icon: "makeup" as const, title: T.makeup, verdict: "no" as const, lines: [{ ka: "მაკიაჟი აკრძალულია: სახის მაკიაჟი, ხელოვნური გარუჯვა, ხელოვნური ფრჩხილები და წამწამები", en: "Make-up not allowed: face make-up, artificial tan, artificial nails and eyelashes" }] });
  // jewellery
  if (age === "juv") rows.push({ icon: "gem" as const, title: T.jewel, verdict: "no" as const, lines: [{ ka: "დეკორატიული სამკაული აკრძალულია (პირადი სამკაული — არა)", en: "Decoration jewellery not allowed (personal jewellery is fine)" }] });
  else if (age === "jun1") rows.push({ icon: "gem" as const, title: T.jewel, verdict: "limit" as const, lines: [{ ka: "ბრჭყვიალა დეკორატიული სამკაული — აკრძალულია", en: "Decoration jewellery with light effects — not allowed" }, { ka: "უბრჭყვიალო — დაშვებულია", en: "Without light effects — allowed" }] });
  else rows.push(free(T.jewel, "gem"));
  return rows;
}

export const GENERAL: L[] = [
  { ka: "გოგონებს არ შეუძლიათ მხოლოდ შორტით, კიულოტით ან ლეოტარდით გამოსვლა — ქვედაბოლოსთან ერთად შეიძლება. აცვიათ ქვედაბოლო, კაბა ან გრძელი შარვალი.", en: "Female athletes may not wear shorts, culottes or leotards alone, only with a skirt. They wear a skirt, dress or long trousers." },
  { ka: "კოსტიუმი უნდა ფარავდეს სხეულის ინტიმურ ზონებს.", en: "The costume must cover the intimate parts of the body." },
  { ka: "კაბა და მაკიაჟი უნდა შეესაბამებოდეს ასაკს და შეჯიბრების დონეს.", en: "Dress and make-up must suit the athlete's age and competition level." },
  { ka: "Junior II-დან უფროსებისთვის რეკომენდებულია პიჯაკი ან ჟილეტი, საყელოიანი პერანგით და ჰალსტუხით.", en: "From Junior II up a jacket or vest with collared shirt and tie is recommended." },
  { ka: "რელიგიური სიმბოლო დეკორაციად არ გამოიყენება; პირად სამკაულად — შეიძლება.", en: "Religious symbols may not be used as decoration, only as personal jewellery." },
  { ka: "მთავარ მსაჯს შეუძლია მოითხოვოს ნებისმიერი სამკაულის ან ნივთის მოხსნა, თუ ის საფრთხეს ქმნის.", en: "The Chairperson may require removal of any item that poses a danger." },
  { ka: "სპორტსმენს შეუძლია ჩაიცვას უფრო დაბალი ასაკობრივი კატეგორიის ფორმა.", en: "An athlete may compete in a costume required for a lower category." },
  { ka: "წესების დარღვევისას მთავარ მსაჯს შეუძლია შეაჩეროს წყვილი და მისი ქულები არ ჩაითვალოს.", en: "The Chairperson may suspend an athlete who does not comply, and their marks may not be recorded." },
];

export const TASTE: L = {
  ka: "„კარგი გემოვნების წესი“: თუ ქსოვილი, ფერი ან ჭრა ქმნის დარღვევის შთაბეჭდილებას, ეს დარღვევად ჩაითვლება, თუნდაც წესის ტექსტი პირდაპირ არ ირღვეოდეს. საბოლოო სიტყვა მთავარ მსაჯს ეკუთვნის.",
  en: "Good Taste Rule: material, colour or construction that gives the appearance of non-compliance is a breach, even if the wording is not broken. The Chairperson decides.",
};
export const SANCTION: L = {
  ka: "გაფრთხილების შემდეგ წყვილმა მაშინვე უნდა გამოასწოროს ფორმა, თორემ დისკვალიფიცირდება. განმეორებისას შესაძლებელია შეჯიბრებებიდან შეჩერება.",
  en: "After a warning the couple must comply at once or be disqualified. Repeat offenders can be suspended.",
};

export const COVERAGE: L[] = [
  { ka: "ტანგა და კანის ფერის შორტი აკრძალულია.", en: "Tangas and skin-coloured panties are not allowed." },
  { ka: "მკერდი დაფარული უნდა იყოს; ბიუსტჰალტერის ჯამებს შორის მანძილი — 5 სმ-ზე ნაკლები.", en: "Breasts must be covered; the gap between bra cups less than 5 cm." },
  { ka: "შორტის ზედა ხაზი სწორი, ჰორიზონტალურია — დუნდულებს შორის ხაზი არ უნდა ჩანდეს.", en: "The panties top line is straight and horizontal — the intergluteal line must not show." },
  { ka: "უკნიდან შორტი მთლიანად ფარავს დუნდულებს; წინიდან მიყვება ფეხისა და სხეულის შეერთების ხაზს.", en: "At the back the panties cover the whole buttocks; at the front they follow the leg–body line." },
  { ka: "გვერდზე შორტის ზედა და ქვედა ხაზს შორის მანძილი 5 სმ-ზე მეტი უნდა იყოს.", en: "On the side the distance between the top and bottom line must be more than 5 cm." },
  { ka: "ინტიმური ზონები გაუმჭვირვალე ქსოვილით უნდა იყოს დაფარული (გამჭვირვალე — მხოლოდ გაუმჭვირვალე სარჩულით).", en: "Intimate zones must be covered with non-transparent fabric (transparent only when lined)." },
];

export const COLORS: { code: string; swatch: string[]; text: L }[] = [
  { code: "Bo", swatch: [C.black], text: { ka: "მხოლოდ შავი", en: "Black only" } },
  { code: "B", swatch: [C.black, C.navy], text: { ka: "შავი ან მუქი ლურჯი", en: "Black or midnight blue" } },
  { code: "W", swatch: [C.white], text: { ka: "თეთრი", en: "White" } },
  { code: "C", swatch: [C.red, C.royal, C.gold], text: { ka: "ნებისმიერი ფერი, შერეულიც", en: "Any colour, mixed too" } },
  { code: "CnS", swatch: [C.teal, C.purple], text: { ka: "ნებისმიერი, კანის ფერის გარდა", en: "Any except skin colour" } },
  { code: "C1nS", swatch: [C.red], text: { ka: "ერთი ფერი, კანის ფერის გარდა", en: "One colour, not skin colour" } },
];
