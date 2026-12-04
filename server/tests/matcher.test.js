import test from "node:test";
import assert from "node:assert/strict";
import { scoreMatch, MATCH_THRESHOLD } from "../src/utils/matcher.js";

const lost = {
  category: "wallet",
  title: "Black wallet",
  description: "plain black",
  location: { name: "Central Library" },
  dateEvent: "2026-11-25",
  color: "black",
  brand: "",
};

const found = {
  category: "wallet",
  title: "Black Wallet",
  description: "plain black leather",
  location: { name: "Central library" },
  dateEvent: "2026-11-26",
  color: "Black",
  brand: "",
};

test("a similar pair scores above the match threshold", () => {
  const { score, reasons } = scoreMatch(lost, found);
  assert.ok(score >= MATCH_THRESHOLD, `score was ${score}`);
  assert.ok(reasons.includes("Same place"));
  assert.ok(reasons.includes("Same colour"));
});

test("different categories never match", () => {
  const { score } = scoreMatch(lost, { ...found, category: "phone" });
  assert.equal(score, 0);
});

test("a different colour, place and a much later date stays below the threshold", () => {
  const far = {
    ...found,
    title: "Red leather wallet",
    description: "",
    color: "red",
    location: { name: "Hostel Block C" },
    dateEvent: "2026-12-15",
  };
  const { score } = scoreMatch(lost, far);
  assert.ok(score < MATCH_THRESHOLD, `score was ${score}`);
});

test("a found date long before the lost date scores lower than the same day", () => {
  const sameDay = scoreMatch(lost, { ...found, dateEvent: "2026-11-25" }).score;
  const earlier = scoreMatch(lost, { ...found, dateEvent: "2026-11-10" }).score;
  assert.ok(earlier < sameDay);
});

test("score always stays between 0 and 100", () => {
  const { score } = scoreMatch(lost, found);
  assert.ok(score >= 0 && score <= 100);
});