import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  ART,
  HOTSPOT,
  answerForCard,
  createSession,
  formatEquation,
} from "../public/deck.js";
import { REVEALS, revealsForSlide } from "../public/reveals.js";

test("each card has three answer reveals inside the slide", () => {
  assert.equal(REVEALS.length, 20);
  assert.deepEqual(revealsForSlide(1), []);
  for (let slide = 2; slide <= 21; slide += 1) {
    const boxes = revealsForSlide(slide);
    assert.equal(boxes.length, 3);
    for (const [x, y, w, h] of boxes) {
      assert.ok(x > 300 && y > 180 && x + w < 1100 && y + h < 760);
      assert.ok(w > 60 && h > 40);
    }
  }
});

test("hotspot matches the measured button on the 1100×825 artwork", () => {
  assert.equal(ART.width, 1100);
  assert.equal(ART.height, 825);
  assert.equal(HOTSPOT.x, 815);
  assert.equal(HOTSPOT.y, 15);
  assert.equal(HOTSPOT.width, 259);
  assert.equal(HOTSPOT.height, 66);
  assert.ok(HOTSPOT.x + HOTSPOT.width < ART.width);
  assert.ok(HOTSPOT.y + HOTSPOT.height < ART.height);
});

test("answer key letters and slopes match answer_key.txt", () => {
  const file = readFileSync(new URL("../data/answer_key.txt", import.meta.url), "utf8");
  const lines = file.trim().split("\n");
  assert.equal(lines.length, 20);
  for (const line of lines) {
    const match = line.match(/^(\d+): a-([ABC]) b-([ABC]) c-([ABC])\s+\(m=([^,]+), b=([^;]+);/);
    assert.ok(match, line);
    const answer = answerForCard(Number(match[1]));
    assert.equal(answer.a, match[2]);
    assert.equal(answer.b, match[3]);
    assert.equal(answer.c, match[4]);
    assert.equal(answer.slope.replaceAll("−", "-"), match[5]);
    assert.equal(answer.intercept.replaceAll("−", "-"), match[6]);
  }
});

test("equation formatting uses the slope and intercept from the key", () => {
  assert.equal(formatEquation([2, 5], [3, 1]), "y = (2/5)x + 3");
  assert.equal(formatEquation([-3, 5], [-2, 1]), "y = −(3/5)x − 2");
  assert.equal(formatEquation([2, 1], [5, 1]), "y = 2x + 5");
  assert.equal(formatEquation([-2, 1], [-4, 1]), "y = −2x − 4");
  assert.equal(formatEquation([4, 1], [-6, 1]), "y = 4x − 6");
  assert.equal(answerForCard(1).equation, "y = (2/5)x + 3");
  assert.equal(answerForCard(0), null);
  assert.equal(answerForCard(21), null);
});

test("no-repeat mode shows each card once, then reshuffles without repeating the last card", () => {
  const session = createSession(() => 0);
  session.start();
  const seen = [];
  const flags = [];
  for (let i = 0; i < 20; i += 1) {
    const draw = session.randomSlide();
    seen.push(draw.slide);
    flags.push(draw.reshuffled);
  }
  assert.deepEqual(flags, Array(20).fill(false));
  assert.equal(new Set(seen).size, 20);
  assert.ok(seen.every((slide) => slide >= 2 && slide <= 21));
  assert.equal(session.remaining(), 0);
  const extra = session.randomSlide();
  assert.equal(extra.reshuffled, true);
  assert.notEqual(extra.slide, seen[19]);
  assert.ok(extra.slide >= 2 && extra.slide <= 21);
  assert.equal(session.remaining(), 19);
});

test("a card already on screen is rotated to the end instead of dropped", () => {
  const session = createSession(() => 0);
  session.start();
  const first = session.debugDeck().deck[0];
  session.go(first);
  const seen = [];
  for (let i = 0; i < 20; i += 1) {
    const draw = session.randomSlide();
    assert.equal(draw.reshuffled, false);
    seen.push(draw.slide);
  }
  assert.equal(new Set(seen).size, 20);
  assert.notEqual(seen[0], first);
  assert.equal(seen[19], first);
  assert.equal(session.remaining(), 0);
});

test("pure random never returns the cover or the card on screen", () => {
  let t = 0;
  const session = createSession(() => {
    t += 0.17;
    return t % 1;
  });
  session.noRepeat = false;
  session.go(1);
  let previous = 1;
  for (let i = 0; i < 200; i += 1) {
    const draw = session.randomSlide();
    assert.notEqual(draw.slide, previous);
    assert.notEqual(draw.slide, 1);
    assert.ok(draw.slide >= 2 && draw.slide <= 21);
    previous = draw.slide;
  }
});

test("previous and next walk the 21 slides and wrap", () => {
  const session = createSession(() => 0);
  session.go(1);
  session.step(1);
  assert.equal(session.slide, 2);
  session.step(-1);
  assert.equal(session.slide, 1);
  session.step(-1);
  assert.equal(session.slide, 21);
  session.step(1);
  assert.equal(session.slide, 1);
});

test("hidden slides are skipped by next, previous, and Randomize Slides", () => {
  const session = createSession(() => 0, {
    slideCount: 6,
    hiddenSlides: [3, 5],
    randomSlidePool: [2, 3, 4, 5, 6],
  });
  session.go(1);
  session.step(1);
  assert.equal(session.slide, 2);
  session.step(1);
  assert.equal(session.slide, 4);
  session.step(1);
  assert.equal(session.slide, 6);
  session.step(1);
  assert.equal(session.slide, 1);
  session.step(-1);
  assert.equal(session.slide, 6);
  session.go(3);
  assert.equal(session.slide, 4);
  const seen = new Set();
  for (let i = 0; i < 12; i += 1) {
    const draw = session.randomSlide();
    assert.ok([2, 4, 6].includes(draw.slide));
    seen.add(draw.slide);
  }
  assert.deepEqual([...seen].sort((a, b) => a - b), [2, 4, 6]);
});

test("saved state restores the unused portion of a shuffle", () => {
  const session = createSession(() => 0.3);
  session.start();
  session.randomSlide();
  session.randomSlide();
  const saved = session.exportState();
  const restored = createSession(() => 0);
  assert.equal(restored.importState(saved), true);
  assert.equal(restored.slide, saved.slide);
  assert.equal(restored.remaining(), 18);
  assert.equal(restored.importState({ slide: 4, deck: [2], pos: 0 }), false);
});
