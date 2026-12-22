import {
  TAXONOMY,
  activeFilterCount,
  countFor,
  deckMatches,
  emptyFilters,
  filterDecks,
} from "./decks.js";

const ASSET_ROOT = "/__cursor/assets";
let DECKS = [];
let COMPANIONS = [];
import {
  addCategoryToDeck,
  approveRequest,
  categoriesForDeck,
  deckHasCategory,
  loadCategoryState,
  pendingRequests,
  pendingRequestsForDeck,
  rejectRequest,
  removeCategoryFromDeck,
  saveCategoryState,
  setDeckCategory,
  submitCategoryRequest,
} from "./categories.js";
import { isApprover, loadPreviewRole, savePreviewRole } from "./roles.js";
import { enterPresenter, leavePresenter } from "./app.js";

const library = document.querySelector("#library");
const presenter = document.querySelector("#presenter");
const sidebar = document.querySelector("#sidebar");
const filterGroups = document.querySelector("#filter-groups");
const searchInput = document.querySelector("#library-search");
const headerSearch = document.querySelector("#header-search");
const sortSelect = document.querySelector("#sort");
const resultCount = document.querySelector("#result-count");
const pills = document.querySelector("#filter-pills");
const grid = document.querySelector("#deck-grid");
const empty = document.querySelector("#empty-state");
const filtersToggle = document.querySelector("#filters-toggle");
const categoryDialog = document.querySelector("#category-dialog");
const categoryDeckName = document.querySelector("#category-deck-name");
const categoryForm = document.querySelector("#category-form");
const categoryInput = document.querySelector("#category-input");
const categoryList = document.querySelector("#category-list");
const categoryNote = document.querySelector("#category-note");
const categoryTitle = document.querySelector("#category-title");
const categoryExisting = document.querySelector("#category-existing");
const categorySubmit = document.querySelector("#category-submit");
const requestFields = document.querySelector("#request-fields");
const requesterInput = document.querySelector("#requester-input");
const requestNote = document.querySelector("#request-note");
const requestsDialog = document.querySelector("#requests-dialog");
const requestsList = document.querySelector("#requests-list");
const requestsOpen = document.querySelector("#requests-open");
const roleTeacher = document.querySelector("#role-teacher");
const roleApprover = document.querySelector("#role-approver");

let filters = emptyFilters();
let sort = "title";
let categoryState = loadCategoryState(localStorage);
let managingDeckId = null;
let previewRole = loadPreviewRole(sessionStorage);

function approverMode() {
  return isApprover({ previewRole });
}

function renderRoleChrome() {
  const approver = approverMode();
  roleTeacher.setAttribute("aria-pressed", String(!approver));
  roleApprover.setAttribute("aria-pressed", String(approver));
  const pending = pendingRequests(categoryState).length;
  requestsOpen.hidden = !approver;
  requestsOpen.textContent = `Category Requests (${pending})`;
}

const FACETS = [
  { key: "subjects", field: "subject", title: "Subject / Course", options: () => TAXONOMY.subjects.map((item) => ({ id: item.id, label: item.label })) },
  { key: "courses", field: "course", title: "Course", options: () => TAXONOMY.subjects.flatMap((subject) => subject.courses.map((course) => ({ id: course.id, label: course.label }))) },
  { key: "gradeBands", field: "gradeBand", title: "Grade Level", options: () => TAXONOMY.gradeBands.map((item) => ({ id: item.id, label: item.label })) },
  { key: "grades", field: "grade", title: "Grade", options: () => TAXONOMY.gradeBands.flatMap((band) => band.grades.map((grade) => ({ id: grade.id, label: grade.label }))) },
  { key: "teks", field: "teks", title: "TEKS Standard", options: () => TAXONOMY.teks },
  { key: "readiness", field: "readiness", title: "Readiness", options: () => TAXONOMY.readiness },
  { key: "categories", field: "category", title: "Category", options: () => TAXONOMY.categories },
  { key: "resourceTypes", field: "resourceType", title: "Resource Type", options: () => TAXONOMY.resourceTypes },
];

function catalogDecks() {
  return DECKS.map((deck) => {
    const custom = categoriesForDeck(categoryState, deck.id);
    return {
      ...deck,
      customCategoryIds: custom.map((item) => item.id),
      customCategoryNames: custom.map((item) => item.name),
    };
  });
}

function labelFor(facet, id) {
  const option = facet.options().find((item) => item.id === id);
  return option ? option.label : id;
}

function customLabel(id) {
  const category = categoryState.categories.find((item) => item.id === id);
  return category ? category.name : id;
}

