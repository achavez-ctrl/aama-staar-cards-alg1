import assert from "node:assert/strict";
import test from "node:test";
import {
  DECKS,
  activeFilterCount,
  countFor,
  emptyFilters,
  filterDecks,
} from "../public/decks.js";
import {
  addCategoryToDeck,
  categoriesForDeck,
  emptyCategoryState,
  findCategoryByName,
  loadCategoryState,
  removeCategoryFromDeck,
  saveCategoryState,
} from "../public/categories.js";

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

test("custom categories trim, ignore case, and filter the deck", () => {
  const state = emptyCategoryState();
  const first = addCategoryToDeck(state, "alg1-linear-tables", "  Unit 4   Review ");
  assert.equal(first.category.name, "Unit 4 Review");
  const again = addCategoryToDeck(state, "alg1-linear-tables", "unit 4 review");
  assert.equal(again.already, true);
  assert.equal(state.categories.length, 1);
  assert.equal(findCategoryByName(state, "UNIT 4 REVIEW").id, first.category.id);

  const deck = {
    ...DECKS[0],
    customCategoryIds: categoriesForDeck(state, DECKS[0].id).map((item) => item.id),
    customCategoryNames: categoriesForDeck(state, DECKS[0].id).map((item) => item.name),
  };
  const filters = emptyFilters();
  filters.customCategories = [first.category.id];
  assert.equal(filterDecks([deck], filters).length, 1);
  filters.query = "unit 4";
  assert.equal(filterDecks([deck], filters).length, 1);

  removeCategoryFromDeck(state, "alg1-linear-tables", first.category.id);
  assert.equal(state.categories.length, 0);

  const memory = {
    data: {},
    getItem(key) { return this.data[key] || null; },
    setItem(key, value) { this.data[key] = value; },
  };
  const saved = emptyCategoryState();
  addCategoryToDeck(saved, "alg1-linear-tables", "Benchmark Prep");
  saveCategoryState(saved, memory);
  const loaded = loadCategoryState(memory);
  assert.equal(loaded.categories[0].name, "Benchmark Prep");
  assert.equal(categoriesForDeck(loaded, "alg1-linear-tables").length, 1);
});
