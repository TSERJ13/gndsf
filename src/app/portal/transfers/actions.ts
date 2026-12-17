"use server";

import { db } from "@/lib/db";
import { requireUser, clubScope, can } from "@/lib/rbac";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { mailConfigured, sendMail } from "@/lib/mail";
import { renderEmailHtml, renderEmailText, type EmailContent } from "@/lib/emailTemplate";
import { siteUrl } from "@/lib/tokens";
import { clubName as clubDisplay } from "@/lib/clubName";

// ── How a transfer works ──
// 1. A club manager (receiving club) asks for an athlete by GID.
// 2. The athlete's current club gets an e-mail and sees the request under
//    "Incoming"; it (or the federation) approves or rejects.
// 3. On approval the old membership is closed and a new one opens today —
//    results and history stay with the old club.
// The requester gets an e-mail either way and can cancel while it's pending.

async function mailTo(to: string[], c: EmailContent, subject: string) {
  if (!to.length || !mailConfigured()) return;
  try {
    await sendMail({ to, subject, text: renderEmailText(c), html: renderEmailHtml(c) });
  } catch (e) {
    console.error("transfer mail failed:", e);
  }
}

async function managerEmails(clubId: string | null) {
  if (!clubId) return [];
  const users = await db.user.findMany({ where: { clubId, role: "CLUB_MANAGER", isActive: true }, select: { email: true } });
  return users.map((u) => u.email).filter(Boolean) as string[];
}

// Preview before sending: who is this GID?
export async function lookupAthlete(gid: string) {
  const user = await requireUser();
  const scope = clubScope(user);
  if (!(user.role !== "CLUB_MANAGER" && can(user, "TRANSFER_REVIEW")) && user.role !== "CLUB_MANAGER") return { ok: false as const, error: "unauthorized" };
  const a = await db.athlete.findUnique({
    where: { gid: gid.trim() },
    include: { clubMemberships: { where: { endDate: null }, include: { club: true } } },
  });
  if (!a) return { ok: false as const, error: "not_found" };
  const club = a.clubMemberships[0]?.club ?? null;
  const pending = await db.clubTransferRequest.count({ where: { athleteId: a.id, status: "PENDING" } });
  return {
    ok: true as const,
    athlete: {
      name: `${a.firstName} ${a.lastName}`,
      gid: a.gid,
      photoUrl: a.photoUrl,
      birthYear: a.birthDate.getUTCFullYear(),
      club: club ? { id: club.id, name: clubDisplay(club) } : null,
      mine: !!scope && club?.id === scope.clubId,
      pending: pending > 0,
    },
  };
}

export async function requestTransfer(formData: FormData) {
  const user = await requireUser();
  const scope = clubScope(user);
  const isRegistryAdmin = (user.role !== "CLUB_MANAGER" && can(user, "TRANSFER_REVIEW"));

  if (!isRegistryAdmin && user.role !== "CLUB_MANAGER") redirect("/portal");

  const gid = String(formData.get("gid") ?? "").trim();
  const adminToClubId = String(formData.get("toClubId") ?? "");
  const toClubId = isRegistryAdmin && adminToClubId ? adminToClubId : scope?.clubId;
  if (!toClubId) redirect("/portal/transfers?error=unauthorized");

  const athlete = await db.athlete.findUnique({
    where: { gid },
    include: { clubMemberships: { where: { endDate: null } } },
  });
  if (!athlete) redirect("/portal/transfers?error=not_found");

  const fromClubId = athlete.clubMemberships[0]?.clubId ?? null;
  if (fromClubId === toClubId) redirect("/portal/transfers?error=already_in_club");

  const existingPending = await db.clubTransferRequest.findFirst({ where: { athleteId: athlete.id, status: "PENDING" } });
  if (existingPending) redirect("/portal/transfers?error=pending_exists");

  const [toClub, fromClub] = await Promise.all([
    db.club.findUnique({ where: { id: toClubId } }),
    fromClubId ? db.club.findUnique({ where: { id: fromClubId } }) : null,
  ]);

  await db.clubTransferRequest.create({
    data: { athleteId: athlete.id, fromClubId, toClubId, requestedById: user.id },
  });

  const name = `${athlete.firstName} ${athlete.lastName}`;
  await mailTo(
    await managerEmails(fromClubId),
    {
      heading: "ტრანსფერის მოთხოვნა",
      paragraphs: [
        `სტუდია „${clubDisplay(toClub) ?? ""}“ ითხოვს თქვენი სპორტსმენის გადასვლას.`,
        "გთხოვთ, დაადასტუროთ ან უარყოთ მოთხოვნა კაბინეტში. დადასტურების შემდეგ სპორტსმენის შედეგები და ისტორია თქვენს კლუბთან რჩება.",
      ],
      facts: [
        ["სპორტსმენი", `${name} (${athlete.gid})`],
        ["ამჟამინდელი კლუბი", clubDisplay(fromClub) ?? "—"],
        ["ითხოვს", clubDisplay(toClub) ?? "—"],
      ],
      cta: { label: "მოთხოვნის ნახვა", url: `${siteUrl()}/portal/transfers` },
    },
    `ტრანსფერის მოთხოვნა — ${name}`,
  );

  revalidatePath("/portal/transfers");
  revalidatePath("/portal");
  redirect("/portal/transfers?ok=requested");
}

