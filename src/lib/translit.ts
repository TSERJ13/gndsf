// Georgian → Latin letters for English name fields (simplified, no apostrophes).
const MAP: Record<string, string> = {
  ა: "a", ბ: "b", გ: "g", დ: "d", ე: "e", ვ: "v", ზ: "z", თ: "t", ი: "i", კ: "k", ლ: "l", მ: "m", ნ: "n",
  ო: "o", პ: "p", ჟ: "zh", რ: "r", ს: "s", ტ: "t", უ: "u", ფ: "p", ქ: "k", ღ: "gh", ყ: "q", შ: "sh", ჩ: "ch",
  ც: "ts", ძ: "dz", წ: "ts", ჭ: "ch", ხ: "kh", ჯ: "j", ჰ: "h",
};

export const toLatin = (s: string) => [...s].map((c) => MAP[c] ?? c).join("");

/** "nino beridze" → "Nino Beridze" */
export const titleCase = (s: string) => s.replace(/(^|[\s-])(\p{L})/gu, (_, sep, ch) => sep + ch.toUpperCase());

/** Georgian name → English name field value. */
export const englishName = (s: string) => titleCase(toLatin(s.trim()));

const CITIES: Record<string, string> = {
  თბილისი: "Tbilisi", ბათუმი: "Batumi", ქუთაისი: "Kutaisi", რუსთავი: "Rustavi", გორი: "Gori", ზუგდიდი: "Zugdidi",
  ფოთი: "Poti", ხაშური: "Khashuri", სამტრედია: "Samtredia", სენაკი: "Senaki", ზესტაფონი: "Zestaponi",
  მარნეული: "Marneuli", თელავი: "Telavi", ახალციხე: "Akhaltsikhe", საჩხერე: "Sachkhere", ქობულეთი: "Kobuleti",
  ოზურგეთი: "Ozurgeti", კასპი: "Kaspi", ჭიათურა: "Chiatura", წყალტუბო: "Tskaltubo", საგარეჯო: "Sagarejo",
  გარდაბანი: "Gardabani", ბორჯომი: "Borjomi", ტყიბული: "Tkibuli", ხონი: "Khoni", ბოლნისი: "Bolnisi",
  ახალქალაქი: "Akhalkalaki", გურჯაანი: "Gurjaani", ყვარელი: "Kvareli", სიღნაღი: "Sighnaghi",
  დედოფლისწყარო: "Dedoplistskaro", ლაგოდეხი: "Lagodekhi", ახმეტა: "Akhmeta", მცხეთა: "Mtskheta",
  ამბროლაური: "Ambrolauri", ონი: "Oni", მესტია: "Mestia", ქარელი: "Khareli", ცხინვალი: "Tskhinvali",
  სოხუმი: "Sukhumi", გუდაუთა: "Gudauta", დუშეთი: "Dusheti", თიანეთი: "Tianeti", ლანჩხუთი: "Lanchkhuti",
  ჩოხატაური: "Chokhatauri", აბაშა: "Abasha", მარტვილი: "Martvili", ხობი: "Khobi", წალენჯიხა: "Tsalenjikha",
  ბაკურიანი: "Bakuriani", გუდაური: "Gudauri", ახალგორი: "Akhalgori", ფასანაური: "Pasanauri",
};

/** City name for the English site: known Georgian cities by their usual spelling, others transliterated. */
export const cityEn = (city: string) => {
  const c = city.trim();
  return CITIES[c] ?? englishName(c);
};
