import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_COLORS, eventKind, mergeColors } from "../src/lib/eventColors";

test("event colours", () => {
  assert.equal(eventKind({ title: "ეროვნული კონგრესი", isIntl: false }), "congress");
  assert.equal(eventKind({ title: "კავკასიის თასი", isIntl: true }), "intl");
  assert.equal(eventKind({ title: "რუსთავის თასი", isIntl: false }), "geo");
  assert.deepEqual(mergeColors([]), DEFAULT_COLORS);
  assert.deepEqual(mergeColors([{ key: "color.geo", value: "#112233" }, { key: "color.intl", value: "red" }]), { ...DEFAULT_COLORS, geo: "#112233" });
});