function setQuery(value) {
  filters.query = value;
  searchInput.value = value;
  headerSearch.value = value;
  renderLibrary();
}

function toggleValue(key, id) {
  const list = filters[key];
  filters[key] = list.includes(id) ? list.filter((item) => item !== id) : list.concat(id);
  renderLibrary();
}

function clearFilters() {
  filters = emptyFilters();
  searchInput.value = "";
  headerSearch.value = "";
  renderLibrary();
}

function persistCategories() {
  saveCategoryState(categoryState, localStorage);
}

function renderFilterOption(section, checked, labelText, count, onChange) {
  const label = document.createElement("label");
  label.className = "filter-option";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  input.addEventListener("change", onChange);
  const text = document.createElement("span");
  text.textContent = labelText;
  const badge = document.createElement("span");
  badge.className = "filter-count";
  badge.textContent = String(count);
  label.append(input, text, badge);
  section.append(label);
}

function renderFilters() {
  const decks = catalogDecks();
  filterGroups.replaceChildren();
  for (const facet of FACETS) {
    const section = document.createElement("section");
    section.className = "filter-group";
    const heading = document.createElement("h2");
    heading.textContent = facet.title;
    section.append(heading);
    for (const option of facet.options()) {
      const count = countFor(decks, filters, facet.key, option.id, facet.field);
      renderFilterOption(
        section,
        filters[facet.key].includes(option.id),
        option.label,
        count,
        () => toggleValue(facet.key, option.id),
      );
    }
    filterGroups.append(section);
  }

  const custom = document.createElement("section");
  custom.className = "filter-group";
  const heading = document.createElement("h2");
  heading.textContent = "Custom Categories";
  custom.append(heading);
  if (categoryState.categories.length === 0) {
    const note = document.createElement("p");
    note.className = "filter-empty";
    note.textContent = "Categories you add to a deck appear here.";
    custom.append(note);
  } else {
    const probe = { ...filters, customCategories: [] };
    for (const category of categoryState.categories) {
      const count = decks.filter((deck) => deckMatches(deck, probe) && deck.customCategoryIds.includes(category.id)).length;
      renderFilterOption(
        custom,
        filters.customCategories.includes(category.id),
        category.name,
        count,
        () => toggleValue("customCategories", category.id),
      );
    }
  }
  filterGroups.append(custom);

  const progress = document.createElement("section");
  progress.className = "filter-group";
  const progressHeading = document.createElement("h2");
  progressHeading.textContent = "Status";
  progress.append(progressHeading);
  const progressCount = decks.filter((deck) => deck.isInProgress).length;
  renderFilterOption(
    progress,
    filters.categories.includes("In-progress"),
    "In-progress",
    progressCount,
    () => toggleValue("categories", "In-progress"),
  );
  filterGroups.append(progress);
}

function renderPills() {
  pills.replaceChildren();
  const addPill = (text, onRemove) => {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "pill";
    pill.textContent = text;
    pill.addEventListener("click", onRemove);
    pills.append(pill);
  };
  if (filters.query.trim()) {
    addPill(`Search: ${filters.query.trim()}`, () => setQuery(""));
  }
  for (const facet of FACETS) {
    for (const id of filters[facet.key]) {
      addPill(labelFor(facet, id), () => toggleValue(facet.key, id));
    }
  }
  for (const id of filters.customCategories) {
    addPill(customLabel(id), () => toggleValue("customCategories", id));
  }
  pills.hidden = pills.childElementCount === 0;
}

function subjectLabel(deck) {
  const subject = TAXONOMY.subjects.find((item) => item.id === deck.subject);
  const course = subject && subject.courses.find((item) => item.id === deck.course);
  return course ? `${subject.label} · ${course.label}` : subject ? subject.label : deck.subject;
}

function gradeLabel(deck) {
  const band = TAXONOMY.gradeBands.find((item) => item.id === deck.gradeBand);
  const grade = band && band.grades.find((item) => item.id === deck.grade);
  return grade ? grade.label : band ? band.label : deck.grade;
}

