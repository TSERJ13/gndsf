import { test } from "node:test";
import assert from "node:assert/strict";
import { compareNames } from "../src/lib/docai";

const a = { firstName: "ელენე", lastName: "აფშილავა", firstNameEn: "Elene", lastNameEn: "Apshilava", birthDate: new Date() };

test("a different form of the name is not a match (Elene ≠ Eleniko)", () => {
  assert.equal(compareNames({ docFirstName: "ელენიკო", docLastName: "აფშილავა", docFirstNameLatin: "ELENIKO", docLastNameLatin: "APSHILAVA" }, a), false);
});

test("exact name matches; one letter different is a mismatch", () => {
  assert.equal(compareNames({ docFirstName: "ელენე", docLastName: "აფშილავა", docFirstNameLatin: "ELENE", docLastNameLatin: "APSHILAVA" }, a), true);
  assert.equal(compareNames({ docFirstName: "ელენე", docLastName: "აფშილავა" }, a), true);
  assert.equal(compareNames({ docFirstName: "ელენე", docLastName: "აფშილოვა" }, a), false);
  assert.equal(compareNames({ docFirstNameLatin: "ELENE", docLastNameLatin: "APHSHILAVA" }, a), false);
  assert.equal(compareNames({ docFirstNameLatin: "ELENE", docLastNameLatin: "APSHILAVA" }, a), true);
});

test("names not read → null (fall back to the model)", () => {
  assert.equal(compareNames({}, a), null);
});

import { decideVerification } from "../src/lib/docai";

const person = { ...a, birthDate: new Date("2012-08-11T00:00:00Z"), personalNumber: "61650015341" };
const facts = { birthDate: "2012-08-11", docFirstName: "ელენე", docLastName: "აფშილავა" };

test("personal number must equal the registry", () => {
  const ok = decideVerification({ ok: true, facts: { ...facts, personalNumber: "61650015341", docNumber: "26IB39851" } }, person);
  assert.equal(ok.status, "MATCH");
  assert.match(ok.note, /✓ პირადი ნომერი ემთხვევა: 61650015341/);
  const bad = decideVerification({ ok: true, facts: { ...facts, personalNumber: "61650015342" } }, person);
  assert.equal(bad.status, "MISMATCH");
  assert.match(bad.note, /არ ემთხვევა — დოკუმენტში: 61650015342 · ბაზაში: 61650015341/);
});

test("foreigner registered with a passport number: document number counts", () => {
  const r = decideVerification({ ok: true, facts: { ...facts, docNumber: "AB1234567" } }, { ...person, personalNumber: "AB1234567" });
  assert.equal(r.status, "MATCH");
});
