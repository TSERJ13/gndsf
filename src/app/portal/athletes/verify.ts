"use server";

import { requireUser, can } from "@/lib/rbac";
import { confirmCode, issueCode, type Channel, type CodeError } from "@/lib/contactCodes";

// Codes for the contact person on the "new athlete" form. Only people who may register
// athletes can send them (each SMS costs money).
async function allowed() {
  const user = await requireUser();
  return can(user, "ATHLETE_MANAGE_ALL") || can(user, "ATHLETE_MANAGE_OWN_CLUB");
}

export async function sendAthleteCode(channel: Channel, raw: string): Promise<{ id: string } | { error: CodeError }> {
  if (!(await allowed())) return { error: "failed" };
  return issueCode(channel, raw);
}

export async function checkAthleteCode(id: string, code: string): Promise<{ ok: true } | { error: CodeError }> {
  if (!(await allowed())) return { error: "failed" };
  return confirmCode(id, code);
}
