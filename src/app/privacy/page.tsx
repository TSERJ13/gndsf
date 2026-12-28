
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("კონფიდენციალურობის პოლიტიკა") };
}

const p = "mt-3 text-[15px] leading-relaxed text-neutral-700";
const ul = "mt-3 space-y-2.5 text-[15px] leading-relaxed text-neutral-700";

// Section ids + titles (titles are existing translated strings).
const SECTIONS = [
  ["collect", "რა მონაცემებს ვაგროვებთ"],
  ["never", "რას არ ვაკეთებთ"],
  ["children", "ბავშვები (13 წლამდე)"],
  ["use", "რისთვის ვიყენებთ"],
  ["share", "ვისთან გადადის მონაცემები"],
  ["delete", "ანგარიშისა და მონაცემების წაშლა"],
  ["rights", "თქვენი უფლებები"],
  ["changes", "პოლიტიკის ცვლილებები"],
  ["contact", "კონტაქტი"],
] as const;

function Section({ n, id, title, children }: { n: number; id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-[120px] border-t border-neutral-200 pt-7 lg:scroll-mt-[210px]">
      <h2 className="flex items-baseline gap-3 text-[19px] font-bold leading-snug text-neutral-900">
        <span className="text-[14px] font-bold tabular-nums text-[#8B1E0F]">{String(n).padStart(2, "0")}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

const Dot = () => <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#8B1E0F]" aria-hidden />;

export default async function PrivacyPage() {
  const t = await getT();
  const L = ({ k, v }: { k: string; v: string }) => (
    <li className="flex gap-3"><Dot /><span><b className="text-neutral-900">{t(k)}</b>{" "}{t(v)}</span></li>
  );
  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 pb-20 pt-8 sm:px-6 lg:pt-16">
      <header className="max-w-3xl">
        <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#8B1E0F]">GNDSF</p>
        <h1 className="mt-2 break-words text-[26px] font-bold leading-tight text-neutral-900 sm:text-[34px]">{t("კონფიდენციალურობის პოლიტიკა")}</h1>
        <span className="mt-3 inline-block rounded-full bg-neutral-100 px-3 py-1 text-[12.5px] text-neutral-600">{t("განახლებულია: 2026 წლის დეკემბერი")}</span>
        <p className={p}>
          {t("საქართველოს სპორტცეკვების ეროვნული ფედერაცია (GNDSF, „ფედერაცია“) ამუშავებს თქვენს მონაცემებს მხოლოდ ისე, როგორც ეს საჭიროა ვებგვერდისა (gndsf.ge) და მობილური აპლიკაციის მუშაობისთვის. ეს პოლიტიკა ეხება ვებგვერდს და ფედერაციის ორივე აპს: GNDSF და GNDSF Athletes.")}
        </p>
      </header>

      <div className="mt-8 rounded-2xl border border-[#8B1E0F]/15 bg-[#8B1E0F]/[0.04] p-5 sm:p-6">
        <h2 className="text-[13px] font-bold uppercase tracking-wider text-[#8B1E0F]">{t("მოკლედ")}</h2>
        <ul className="mt-3 grid gap-2.5 text-[14.5px] leading-snug text-neutral-800 sm:grid-cols-2">
          <li className="flex gap-3"><Dot />{t("ვაგროვებთ მხოლოდ რეესტრისა და შეჯიბრებებისთვის საჭირო მონაცემებს.")}</li>
          <li className="flex gap-3"><Dot />{t("პირადი ნომერი, კონტაქტები და დოკუმენტები საჯარო არ არის.")}</li>
          <li className="flex gap-3"><Dot />{t("არ ვყიდით მონაცემებს და არ ვიყენებთ რეკლამის თრექინგს.")}</li>
          <li className="flex gap-3"><Dot />{t("ანგარიშის წაშლა თავად შეგიძლიათ, ნებისმიერ დროს.")}</li>
        </ul>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[230px_1fr]">
        <nav aria-label={t("სარჩევი")} className="lg:sticky lg:top-[210px] lg:self-start">
          <h2 className="text-[12px] font-bold uppercase tracking-wider text-neutral-400">{t("სარჩევი")}</h2>
          <ol className="mt-3 grid gap-1 sm:grid-cols-2 lg:grid-cols-1">
            {SECTIONS.map(([id, title], i) => (
              <li key={id}>
                <a href={`#${id}`} className="flex gap-2.5 rounded-lg px-2 py-1.5 text-[14px] text-neutral-700 hover:bg-neutral-100 hover:text-[#8B1E0F]">
                  <span className="w-5 shrink-0 tabular-nums text-neutral-400">{i + 1}.</span>
                  {t(title)}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-w-0 max-w-[720px] space-y-9">
          <Section n={1} id="collect" title={t("რა მონაცემებს ვაგროვებთ")}>
            <ul className={ul}>
              <L k="ანგარიში:" v="სახელი, გვარი, ელფოსტა, როლი (სპორტსმენი, კლუბის მენეჯერი, თანამშრომელი). პაროლი ინახება დაშიფრული სახით." />
              <L k="სპორტსმენის რეგისტრაცია და პროფილი:" v="სახელი, დაბადების თარიღი, სქესი, პირადი ნომერი, ელფოსტა, ტელეფონი, კლუბი, წყვილი, ფოტო, შედეგები და რეიტინგი. ნაწილი საჯაროა (სახელი, შედეგები, რეიტინგი, ფოტო), როგორც ეს სპორტული ფედერაციის რეესტრისთვისაა მიღებული; პირადი ნომერი, საკონტაქტო მონაცემები და დოკუმენტები საჯარო არ არის." />
              <L k="დოკუმენტები:" v="პირადობის მოწმობის ასლი და ხელმოწერილი შეთანხმება, რომლებიც სპორტსმენის რეგისტრაციის დასადასტურებლად იტვირთება. ისინი ინახება დახურულ საცავში და მხოლოდ ფედერაციის უფლებამოსილი თანამშრომლებისთვისაა ხელმისაწვდომი." />
              <L k="არასრულწლოვნები:" v="18 წლამდე სპორტსმენის რეგისტრაციას ადასტურებს მშობელი ან კანონიერი წარმომადგენელი; ამ შემთხვევაში ვინახავთ მშობლის სახელს, ელფოსტას, ტელეფონს და თანხმობას. მშობელს შეუძლია მოითხოვოს ბავშვის მონაცემების წაშლა." />
              <L k="კლუბები:" v="კლუბის დასახელება, მისამართი, ტელეფონი, საკონტაქტო პირი და მენეჯერის ელფოსტა." />
              <L k="სემინარებზე რეგისტრაცია:" v="სახელი, გვარი, სტუდია, ტელეფონის ნომერი (დადასტურებისთვის SMS-ით) და არჩეული დრო." />
              <L k="ვებგვერდის სტატისტიკა:" v="gndsf.ge-ზე (ბრაუზერში, და არა აპებში) Google Analytics აგროვებს ანონიმურ სტატისტიკას: რომელი გვერდები ინახულეს, რა მოწყობილობიდან და რომელი ქვეყნიდან. ამისთვის გამოიყენება ქუქი-ფაილები. ეს მონაცემები თქვენს ანგარიშს არ უკავშირდება და რეკლამისთვის არ გამოიყენება. მისი გამორთვა შეგიძლიათ ბრაუზერის პარამეტრებში ან Google Analytics Opt-out დამატებით." />
              <L k="შეტყობინებები აპში:" v="თქვენი მოწყობილობის შეტყობინების იდენტიფიკატორი (push token), რათა გამოგიგზავნოთ სიახლეები და შეხსენებები. შეგიძლიათ გამორთოთ ტელეფონის პარამეტრებში." />
            </ul>
          </Section>

          <Section n={2} id="never" title={t("რას არ ვაკეთებთ")}>
            <p className={p}>{t("არ ვყიდით და არ ვუზიარებთ თქვენს მონაცემებს რეკლამის მიზნით, არ ვიყენებთ რეკლამის თრექინგს და არ ვაგროვებთ ზუსტ მდებარეობას. არ ვადევნებთ თვალს თქვენს ქმედებებს სხვა აპებსა და ვებგვერდებზე.")}</p>
          </Section>

          <Section n={3} id="children" title={t("ბავშვები (13 წლამდე)")}>
            <p className={p}>{t("GNDSF Athletes აპით სარგებლობენ ფედერაციაში რეგისტრირებული სპორტსმენები, მათ შორის იუვენალები (9–12 წელი). ბავშვის ანგარიშს ქმნის ფედერაცია ან კლუბი, მხოლოდ მშობლის ან კანონიერი წარმომადგენლის თანხმობით.")}</p>
            <ul className={ul}>
              <L k="რას ვაგროვებთ:" v="მხოლოდ იმას, რაც სპორტსმენის რეგისტრაციისა და შეჯიბრებებისთვისაა საჭირო (იხ. ზემოთ), და მოწყობილობის შეტყობინების იდენტიფიკატორს." />
              <L k="რას არ ვაკეთებთ:" v="აპში არ არის რეკლამა, ყიდვები, ჩატი ან სხვა მომხმარებლებთან კომუნიკაცია; არ ვაგროვებთ მდებარეობას, არ ვიყენებთ თრექინგს და ბავშვის მონაცემებს არავის ვუზიარებთ." />
              <L k="მშობლის უფლებები:" v="მშობელს შეუძლია ნახოს, შეასწოროს ან წაშალოს ბავშვის მონაცემები და ანგარიში — აპში (კაბინეტი → ანგარიშის წაშლა) ან contact@gndsf.ge-ზე მოწერით." />
            </ul>
          </Section>

          <Section n={4} id="use" title={t("რისთვის ვიყენებთ")}>
            <p className={p}>{t("მონაცემებს ვიყენებთ სპორტსმენთა და კლუბების რეესტრის წარმოებისთვის, შეჯიბრებებში მონაწილეობის, შედეგებისა და რეიტინგის გამოსათვლელად, ელექტრონული ბარათის (E-CARD) გასაცემად, სემინარებზე რეგისტრაციისა და ფედერაციის შეტყობინებების გასაგზავნად.")}</p>
          </Section>

          <Section n={5} id="share" title={t("ვისთან გადადის მონაცემები")}>
            <p className={p}>{t("მონაცემები ინახება უსაფრთხო ღრუბლოვან სერვისებზე (ბაზა, ფაილების საცავი და ჰოსტინგი), შეტყობინებების გაგზავნა ხდება Apple და Google სისტემებით, SMS-ის გაგზავნა — ადგილობრივი SMS პროვაიდერით. ეს სერვისები მონაცემებს ამუშავებენ მხოლოდ ჩვენი დავალებით. მონაცემებს სხვას არ გადავცემთ, გარდა კანონით გათვალისწინებული შემთხვევებისა.")}</p>
          </Section>

          <Section n={6} id="delete" title={t("ანგარიშისა და მონაცემების წაშლა")}>
            <p className={p}>
              {t("ანგარიშის წაშლა შეგიძლიათ თავად, აპში ან gndsf.ge-ზე: სპორტსმენებისთვის")}{" "}<b className="text-neutral-900">{t("კაბინეტი → ანგარიშის წაშლა")}</b>{t(", კლუბებისა და თანამშრომლებისთვის")}{" "}<b className="text-neutral-900">{t("პარამეტრები → ანგარიშის წაშლა")}</b>{t(". დასადასტურებლად საჭიროა პაროლი.")}
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-neutral-200 bg-white p-4">
                <h3 className="text-[14px] font-bold text-[#8B1E0F]">{t("წაიშლება დაუყოვნებლივ:")}</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-neutral-700">{t("ანგარიში (ელფოსტა, პაროლი, სახელი), შეტყობინებების იდენტიფიკატორები, და სპორტსმენის შემთხვევაში — ელფოსტა, ტელეფონი, პირადი ნომერი, მშობლის მონაცემები, ფოტო და ატვირთული დოკუმენტები.")}</p>
              </div>
              <div className="rounded-xl border border-neutral-200 bg-white p-4">
                <h3 className="text-[14px] font-bold text-neutral-900">{t("შენარჩუნდება:")}</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-neutral-700">{t("სპორტსმენის სახელი, გვარი, შედეგები და რეიტინგი, რადგან ისინი ფედერაციის ოფიციალური სპორტული ისტორიის ნაწილია, ასევე ტექნიკური ცვლილებების ჟურნალი ანონიმიზებული სახით (ელფოსტის გარეშე).")}</p>
              </div>
            </div>
            <p className={p}>
              {t("თუ გსურთ სრული წაშლა, შედეგებისა და სახელის ჩათვლით, მოგვწერეთ")}{" "}<a className="font-medium text-[#8B1E0F] underline underline-offset-2" href="mailto:contact@gndsf.ge?subject=მონაცემების%20სრული%20წაშლა">contact@gndsf.ge</a>{t("-ზე იმავე ელფოსტიდან, რომელიც ანგარიშზეა მითითებული; მოთხოვნას განვიხილავთ და დავამუშავებთ 30 დღეში. თუ ანგარიშზე წვდომა აღარ გაქვთ, იმავე მისამართზე მოგვწერეთ.")}
            </p>
          </Section>

          <Section n={7} id="rights" title={t("თქვენი უფლებები")}>
            <p className={p}>{t("შეგიძლიათ მოითხოვოთ თქვენი მონაცემების ნახვა, შესწორება ან წაშლა, ასევე შეწყვიტოთ შეტყობინებების მიღება (ტელეფონის პარამეტრებში) იმავე მისამართზე.")}</p>
          </Section>

          <Section n={8} id="changes" title={t("პოლიტიკის ცვლილებები")}>
            <p className={p}>{t("პოლიტიკის ცვლილებისას ამ გვერდზე განვაახლებთ თარიღს. არსებითი ცვლილების შემთხვევაში აპში შეგატყობინებთ.")}</p>
          </Section>

          <Section n={9} id="contact" title={t("კონტაქტი")}>
            <p className={p}>{t("საქართველოს სპორტცეკვების ეროვნული ფედერაცია, თბილისი, ო. ლორთქიფანიძის ქ. #2დ, 0168 ·")}</p>
            <a href="mailto:contact@gndsf.ge" className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#8B1E0F] px-5 text-[14px] font-bold text-white hover:bg-[#741909]">
              contact@gndsf.ge
            </a>
          </Section>
        </div>
      </div>
    </div>
  );
}
