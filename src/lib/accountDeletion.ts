import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { deleteStoredFile } from "@/lib/storage";

export const DELETED_NAME = "წაშლილი მომხმარებელი";

export type DeleteResult = { ok: true } | { ok: false; reason: "last-admin" };

// Self-service account deletion (App Store guideline 5.1.1(v)).
//
// What goes: the login (e-mail, password hash, name), push tokens, one-time
// links, the staff mailbox credentials, to-do items, and — for athletes —
// contact details, personal number, parent details, profile photo and
// uploaded ID documents (rows and files).
//
// What stays (documented in /privacy): the athlete's name and sporting
// results/rankings, because they are the federation's official competition
// record, and audit-log rows (user link only, e-mail replaced below).
// Rows that reference the user (audit log, news, transfers…) keep working
// because the User row is anonymised, not removed.
export async function deleteUserAccount(userId: string): Promise<DeleteResult> {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });

  if (user.role === "SUPER_ADMIN") {
    const others = await db.user.count({ where: { role: "SUPER_ADMIN", isActive: true, id: { not: userId } } });
    if (others === 0) return { ok: false, reason: "last-admin" };
  }

  const files: Array<string | null> = [];
  const placeholderEmail = `deleted-${user.id}@deleted.invalid`;
  const dead = await bcrypt.hash(randomBytes(32).toString("hex"), 10);

  await db.$transaction(async (tx) => {
    if (user.athleteId) {
      const athlete = await tx.athlete.findUnique({ where: { id: user.athleteId } });
      const docs = await tx.athleteDocument.findMany({ where: { athleteId: user.athleteId } });
      files.push(athlete?.photoUrl ?? null, ...docs.map((d) => d.url));
      await tx.athleteDocument.deleteMany({ where: { athleteId: user.athleteId } });
      await tx.athlete.update({
        where: { id: user.athleteId },
        data: {
          email: null,
          phone: null,
          parentName: null,
          parentEmail: null,
          parentPhone: null,
          personalNumber: null,
          photoUrl: null,
        },
      });
    }

    if (user.clubId && user.role === "CLUB_MANAGER") {
      // the studio sign-up row holds the manager's e-mail and password hash
      await tx.clubRegistration.updateMany({
        where: { createdClubId: user.clubId, email: user.email },
        data: { contactName: DELETED_NAME, email: placeholderEmail, passwordHash: dead, phone: null },
      });
    }

    // older audit rows (e.g. password change) carry the e-mail in `detail`
    await tx.auditLog.updateMany({ where: { userId, detail: { contains: user.email } }, data: { detail: null } });

    await tx.deviceToken.deleteMany({ where: { userId } });
    await tx.authToken.deleteMany({ where: { userId } });
    await tx.mailAccount.deleteMany({ where: { userId } });
    await tx.adminTask.deleteMany({ where: { userId } });

    await tx.user.update({
      where: { id: userId },
      data: {
        email: placeholderEmail,
        name: DELETED_NAME,
        passwordHash: dead,
        isActive: false,
        athleteId: null,
      },
    });
    await tx.auditLog.create({
      data: { userId, action: "ACCOUNT_SELF_DELETE", entity: "User", entityId: userId, detail: user.role },
    });
  });

  // files last, best effort — the database no longer points at them
  await Promise.all(files.map((f) => deleteStoredFile(f)));
  return { ok: true };
}
