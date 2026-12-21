// Custom categories live in the browser. The static app has no server store.

export const CATEGORY_STORAGE_KEY = "staar-card-categories-v1";

export function normalizeCategoryName(name) {
  return String(name || "").trim().replace(/\s+/g, " ");
}

export function categoryKey(name) {
  return normalizeCategoryName(name).toLowerCase();
}

export function emptyCategoryState() {
  return { categories: [], assignments: {}, requests: [] };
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
  const statuses = new Set(["pending", "approved", "rejected"]);
  for (const item of Array.isArray(raw.requests) ? raw.requests : []) {
    const categoryName = normalizeCategoryName(item && item.categoryName);
    if (!item || !categoryName || !item.deckId || !statuses.has(item.status)) continue;
    state.requests.push({
      id: typeof item.id === "string" && item.id ? item.id : `req-${state.requests.length + 1}`,
      deckId: String(item.deckId),
      categoryName,
      requester: normalizeCategoryName(item.requester) || "Teacher",
      note: String(item.note || "").trim().slice(0, 200),
      status: item.status,
      createdAt: typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString(),
      decidedAt: typeof item.decidedAt === "string" ? item.decidedAt : "",
      decidedBy: typeof item.decidedBy === "string" ? item.decidedBy : "",
    });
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

export function pendingRequests(state) {
  return state.requests.filter((item) => item.status === "pending");
}

export function pendingRequestsForDeck(state, deckId) {
  return pendingRequests(state).filter((item) => item.deckId === deckId);
}

function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function submitCategoryRequest(state, { deckId, rawName, requester, note }) {
  const categoryName = normalizeCategoryName(rawName);
  if (!categoryName) return { ok: false, reason: "empty" };
  const live = findCategoryByName(state, categoryName);
  if (live && deckHasCategory(state, deckId, live.id)) {
    return { ok: false, reason: "live", categoryName: live.name };
  }
  const duplicate = pendingRequestsForDeck(state, deckId).find(
    (item) => categoryKey(item.categoryName) === categoryKey(categoryName),
  );
  if (duplicate) return { ok: false, reason: "pending", categoryName: duplicate.categoryName };
  const request = {
    id: newId("req"),
    deckId,
    categoryName: live ? live.name : categoryName,
    requester: normalizeCategoryName(requester) || "Teacher",
    note: String(note || "").trim().slice(0, 200),
    status: "pending",
    createdAt: new Date().toISOString(),
    decidedAt: "",
    decidedBy: "",
  };
  state.requests.push(request);
  return { ok: true, request };
}

export function approveRequest(state, requestId, decidedBy = "Approver") {
  const request = state.requests.find((item) => item.id === requestId && item.status === "pending");
  if (!request) return { ok: false };
  const result = addCategoryToDeck(state, request.deckId, request.categoryName);
  request.status = "approved";
  request.decidedAt = new Date().toISOString();
  request.decidedBy = decidedBy;
  return { ok: true, request, category: result.category };
}

export function rejectRequest(state, requestId, decidedBy = "Approver") {
  const request = state.requests.find((item) => item.id === requestId && item.status === "pending");
  if (!request) return { ok: false };
  request.status = "rejected";
  request.decidedAt = new Date().toISOString();
  request.decidedBy = decidedBy;
  return { ok: true, request };
}
