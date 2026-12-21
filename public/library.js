import {
  DECKS,
  TAXONOMY,
  activeFilterCount,
  countFor,
  emptyFilters,
  filterDecks,
} from "./decks.js";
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

let filters = emptyFilters();
let sort = "title";

const FACETS = [
  { key: "subjects", field: "subject", title: "Subject / Course", options: () => TAXONOMY.subjects.map((item) => ({ id: item.id, label: item.label })) },
  { key: "courses", field: "course", title: "Course", options: () => TAXONOMY.subjects.flatMap((subject) => subject.courses.map((course) => ({ id: course.id, label: course.label, parent: subject.label }))) },
  { key: "gradeBands", field: "gradeBand", title: "Grade Level", options: () => TAXONOMY.gradeBands.map((item) => ({ id: item.id, label: item.label })) },
  { key: "grades", field: "grade", title: "Grade", options: () => TAXONOMY.gradeBands.flatMap((band) => band.grades.map((grade) => ({ id: grade.id, label: grade.label }))) },
  { key: "teks", field: "teks", title: "TEKS Standard", options: () => TAXONOMY.teks },
  { key: "readiness", field: "readiness", title: "Readiness", options: () => TAXONOMY.readiness },
  { key: "categories", field: "category", title: "Category", options: () => TAXONOMY.categories },
  { key: "resourceTypes", field: "resourceType", title: "Resource Type", options: () => TAXONOMY.resourceTypes },
];

function labelFor(facet, id) {
  const option = facet.options().find((item) => item.id === id);
  return option ? option.label : id;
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

function renderFilters() {
  filterGroups.replaceChildren();
  for (const facet of FACETS) {
    const section = document.createElement("section");
    section.className = "filter-group";
    const heading = document.createElement("h2");
    heading.textContent = facet.title;
    section.append(heading);
    for (const option of facet.options()) {
      const count = countFor(DECKS, filters, facet.key, option.id, facet.field);
      const label = document.createElement("label");
      label.className = "filter-option";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = filters[facet.key].includes(option.id);
      input.addEventListener("change", () => toggleValue(facet.key, option.id));
      const text = document.createElement("span");
      text.textContent = option.label;
      const badge = document.createElement("span");
      badge.className = "filter-count";
      badge.textContent = String(count);
      label.append(input, text, badge);
      section.append(label);
    }
    filterGroups.append(section);
  }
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
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "deck-tile";
    tile.addEventListener("click", () => launch(deck.id));

    const thumb = document.createElement("span");
    thumb.className = "deck-thumb";
    const image = document.createElement("img");
    image.src = deck.cover;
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
    teks.textContent = `TEKS ${deck.teks}`;
    const title = document.createElement("span");
    title.className = "deck-title";
    title.textContent = deck.title;
    const meta = document.createElement("span");
    meta.className = "deck-meta";
    meta.textContent = `${deck.cardCount} Cards · ${deck.teksLabel}`;
    const tags = document.createElement("span");
    tags.className = "deck-tags";
    for (const tag of [subjectLabel(deck), gradeLabel(deck), "STAAR Cards"]) {
      const chip = document.createElement("span");
      chip.textContent = tag;
      tags.append(chip);
    }
    body.append(teks, title, meta, tags);
    tile.append(thumb, body);
    grid.append(tile);
  }
}

function renderLibrary() {
  const decks = filterDecks(DECKS, filters, sort);
  const noun = decks.length === 1 ? "STAAR Card Deck" : "STAAR Card Decks";
  resultCount.textContent = `Showing ${decks.length} ${noun}`;
  renderFilters();
  renderPills();
  renderGrid(decks);
  empty.hidden = decks.length !== 0;
  grid.hidden = decks.length === 0;
  filtersToggle.textContent = activeFilterCount(filters)
    ? `Filters (${activeFilterCount(filters)})`
    : "Filters";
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
  library.hidden = true;
  presenter.hidden = false;
  document.body.classList.add("is-presenting");
  history.replaceState(null, "", `#/present/${deck.id}`);
  enterPresenter();
}

function route() {
  const match = location.hash.match(/^#\/present\/([a-z0-9-]+)$/);
  if (match && DECKS.some((deck) => deck.id === match[1])) {
    launch(match[1]);
    return;
  }
  showLibrary();
}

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

route();
