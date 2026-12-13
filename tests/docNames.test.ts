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
