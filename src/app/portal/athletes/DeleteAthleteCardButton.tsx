"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteAthlete } from "./[id]/actions";
import { useT } from "@/lib/i18n/client";
import ConfirmDialog from "@/components/portal/ConfirmDialog";

export default function DeleteAthleteCardButton({ athleteId }: { athleteId: string }) {
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleDelete() {
    setIsDeleting(true);
    const res = await deleteAthlete(athleteId);
    if (res.success) {
      setIsOpen(false);
      router.refresh();
    } else {
      setError(t(res.error || "წაშლა ვერ მოხერხდა"));
      setIsDeleting(false);
    }
  }

  const handleOpen = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsOpen(true);
  };


  return (
    <>
      <button
        onClick={handleOpen}
        className="rounded-md p-2 text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-600"
        title={t("სპორტსმენის წაშლა")}
      >
        <Trash2 className="w-4 h-4" />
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
