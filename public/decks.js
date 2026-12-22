// Deck manifest. Add a deck here and the library tile grid and sidebar counts update together.
// Filter options come from TAXONOMY so empty subjects and grade bands can appear before a deck exists.

export const TAXONOMY = {
  subjects: [
    {
      id: "math",
      label: "Mathematics",
      courses: [{ id: "algebra-1", label: "Algebra I" }],
    },
    { id: "rla", label: "RLA", courses: [] },
    { id: "science", label: "Science", courses: [] },
    { id: "social-studies", label: "Social Studies", courses: [] },
  ],
  gradeBands: [
    { id: "elementary", label: "Elementary", grades: [] },
    { id: "middle", label: "Middle School", grades: [] },
    {
      id: "high",
      label: "High School",
      grades: [{ id: "9", label: "9th Grade" }],
    },
  ],
  teks: [{ id: "A.2(C)", label: "A.2(C) — Linear Equations from Tables" }],
  readiness: [
    { id: "readiness", label: "Readiness Standard" },
    { id: "supporting", label: "Supporting Standard" },
  ],
  categories: [
    {
      id: "rc3-linear",
      label: "Reporting Category 3: Writing and Solving Linear Functions",
    },
  ],
  resourceTypes: [{ id: "staar-cards", label: "STAAR Cards" }],
};

export const DECKS = [
  {
    id: "alg1-linear-tables",
    title: "Algebra 1 — Linear Functions from Tables",
    subject: "math",
    course: "algebra-1",
    gradeBand: "high",
    grade: "9",
    teks: "A.2(C)",
    teksLabel: "Linear Equations from Tables",
    readiness: "readiness",
    category: "rc3-linear",
    resourceType: "staar-cards",
    cardCount: 20,
    cover: "slides/h-01.png",
  },
];

export function emptyFilters() {
  return {
    query: "",
    subjects: [],
    courses: [],
    gradeBands: [],
    grades: [],
    teks: [],
    readiness: [],
    categories: [],
    customCategories: [],
    resourceTypes: [],
  };
}

function matchesQuery(deck, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [
    deck.title,
    deck.teks,
    deck.teksLabel,
    deck.subject,
    deck.course,
    deck.grade,
    ...(deck.customCategoryNames || []),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}

function matchesList(selected, value) {
  return selected.length === 0 || selected.includes(value);
}

export function deckMatches(deck, filters, ignore) {
  if (ignore !== "query" && !matchesQuery(deck, filters.query || "")) return false;
  if (ignore !== "subjects" && !matchesList(filters.subjects, deck.subject)) return false;
  if (ignore !== "courses" && !matchesList(filters.courses, deck.course)) return false;
  if (ignore !== "gradeBands" && !matchesList(filters.gradeBands, deck.gradeBand)) return false;
  if (ignore !== "grades" && !matchesList(filters.grades, deck.grade)) return false;
  if (ignore !== "teks" && !matchesList(filters.teks, deck.teks)) return false;
  if (ignore !== "readiness" && !matchesList(filters.readiness, deck.readiness)) return false;
  if (ignore !== "categories" && filters.categories.length) {
    const labels = deck.categories || (deck.category ? [deck.category] : []);
    if (!filters.categories.some((id) => labels.includes(id) || id === deck.category)) return false;
  }
  if (ignore !== "customCategories" && filters.customCategories.length) {
    const owned = deck.customCategoryIds || [];
    if (!filters.customCategories.some((id) => owned.includes(id))) return false;
  }
  if (ignore !== "resourceTypes" && !matchesList(filters.resourceTypes, deck.resourceType)) return false;
  return true;
}

export function filterDecks(decks, filters, sort = "title") {
  const matched = decks.filter((deck) => deckMatches(deck, filters));
  const sorted = matched.slice();
  if (sort === "teks") {
    sorted.sort((a, b) => String(a.teks || "").localeCompare(String(b.teks || "")) || a.title.localeCompare(b.title));
  } else {
    sorted.sort((a, b) => a.title.localeCompare(b.title));
  }
  return sorted;
}

export function countFor(decks, filters, facet, value, field) {
  return decks.filter((deck) => deckMatches(deck, filters, facet) && deck[field] === value).length;
}

export function activeFilterCount(filters) {
  return (
    (filters.query.trim() ? 1 : 0) +
    filters.subjects.length +
    filters.courses.length +
    filters.gradeBands.length +
    filters.grades.length +
    filters.teks.length +
    filters.readiness.length +
    filters.categories.length +
    filters.customCategories.length +
    filters.resourceTypes.length
  );
}
