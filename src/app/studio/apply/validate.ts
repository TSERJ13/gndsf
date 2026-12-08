export type ApplyError = "fields" | "phone" | "email" | "shortpass" | "mismatch" | "exists" | "pending" | "failed";

type Fields = { name: string; city: string; phone: string; contactName: string; email: string; password: string; passwordConfirm: string };

export function checkApplication(f: Fields): ApplyError | null {
  if (!f.name || !f.city || !f.phone || !f.contactName || !f.email) return "fields";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return "email";
  if (!/^\+?[\d\s()-]+$/.test(f.phone) || f.phone.replace(/\D/g, "").length < 9) return "phone";
  if (f.password.length < 8) return "shortpass";
  if (f.password !== f.passwordConfirm) return "mismatch";
  return null;
}
