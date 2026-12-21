import assert from "node:assert/strict";
import test from "node:test";
import {
  DECKS,
  activeFilterCount,
  countFor,
  emptyFilters,
  filterDecks,
} from "../public/decks.js";

test("the library contains the real Algebra 1 deck and no placeholder decks", () => {
  assert.equal(DECKS.length, 1);
  assert.equal(DECKS[0].id, "alg1-linear-tables");
  assert.equal(DECKS[0].teks, "A.2(C)");
  assert.equal(DECKS[0].cardCount, 20);
  assert.equal(DECKS[0].cover, "slides/h-01.png");
});

test("matching filters keep the deck and a mismatched subject hides it", () => {
  const filters = emptyFilters();
  assert.equal(filterDecks(DECKS, filters).length, 1);

  filters.subjects = ["math"];
  filters.courses = ["algebra-1"];
  filters.teks = ["A.2(C)"];
  filters.resourceTypes = ["staar-cards"];
  assert.equal(filterDecks(DECKS, filters).length, 1);

  filters.subjects = ["science"];
  assert.equal(filterDecks(DECKS, filters).length, 0);
});

test("search and facet counts follow the manifest", () => {
  const filters = emptyFilters();
  filters.query = "linear functions";
  assert.equal(filterDecks(DECKS, filters).length, 1);
  filters.query = "photosynthesis";
  assert.equal(filterDecks(DECKS, filters).length, 0);

  const open = emptyFilters();
  assert.equal(countFor(DECKS, open, "subjects", "math", "subject"), 1);
  assert.equal(countFor(DECKS, open, "subjects", "science", "subject"), 0);
  assert.equal(countFor(DECKS, open, "teks", "A.2(C)", "teks"), 1);
  assert.equal(activeFilterCount(open), 0);
  open.grades = ["9"];
  assert.equal(activeFilterCount(open), 1);
});