function renderGrid(decks) {
  grid.replaceChildren();
  for (const deck of decks) {
    const tile = document.createElement("article");
    tile.className = "deck-tile";

    const open = document.createElement("button");
    open.type = "button";
    open.className = "deck-open";
    open.addEventListener("click", () => launch(deck.id));

    const thumb = document.createElement("span");
    thumb.className = "deck-thumb";
    const image = document.createElement("img");
    image.src = deck.coverReady ? `${ASSET_ROOT}/${deck.cover}` : "";
    image.hidden = !deck.coverReady;
    image.alt = "";
    image.width = 1100;
    image.height = 825;
    const launchLabel = document.createElement("span");
    launchLabel.className = "deck-launch";
    launchLabel.textContent = "Launch Slide Show";
    thumb.append(image, launchLabel);

    const body = document.createElement("span");
    body.className = "deck-body";
    const teks = document.createElement("span");
    teks.className = "deck-teks";
    teks.textContent = deck.teks ? `TEKS ${deck.teks}` : "STAAR Cards";
    teks.hidden = !deck.teks;
    const title = document.createElement("span");
    title.className = "deck-title";
    title.textContent = deck.title;
    const meta = document.createElement("span");
    meta.className = "deck-meta";
    meta.textContent = deck.teks ? `${deck.cardCount} Cards · TEKS ${deck.teks}` : `${deck.cardCount} Cards`;
    const tags = document.createElement("span");
    tags.className = "deck-tags";
    for (const tag of [subjectLabel(deck), gradeLabel(deck), "STAAR Cards"]) {
      const chip = document.createElement("span");
      chip.textContent = tag;
      tags.append(chip);
    }
    body.append(teks, title, meta, tags);
    if (!deck.assetsReady) {
      const pending = document.createElement("span");
      pending.className = "deck-meta";
      pending.textContent = "This deck file is not available.";
      body.append(pending);
    }
    open.append(thumb, body);

    const custom = document.createElement("div");
    custom.className = "deck-custom";
    for (const name of deck.customCategoryNames) {
      const pill = document.createElement("span");
      pill.className = "deck-category-pill";
      pill.textContent = name;
      custom.append(pill);
    }
    const manage = document.createElement("button");
    manage.type = "button";
    manage.className = "deck-category-btn";
    manage.textContent = approverMode() ? "+ Category" : "Request Category";
    manage.addEventListener("click", (event) => {
      event.stopPropagation();
      openCategoryDialog(deck.id);
    });
    custom.append(manage);

    const companions = COMPANIONS.filter((item) => item.parentDeckIds.includes(deck.id));
    const links = document.createElement("div");
    links.className = "deck-companions";
    for (const companion of companions) {
      const link = document.createElement("a");
      link.href = `${ASSET_ROOT}/${companion.pdfUrl}`;
      link.download = companion.pdfUrl.split("/").pop();
      link.textContent = `PDF: ${companion.title}`;
      links.append(link);
    }
    tile.append(open, custom);
    if (companions.length) tile.append(links);
    grid.append(tile);
  }
}

function renderLibrary() {
  const decks = filterDecks(catalogDecks(), filters, sort);
  const noun = decks.length === 1 ? "STAAR Card Deck" : "STAAR Card Decks";
  resultCount.textContent = `Showing ${decks.length} ${noun}`;
  renderRoleChrome();
  renderFilters();
  renderPills();
  renderGrid(decks);
  renderStandaloneCompanions();
  empty.hidden = decks.length !== 0;
  grid.hidden = decks.length === 0;
  filtersToggle.textContent = activeFilterCount(filters)
    ? `Filters (${activeFilterCount(filters)})`
    : "Filters";
  if (managingDeckId) renderCategoryDialog();
}

function deckTitle(deckId) {
  const deck = DECKS.find((item) => item.id === deckId);
  return deck ? deck.title : deckId;
}

