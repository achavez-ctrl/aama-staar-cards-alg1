// Custom categories live in the browser. The static app has no server store.

export const CATEGORY_STORAGE_KEY = "staar-card-categories-v1";

export function normalizeCategoryName(name) {
  return String(name || "").trim().replace(/\s+/g, " ");
}

export function categoryKey(name) {
  return normalizeCategoryName(name).toLowerCase();
}

export function emptyCategoryState() {
  return { categories: [], assignments: {} };
}

function cleanState(raw) {
  const state = emptyCategoryState();
  if (!raw || typeof raw !== "object") return state;
  const seen = new Set();
  for (const item of Array.isArray(raw.categories) ? raw.categories : []) {
    const name = normalizeCategoryName(item && item.name);
    const key = categoryKey(name);
    if (!name || seen.has(key)) continue;
    seen.add(key);
    state.categories.push({
      id: typeof item.id === "string" && item.id ? item.id : `cat-${key}`,
      name,
    });
  }
  const ids = new Set(state.categories.map((item) => item.id));
  const assignments = raw.assignments && typeof raw.assignments === "object" ? raw.assignments : {};
  for (const [deckId, list] of Object.entries(assignments)) {
    if (!Array.isArray(list)) continue;
    state.assignments[deckId] = [...new Set(list.filter((id) => ids.has(id)))];
  }
  return state;
}

export function loadCategoryState(storage) {
  try {
    const raw = storage.getItem(CATEGORY_STORAGE_KEY);
    if (!raw) return emptyCategoryState();
    return cleanState(JSON.parse(raw));
  } catch {
    return emptyCategoryState();
  }
}

export function saveCategoryState(state, storage) {
  storage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(cleanState(state)));
}

export function findCategoryByName(state, name) {
  const key = categoryKey(name);
  if (!key) return null;
  return state.categories.find((item) => categoryKey(item.name) === key) || null;
}

export function categoriesForDeck(state, deckId) {
  const ids = state.assignments[deckId] || [];
  return state.categories.filter((item) => ids.includes(item.id));
}

export function deckHasCategory(state, deckId, categoryId) {
  return (state.assignments[deckId] || []).includes(categoryId);
}

function assign(state, deckId, categoryId) {
  const current = state.assignments[deckId] ? state.assignments[deckId].slice() : [];
  if (!current.includes(categoryId)) current.push(categoryId);
  state.assignments[deckId] = current;
}

function dropUnused(state) {
  const used = new Set(Object.values(state.assignments).flat());
  state.categories = state.categories.filter((item) => used.has(item.id));
  for (const deckId of Object.keys(state.assignments)) {
    state.assignments[deckId] = state.assignments[deckId].filter((id) =>
      state.categories.some((item) => item.id === id),
    );
  }
}

export function addCategoryToDeck(state, deckId, rawName) {
  const name = normalizeCategoryName(rawName);
  if (!name) return { ok: false, reason: "empty" };
  let category = findCategoryByName(state, name);
  let created = false;
  if (!category) {
    category = { id: `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, name };
    state.categories.push(category);
    created = true;
  }
  const already = deckHasCategory(state, deckId, category.id);
  assign(state, deckId, category.id);
  return { ok: true, category, created, already };
}

export function setDeckCategory(state, deckId, categoryId, on) {
  if (!state.categories.some((item) => item.id === categoryId)) return;
  if (on) {
    assign(state, deckId, categoryId);
    return;
  }
  state.assignments[deckId] = (state.assignments[deckId] || []).filter((id) => id !== categoryId);
  dropUnused(state);
}

export function removeCategoryFromDeck(state, deckId, categoryId) {
  setDeckCategory(state, deckId, categoryId, false);
}
