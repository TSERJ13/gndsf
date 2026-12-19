import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { htmlToText, pageTitle, parsePage, matchParticipants, titleScore, splitPaste } from "../src/lib/topturnierBulk";

const html = `<html><head><meta charset="utf-8"><title>WDSF Open Solo Latin Female Junior II</title></head><body>
<h1>WDSF Open Solo Latin Female Junior II</h1>
<button>Competition Listing</button>
<table><tr><td colspan=4>Final</td></tr>
<tr><th>Rank</th><th>No.</th><th>Participant</th><th>Country</th></tr>
<tr><td>1.</td><td>288</td><td>Elene Dandurishvili</td><td>Georgia</td></tr>
<tr><td>2.</td><td>292</td><td>Dea Dekanadze</td><td>Georgia</td></tr>
<tr><td colspan=4>2nd round</td></tr>
<tr><td>8.-9.</td><td>301</td><td>Nino&nbsp;Beridze</td><td>Georgia</td></tr>
</table><h2>Table of results</h2></body></html>`;

test("TopTurnier HTML page parses like a browser copy", () => {
  assert.equal(pageTitle(html), "WDSF Open Solo Latin Female Junior II");
  const p = parsePage(html).participants;
  assert.equal(p.length, 3);
  assert.deepEqual([p[0].placement, p[0].startNumber, p[0].name], [1, 288, "Elene Dandurishvili"]);
  assert.deepEqual(p[2].placementTie, [8, 9]);
  assert.match(htmlToText(html), /1\.\t288\tElene Dandurishvili\tGeorgia/);
});

test("pasted fixture still parses", () => {
  const txt = readFileSync("src/lib/topturnierParse.fixture.txt", "utf8");
  assert.ok(parsePage(txt).participants.length > 20);
  assert.equal(splitPaste(txt).length, 1);
});

test("participants match by start number and name", () => {
  const p = parsePage(html).participants;
  const regs = [
    { id: "a", startNumber: 288, guestName: null, athlete: { firstName: "ელენე", lastName: "დანდურიშვილი", firstNameEn: "Elene", lastNameEn: "Dandurishvili" }, partner: null },
    { id: "b", startNumber: 5, guestName: null, athlete: { firstName: "დეა", lastName: "დეკანაძე", firstNameEn: null, lastNameEn: null }, partner: null },
  ];
  const m = matchParticipants(p, regs);
  assert.deepEqual(m.rows.map((r) => [r.regId, r.place]), [["a", 1], ["b", 2]]);
  assert.equal(m.missing.length, 1);
});

test("title points to the right category", () => {
  const t = "WDSF Open Solo Latin Female Junior II";
  const latin = titleScore(t, { name: "S 5-Dance Junior 2", group: "Solo Ladies Latin" });
  const std = titleScore(t, { name: "S 5-Dance Junior 2", group: "Solo Ladies Standard" });
  const couples = titleScore(t, { name: "Youth Latin", group: "Couples" });
  assert.ok(latin > std && latin > couples);
});
