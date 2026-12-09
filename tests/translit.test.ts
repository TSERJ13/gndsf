import { test } from "node:test";
import assert from "node:assert/strict";
import { englishName } from "../src/lib/translit";

test("Georgian name to English field", () => {
  assert.equal(englishName("ნინო ბერიძე"), "Nino Beridze");
  assert.equal(englishName("გიორგი"), "Giorgi");
  assert.equal(englishName("შოთა ჯაფარიძე"), "Shota Japaridze");
  assert.equal(englishName(""), "");
});

import { cityEn } from "../src/lib/translit";
test("city names in English", () => {
  assert.equal(cityEn("ბათუმი"), "Batumi");
  assert.equal(cityEn("თბილისი"), "Tbilisi");
  assert.equal(cityEn("ახალი ქალაქი"), "Akhali Kalaki"); // unknown: transliterated
});
