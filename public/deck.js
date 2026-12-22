// Deck order for the 20 practice cards (slides 2–21). Slide 1 is the cover.

export const ART = { width: 1100, height: 825 };
// Measured on the 1100×825 slide artwork. Same rectangle on every slide.
export const HOTSPOT = { x: 815, y: 15, width: 259, height: 66 };

export const CARD_COUNT = 20;
export const SLIDE_COUNT = 21;

const ANSWER_ROWS = [
  { a: "B", b: "A", c: "A", slope: [2, 5], intercept: [3, 1] },
  { a: "C", b: "B", c: "A", slope: [-3, 5], intercept: [-2, 1] },
  { a: "C", b: "A", c: "C", slope: [4, 3], intercept: [1, 1] },
  { a: "A", b: "B", c: "B", slope: [-5, 4], intercept: [2, 1] },
  { a: "A", b: "C", c: "B", slope: [3, 5], intercept: [-6, 1] },
  { a: "C", b: "A", c: "B", slope: [-2, 3], intercept: [5, 1] },
  { a: "A", b: "B", c: "B", slope: [5, 2], intercept: [-3, 1] },
  { a: "C", b: "C", c: "A", slope: [-4, 3], intercept: [-1, 1] },
  { a: "A", b: "C", c: "C", slope: [1, 4], intercept: [7, 1] },
  { a: "B", b: "C", c: "B", slope: [-7, 3], intercept: [4, 1] },
  { a: "B", b: "C", c: "C", slope: [2, 1], intercept: [5, 1] },
  { a: "B", b: "C", c: "B", slope: [-2, 1], intercept: [-4, 1] },
  { a: "A", b: "B", c: "C", slope: [7, 4], intercept: [-2, 1] },
  { a: "B", b: "B", c: "C", slope: [-5, 3], intercept: [-5, 1] },
  { a: "A", b: "A", c: "B", slope: [4, 5], intercept: [6, 1] },
  { a: "B", b: "A", c: "C", slope: [-1, 3], intercept: [2, 1] },
  { a: "A", b: "A", c: "C", slope: [5, 4], intercept: [-7, 1] },
  { a: "C", b: "A", c: "A", slope: [-7, 2], intercept: [1, 1] },
  { a: "C", b: "B", c: "A", slope: [3, 8], intercept: [-3, 1] },
  { a: "B", b: "C", c: "A", slope: [4, 1], intercept: [-6, 1] },
];

function indexFromRandom(random, count) {
  const raw = Math.floor(Number(random()) * count);
  if (!Number.isFinite(raw) || raw < 0) return 0;
  if (raw >= count) return count - 1;
  return raw;
}

export function formatSigned([numerator, denominator]) {
  const sign = numerator < 0 ? "−" : "";
  const absolute = Math.abs(numerator);
  if (denominator === 1) return sign + String(absolute);
  return `${sign}${absolute}/${denominator}`;
}

export function formatEquation(slope, intercept) {
  const [numerator, denominator] = slope;
  const negative = numerator < 0;
  const absolute = Math.abs(numerator);
  let coefficient = "";
  if (denominator === 1) {
    coefficient = absolute === 1 ? "" : String(absolute);
  } else {
    coefficient = `(${absolute}/${denominator})`;
  }
  let text = `y = ${negative ? "−" : ""}${coefficient}x`;
  const [interceptNumerator, interceptDenominator] = intercept;
  if (interceptNumerator !== 0) {
    text += interceptNumerator > 0 ? " + " : " − ";
    const absoluteIntercept = Math.abs(interceptNumerator);
    text +=
      interceptDenominator === 1
        ? String(absoluteIntercept)
        : `${absoluteIntercept}/${interceptDenominator}`;
  }
  return text;
}

export function answerForCard(cardNumber) {
  if (cardNumber < 1 || cardNumber > ANSWER_ROWS.length) return null;
  const row = ANSWER_ROWS[cardNumber - 1];
  return {
    card: cardNumber,
    a: row.a,
    b: row.b,
    c: row.c,
    slope: formatSigned(row.slope),
    intercept: formatSigned(row.intercept),
    equation: formatEquation(row.slope, row.intercept),
  };
}

