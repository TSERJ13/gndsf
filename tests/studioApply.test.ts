import { test } from "node:test";
import assert from "node:assert/strict";
import { checkApplication } from "../src/app/studio/apply/validate";

const ok = { name: "სტუდია", city: "თბილისი", phone: "+995 555 12 34 56", contactName: "ნინო", email: "a@b.ge", password: "12345678", passwordConfirm: "12345678" };

test("studio application checks", () => {
  assert.equal(checkApplication(ok), null);
  assert.equal(checkApplication({ ...ok, phone: "" }), "fields");
  assert.equal(checkApplication({ ...ok, email: "a@b" }), "email");
  assert.equal(checkApplication({ ...ok, phone: "12345" }), "phone");
  assert.equal(checkApplication({ ...ok, phone: "+44 7911 123456" }), "phone");
  assert.equal(checkApplication({ ...ok, password: "123", passwordConfirm: "123" }), "shortpass");
  assert.equal(checkApplication({ ...ok, passwordConfirm: "87654321" }), "mismatch");
});

import { toLatin } from "../src/app/studio/apply/validate";
test("English name: Georgian letters become Latin", () => {
  assert.equal(toLatin("სს Dance"), "ss Dance");
  assert.equal(toLatin("არაბესკი"), "arabeski");
});
