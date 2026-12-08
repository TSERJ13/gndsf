import ApplyForm from "./ApplyForm";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("სტუდიის რეგისტრაცია") };
}

// Short form: only what the federation needs to decide. English name and
// address the studio adds later in its panel settings.
export default async function StudioApplyPage() {
  const t = await getT();
  return (
    <div className="mx-auto grid max-w-lg gap-x-14 px-4 py-10 md:py-16 lg:max-w-5xl lg:grid-cols-[1fr_32rem]">
      <div className="lg:sticky lg:top-[210px] lg:self-start">
        <h1 className="text-[26px] font-bold leading-tight text-gray-900 md:text-[34px]">{t("სტუდიის რეგისტრაცია")}</h1>
        <p className="mt-2 text-[15px] text-gray-600">{t("განაცხადს ფედერაცია განიხილავს.")}</p>
        <div className="mt-8 hidden rounded-2xl bg-neutral-50 p-6 text-[14px] text-gray-700 lg:block">
          <p className="font-bold text-gray-900">{t("რა დაგჭირდებათ")}</p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>{t("ელფოსტა, რომელზეც კოდს მიიღებთ")}</li>
            <li>{t("ქართული მობილურის ნომერი SMS კოდისთვის")}</li>
            <li>{t("სტუდიის ლოგო, მაქს. 1 მბ (არასავალდებულო)")}</li>
          </ul>
        </div>
      </div>
      <div className="min-w-0">
        <ApplyForm />
      </div>
    </div>
  );
}