function formatWhen(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function renderPendingRows(target, requests, withActions) {
  for (const request of requests) {
    const card = document.createElement("div");
    card.className = "request-card";
    const status = document.createElement("span");
    status.className = "request-status";
    status.textContent = "Pending";
    const title = document.createElement("p");
    title.textContent = `${request.categoryName} · ${deckTitle(request.deckId)}`;
    const meta = document.createElement("p");
    meta.textContent = `${request.requester} · ${formatWhen(request.createdAt)}`;
    card.append(status, title, meta);
    if (request.note) {
      const note = document.createElement("p");
      note.textContent = request.note;
      card.append(note);
    }
    if (withActions) {
      const actions = document.createElement("div");
      actions.className = "request-actions";
      const approve = document.createElement("button");
      approve.type = "button";
      approve.className = "library-btn library-btn-primary";
      approve.textContent = "Approve";
      approve.addEventListener("click", () => {
        approveRequest(categoryState, request.id, "Approver");
        persistCategories();
        renderLibrary();
        renderRequestsDialog();
      });
      const reject = document.createElement("button");
      reject.type = "button";
      reject.className = "library-btn";
      reject.textContent = "Reject";
      reject.addEventListener("click", () => {
        rejectRequest(categoryState, request.id, "Approver");
        persistCategories();
        renderLibrary();
        renderRequestsDialog();
      });
      actions.append(approve, reject);
      card.append(actions);
    }
    target.append(card);
  }
}

function renderRequestsDialog() {
  requestsList.replaceChildren();
  const pending = pendingRequests(categoryState);
  if (pending.length === 0) {
    const note = document.createElement("p");
    note.className = "filter-empty";
    note.textContent = "No pending category requests.";
    requestsList.append(note);
    return;
  }
  renderPendingRows(requestsList, pending, true);
}

function renderCategoryDialog() {
  const deck = DECKS.find((item) => item.id === managingDeckId);
  if (!deck) return;
  const approver = approverMode();
  categoryTitle.textContent = approver ? "Manage categories" : "Request a category";
  categorySubmit.textContent = approver ? "Add" : "Submit request";
  requestFields.hidden = approver;
  categoryDeckName.textContent = deck.title;
  categoryExisting.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Choose an approved category";
  categoryExisting.append(placeholder);
  for (const category of categoryState.categories) {
    if (!approver && deckHasCategory(categoryState, deck.id, category.id)) continue;
    const option = document.createElement("option");
    option.value = category.name;
    option.textContent = category.name;
    categoryExisting.append(option);
  }
  categoryList.replaceChildren();
  const pending = pendingRequestsForDeck(categoryState, deck.id);
  if (pending.length) {
    const heading = document.createElement("p");
    heading.className = "search-label";
    heading.textContent = "Pending requests";
    categoryList.append(heading);
    renderPendingRows(categoryList, pending, false);
  }
  if (!approver) {
    if (!pending.length) {
      const note = document.createElement("p");
      note.className = "filter-empty";
      note.textContent = "No pending requests for this deck.";
      categoryList.append(note);
    }
    return;
  }
  if (categoryState.categories.length === 0) {
    const note = document.createElement("p");
    note.className = "filter-empty";
    note.textContent = "No custom categories yet. Add one above.";
    categoryList.append(note);
    return;
  }
  for (const category of categoryState.categories) {
    const row = document.createElement("div");
    row.className = "category-row";
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = deckHasCategory(categoryState, deck.id, category.id);
    input.addEventListener("change", () => {
      setDeckCategory(categoryState, deck.id, category.id, input.checked);
      persistCategories();
      if (filters.customCategories.includes(category.id) && !categoryState.categories.some((item) => item.id === category.id)) {
        filters.customCategories = filters.customCategories.filter((id) => id !== category.id);
      }
      renderLibrary();
    });
    const text = document.createElement("span");
    text.textContent = category.name;
    label.append(input, text);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "library-btn";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => {
      removeCategoryFromDeck(categoryState, deck.id, category.id);
      persistCategories();
      filters.customCategories = filters.customCategories.filter((id) =>
        categoryState.categories.some((item) => item.id === id),
      );
      categoryNote.textContent = `Removed ${category.name} from this deck.`;
      renderLibrary();
    });
    row.append(label, remove);
    categoryList.append(row);
  }
}

function openCategoryDialog(deckId) {
  managingDeckId = deckId;
  categoryInput.value = "";
  categoryNote.textContent = "";
  renderCategoryDialog();
  categoryDialog.hidden = false;
  categoryInput.focus();
}

function closeCategoryDialog() {
  managingDeckId = null;
  categoryDialog.hidden = true;
}

function showLibrary() {
  leavePresenter();
  presenter.hidden = true;
  library.hidden = false;
  document.body.classList.remove("is-presenting");
  document.title = "STAAR Cards Library";
  if (location.hash !== "#/" && location.hash !== "") {
    history.replaceState(null, "", "#/");
  }
  renderLibrary();
}

function launch(deckId) {
  const deck = DECKS.find((item) => item.id === deckId);
  if (!deck) return;
  closeCategoryDialog();
  library.hidden = true;
  presenter.hidden = false;
  document.body.classList.add("is-presenting");
  history.replaceState(null, "", `#/present/${deck.id}`);
  enterPresenter(deck.id);
}