async function decide(formData: FormData, approve: boolean) {
  const user = await requireUser();
  const scope = clubScope(user);
  const isRegistryAdmin = (user.role !== "CLUB_MANAGER" && can(user, "TRANSFER_REVIEW"));
  const id = String(formData.get("id") ?? "");

  const request = await db.clubTransferRequest.findUnique({
    where: { id },
    include: { athlete: true, toClub: true, fromClub: true, requestedBy: { select: { email: true } } },
  });
  if (!request || request.status !== "PENDING") redirect("/portal/transfers");

  const canDecide = isRegistryAdmin || (scope && scope.clubId === request.fromClubId);
  if (!canDecide) redirect("/portal/transfers?error=unauthorized");

  if (approve) {
    await db.$transaction(async (tx) => {
      if (request.fromClubId) {
        await tx.clubMembership.updateMany({
          where: { athleteId: request.athleteId, clubId: request.fromClubId, endDate: null },
          data: { endDate: new Date() },
        });
      }
      await tx.clubMembership.create({ data: { athleteId: request.athleteId, clubId: request.toClubId, startDate: new Date() } });
      await tx.clubTransferRequest.update({ where: { id }, data: { status: "APPROVED" } });
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "TRANSFER_APPROVE",
          entity: "Athlete",
          entityId: request.athleteId,
          detail: `${request.athlete.gid}: ${clubDisplay(request.fromClub) ?? "—"} → ${clubDisplay(request.toClub)}`,
        },
      });
    });
  } else {
    await db.clubTransferRequest.update({ where: { id }, data: { status: "REJECTED" } });
  }

  const name = `${request.athlete.firstName} ${request.athlete.lastName}`;
  const to = [...new Set([request.requestedBy.email, ...(await managerEmails(request.toClubId))].filter(Boolean) as string[])];
  await mailTo(
    to,
    {
      heading: approve ? "ტრანსფერი დადასტურდა" : "ტრანსფერი უარყოფილია",
      paragraphs: [
        approve
          ? `${name} უკვე თქვენი სტუდიის წევრია და ჩანს ათლეტების სიაში.`
          : `კლუბმა „${clubDisplay(request.fromClub) ?? ""}“ ტრანსფერის მოთხოვნა უარყო. დეტალებისთვის დაუკავშირდით კლუბს ან ფედერაციას.`,
      ],
      facts: [
        ["სპორტსმენი", `${name} (${request.athlete.gid})`],
        ["კლუბიდან", clubDisplay(request.fromClub) ?? "—"],
        ["კლუბში", clubDisplay(request.toClub)],
      ],
      cta: { label: approve ? "ათლეტების სია" : "ტრანსფერები", url: `${siteUrl()}${approve ? "/portal/athletes" : "/portal/transfers"}` },
    },
    `${approve ? "ტრანსფერი დადასტურდა" : "ტრანსფერი უარყოფილია"} — ${name}`,
  );

  revalidatePath("/portal/transfers");
  revalidatePath("/portal/athletes");
  revalidatePath("/portal");
  redirect(`/portal/transfers?ok=${approve ? "approved" : "rejected"}`);
}

export async function approveTransfer(formData: FormData) {
  return decide(formData, true);
}

export async function rejectTransfer(formData: FormData) {
  return decide(formData, false);
}

// The requesting club (or the federation) withdraws a pending request.
export async function cancelTransfer(formData: FormData) {
  const user = await requireUser();
  const scope = clubScope(user);
  const isRegistryAdmin = (user.role !== "CLUB_MANAGER" && can(user, "TRANSFER_REVIEW"));
  const id = String(formData.get("id") ?? "");
  const request = await db.clubTransferRequest.findUnique({ where: { id } });
  if (!request || request.status !== "PENDING") redirect("/portal/transfers");
  if (!isRegistryAdmin && !(scope && scope.clubId === request.toClubId)) redirect("/portal/transfers?error=unauthorized");
  await db.clubTransferRequest.delete({ where: { id } });
  revalidatePath("/portal/transfers");
  revalidatePath("/portal");
  redirect("/portal/transfers?ok=cancelled");
}
