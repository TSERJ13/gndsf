import { test } from "node:test";
import assert from "node:assert/strict";
import { tenDance } from "../src/lib/tenDance";

const e = (partnershipId: string, totalPoints: number, ageCategory = "ADULT") => ({ partnershipId, totalPoints, ageCategory, format: "COUPLE" });

test("10 dance sums Standard and Latin and ranks inside the age category", () => {
  const rows = tenDance([e("a", 100), e("b", 150), e("a", 80), e("c", 150), e("d", 10, "YOUTH"), { ...e("x", 999), format: "SOLO" }]);
  assert.deepEqual(
    rows.filter((r) => r.entry.ageCategory === "ADULT").map((r) => [r.entry.partnershipId, r.total, r.position]),
    [["a", 180, 1], ["b", 150, 2], ["c", 150, 2]],
  );
  assert.equal(rows.find((r) => r.entry.partnershipId === "d")?.position, 1);
  assert.equal(rows.some((r) => r.entry.partnershipId === "x"), false);
});