function route() {
  const match = location.hash.match(/^#\/present\/([a-z0-9-]+)$/);
  if (match && DECKS.some((deck) => deck.id === match[1])) {
    launch(match[1]);
    return;
  }
  showLibrary();
}

async function loadCatalog() {
  const response = await fetch("library-catalog.json");
  const catalog = await response.json();
  COMPANIONS = catalog.companions || [];
  const checks = await Promise.all(catalog.decks.map(async (deck) => {
    const cover = await fetch(`${ASSET_ROOT}/${deck.cover}`, { method: "HEAD" });
    const data = await fetch(`${ASSET_ROOT}/${deck.dataUrl}`, { method: "HEAD" });
    const pack = deck.packUrl
      ? await fetch(`${ASSET_ROOT}/${deck.packUrl}`, { method: "HEAD" })
      : { ok: true };
    return { ...deck, coverReady: cover.ok, assetsReady: cover.ok && data.ok && pack.ok };
  }));
  DECKS = checks;
}

function renderStandaloneCompanions() {
  let host = document.querySelector("#standalone-companions");
  if (!host) {
    host = document.createElement("section");
    host.id = "standalone-companions";
    host.className = "standalone";
    grid.after(host);
  }
  host.replaceChildren();
  const standalone = COMPANIONS.filter((item) => item.standalone);
  if (!standalone.length) return;
  const heading = document.createElement("h2");
  heading.textContent = "Grade 5 companion PDFs";
  host.append(heading);
  for (const companion of standalone) {
    const link = document.createElement("a");
    link.href = `${ASSET_ROOT}/${companion.pdfUrl}`;
    link.download = companion.pdfUrl.split("/").pop();
    link.textContent = companion.title;
    host.append(link);
  }
}

categoryForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!managingDeckId) return;
  const rawName = categoryInput.value.trim() || categoryExisting.value;
  if (approverMode()) {
    const result = addCategoryToDeck(categoryState, managingDeckId, rawName);
    if (!result.ok) {
      categoryNote.textContent = "Type a category name first.";
      return;
    }
    persistCategories();
    categoryInput.value = "";
    categoryExisting.value = "";
    categoryNote.textContent = result.already
      ? `${result.category.name} is already on this deck.`
      : `Added ${result.category.name}.`;
    renderLibrary();
    categoryInput.focus();
    return;
  }
  const result = submitCategoryRequest(categoryState, {
    deckId: managingDeckId,
    rawName,
    requester: requesterInput.value,
    note: requestNote.value,
  });
  if (!result.ok) {
    categoryNote.textContent = result.reason === "live"
      ? `${result.categoryName} is already on this deck.`
      : result.reason === "pending"
        ? `${result.categoryName} is already pending for this deck.`
        : "Type a category name first.";
    return;
  }
  persistCategories();
  categoryInput.value = "";
  categoryExisting.value = "";
  requestNote.value = "";
  categoryNote.textContent = `Request for ${result.request.categoryName} is pending.`;
  renderLibrary();
  categoryInput.focus();
});

function setPreviewRole(role) {
  previewRole = role === "approver" ? "approver" : "teacher";
  savePreviewRole(previewRole, sessionStorage);
  closeCategoryDialog();
  requestsDialog.hidden = true;
  renderLibrary();
}

roleTeacher.addEventListener("click", () => setPreviewRole("teacher"));
roleApprover.addEventListener("click", () => setPreviewRole("approver"));
requestsOpen.addEventListener("click", () => {
  renderRequestsDialog();
  requestsDialog.hidden = false;
});
document.querySelector("#requests-close").addEventListener("click", () => {
  requestsDialog.hidden = true;
});
requestsDialog.addEventListener("click", (event) => {
  if (event.target === requestsDialog) requestsDialog.hidden = true;
});

document.querySelector("#category-close").addEventListener("click", closeCategoryDialog);
categoryDialog.addEventListener("click", (event) => {
  if (event.target === categoryDialog) closeCategoryDialog();
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !categoryDialog.hidden) {
    event.preventDefault();
    closeCategoryDialog();
  } else if (event.key === "Escape" && !requestsDialog.hidden) {
    event.preventDefault();
    requestsDialog.hidden = true;
  }
});

searchInput.addEventListener("input", () => setQuery(searchInput.value));
headerSearch.addEventListener("input", () => setQuery(headerSearch.value));
sortSelect.addEventListener("change", () => {
  sort = sortSelect.value;
  renderLibrary();
});
document.querySelector("#clear-filters").addEventListener("click", clearFilters);
document.querySelector("#reset-filters").addEventListener("click", clearFilters);
filtersToggle.addEventListener("click", () => {
  const open = sidebar.classList.toggle("is-open");
  filtersToggle.setAttribute("aria-expanded", String(open));
});
document.querySelector("#back-library").addEventListener("click", showLibrary);
document.querySelector("#back-library-top").addEventListener("click", showLibrary);
window.addEventListener("hashchange", route);
window.addEventListener("library:back", showLibrary);

loadCatalog().then(route).catch((error) => {
  resultCount.textContent = "The deck catalog could not be loaded.";
  console.error(error);
});