function shuffledCards(random, avoid, pool) {
  const cards = pool.slice();
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = indexFromRandom(random, i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  if (avoid != null && cards.length > 1 && cards[0] === avoid) {
    const j = 1 + indexFromRandom(random, cards.length - 1);
    [cards[0], cards[j]] = [cards[j], cards[0]];
  }
  return cards;
}

function isFullDeck(deck, pool) {
  if (!Array.isArray(deck) || deck.length !== pool.length) return false;
  const seen = new Set(deck);
  if (seen.size !== pool.length) return false;
  return pool.every((slide) => seen.has(slide));
}

function uniqueSlides(values, slideCount) {
  const seen = new Set();
  const slides = [];
  for (const value of values) {
    const slide = Number(value);
    if (!Number.isInteger(slide) || slide < 1 || slide > slideCount || seen.has(slide)) continue;
    seen.add(slide);
    slides.push(slide);
  }
  return slides;
}

export function visibleSlideNumbers(slideCount, hiddenSlides = []) {
  const hidden = new Set(hiddenSlides);
  const slides = [];
  for (let slide = 1; slide <= slideCount; slide += 1) {
    if (!hidden.has(slide)) slides.push(slide);
  }
  return slides;
}

export function createSession(random = Math.random, options = {}) {
  const slideCount = options.slideCount || SLIDE_COUNT;
  const hiddenSlides = uniqueSlides(options.hiddenSlides || [], slideCount);
  const visible = visibleSlideNumbers(slideCount, hiddenSlides);
  const excludeCover = options.excludeCover !== false;
  const requestedPool = Array.isArray(options.randomSlidePool)
    ? uniqueSlides(options.randomSlidePool, slideCount).filter((slide) => visible.includes(slide))
    : [];
  const pool = requestedPool.length
    ? requestedPool
    : visible.filter((slide) => !(excludeCover && slide === 1));
  let slide = visible[0] || 1;
  let noRepeat = true;
  let deck = [];
  let pos = 0;

  function remaining() {
    return Math.max(0, deck.length - pos);
  }

  function start() {
    deck = shuffledCards(random, null, pool);
    pos = 0;
  }

  function drawNoRepeat() {
    let reshuffled = false;
    if (!pool.length) return { slide, reshuffled: false };
    if (!isFullDeck(deck, pool)) start();

    if (pos < deck.length && deck[pos] === slide) {
      const rest = deck.slice(pos);
      if (rest.length === 1) {
        deck = shuffledCards(random, slide, pool);
        pos = 0;
        reshuffled = true;
      } else {
        deck.splice(pos, deck.length - pos, ...rest.slice(1), slide);
      }
    }

    if (pos >= deck.length) {
      deck = shuffledCards(random, pool.includes(slide) ? slide : null, pool);
      pos = 0;
      reshuffled = true;
    }

    slide = deck[pos];
    pos += 1;
    return { slide, reshuffled };
  }

  function drawPure() {
    const choices = pool.filter((item) => item !== slide);
    const pickFrom = choices.length ? choices : pool;
    if (!pickFrom.length) return { slide, reshuffled: false };
    slide = pickFrom[indexFromRandom(random, pickFrom.length)];
    return { slide, reshuffled: false };
  }

  function nearestVisible(next) {
    if (visible.includes(next)) return next;
    const after = visible.find((item) => item > next);
    return after || visible[visible.length - 1] || 1;
  }

  return {
    get slide() {
      return slide;
    },
    get noRepeat() {
      return noRepeat;
    },
    set noRepeat(value) {
      noRepeat = Boolean(value);
    },
    remaining,
    start,
    go(next) {
      const n = Number(next);
      if (n >= 1 && n <= slideCount) slide = nearestVisible(n);
    },
    step(delta) {
      if (!visible.length) return;
      const index = visible.indexOf(slide);
      const from = index < 0 ? 0 : index;
      const next = (from + delta + visible.length * 8) % visible.length;
      slide = visible[next];
    },
    randomSlide() {
      return noRepeat ? drawNoRepeat() : drawPure();
    },
    exportState() {
      return { slide, noRepeat, deck: deck.slice(), pos };
    },
    importState(saved) {
      if (!saved || typeof saved !== "object") return false;
      const nextSlide = Number(saved.slide);
      const nextPos = Number(saved.pos);
      if (!visible.includes(nextSlide)) return false;
      if (!isFullDeck(saved.deck, pool)) return false;
      if (!Number.isInteger(nextPos) || nextPos < 0 || nextPos > saved.deck.length) return false;
      slide = nextSlide;
      noRepeat = saved.noRepeat !== false;
      deck = saved.deck.slice();
      pos = nextPos;
      return true;
    },
    debugDeck() {
      return { deck: deck.slice(), pos, pool: pool.slice(), visible: visible.slice() };
    },
  };
}
