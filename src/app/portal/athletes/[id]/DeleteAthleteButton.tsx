"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteAthlete } from "./actions";
import { useT } from "@/lib/i18n/client";
import ConfirmDialog from "@/components/portal/ConfirmDialog";

export default function DeleteAthleteButton({ athleteId }: { athleteId: string }) {
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleDelete() {
    setIsDeleting(true);
    const res = await deleteAthlete(athleteId);
    if (res.success) {
      router.push("/portal/athletes");
    } else {
      setError(t(res.error || "წაშლა ვერ მოხერხდა"));
      setIsDeleting(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-50 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100 border border-red-200"
      >
        <Trash2 className="w-4 h-4" /> {t("სპორტსმენის წაშლა")}
      </button>

      <ConfirmDialog
        open={isOpen}
        title={t("ნამდვილად გსურთ სპორტსმენის წაშლა?")}
        message={t("სპორტსმენი გადავა არქივში: გაქრება სიებიდან, მაგრამ მონაცემები და შედეგები შეინახება. არქივიდან ნებისმიერ დროს აღდგება.")}
        busy={isDeleting}
        error={error}
        onClose={() => {
          setIsOpen(false);
          setError(null);
        }}
        onConfirm={() => handleDelete()}
      />
    </>
  );
}
