import { ART, HOTSPOT, SLIDE_COUNT, answerForCard, createSession } from "./deck.js";
import { REVEAL_MS, REVEAL_STROKE, revealsForSlide } from "./reveals.js";

const STORAGE_KEY = "linear-flashcards-v2";
const IDLE_MS = 4200;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const session = createSession();
session.start();

const app = document.querySelector(".app");
const slideEl = document.querySelector(".slide");
const image = document.querySelector(".slide-image");
const ringsEl = document.querySelector(".rings");
const hotspot = document.querySelector(".hotspot");
const indicator = document.querySelector("#indicator");
const stepLabel = document.querySelector("#step");
const remain = document.querySelector("#remain");
const live = document.querySelector("#live");
const keyPanel = document.querySelector("#key");
const keyWhich = document.querySelector("#key-which");
const keyNote = document.querySelector("#key-note");
const keyList = document.querySelector("#key-list");
const keyA = document.querySelector("#key-a");
const keyB = document.querySelector("#key-b");
const keyC = document.querySelector("#key-c");
const keyEquation = document.querySelector("#key-equation");
const keyDetail = document.querySelector("#key-detail");
const answerButton = document.querySelector("#answer");
const noRepeatButton = document.querySelector("#norepeat");
const fullscreenButton = document.querySelector("#fullscreen");
const hideButton = document.querySelector("#hide");
const revealButton = document.querySelector("#reveal");
const revealStepButton = document.querySelector("#reveal-step");
const resetCardButton = document.querySelector("#reset-card");

let answerOpen = false;
let pinnedHidden = false;
let idleHidden = false;
let idleTimer = 0;
let pointerOverDock = false;
let reshuffleNote = "";
let reshuffleTimer = 0;
let step = 0;
let playingIndex = -1;
let playToken = 0;
let builtForSlide = 0;
let presenting = false;

hotspot.style.left = `${(HOTSPOT.x / ART.width) * 100}%`;
hotspot.style.top = `${(HOTSPOT.y / ART.height) * 100}%`;
hotspot.style.width = `${(HOTSPOT.width / ART.width) * 100}%`;
hotspot.style.height = `${(HOTSPOT.height / ART.height) * 100}%`;

function slideFile(number) {
  return `slides/h-${String(number).padStart(2, "0")}.png`;
}

function cardNumber(slide) {
  return slide - 1;
}

function maxStep(slide = session.slide) {
  return revealsForSlide(slide).length;
}

function indicatorText(slide = session.slide) {
  if (slide === 1) return "Cover";
  return `Card ${cardNumber(slide)} of 20`;
}

function stepText() {
  const total = maxStep();
  if (total === 0) return "Reveal 0/0";
  return `Reveal ${step}/${total}`;
}

function remainText() {
  if (!session.noRepeat) return "Any card";
  const left = session.remaining();
  const count = left === 0 ? "All seen" : left === 1 ? "1 remaining" : `${left} remaining`;
  return reshuffleNote ? `${reshuffleNote} · ${count}` : count;
}

function readStorage() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeStorage() {
  try {
    const state = session.exportState();
    state.pinnedHidden = pinnedHidden;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private mode can refuse storage. The deck still works for this page view.
  }
}

function preload() {
  for (let n = 1; n <= SLIDE_COUNT; n += 1) {
    const preloadImage = new Image();
    preloadImage.src = slideFile(n);
  }
}

function clearMask(ring) {
  ring.style.maskImage = "";
  ring.style.webkitMaskImage = "";
}

function stopAnimation() {
  playToken += 1;
  playingIndex = -1;
  for (const ring of ringsEl.querySelectorAll(".ring")) clearMask(ring);
}

function finishAnimation() {
  if (playingIndex < 0) return;
  const ring = ringsEl.querySelector(`[data-step="${playingIndex}"]`);
  stopAnimation();
  if (ring) {
    ring.classList.add("is-shown");
    clearMask(ring);
  }
}

function playWheel(ring, index) {
  const token = ++playToken;
  playingIndex = index;
  ring.classList.add("is-shown");
  if (reduceMotion) {
    playingIndex = -1;
    clearMask(ring);
    return;
  }
  const started = performance.now();
  const tick = (now) => {
    if (token !== playToken) return;
    const t = Math.min(1, (now - started) / REVEAL_MS);
    const sweep = `conic-gradient(from -90deg, #000 ${t * 360}deg, transparent 0)`;
    ring.style.maskImage = sweep;
    ring.style.webkitMaskImage = sweep;
    if (t < 1) {
      requestAnimationFrame(tick);
      return;
    }
    playingIndex = -1;
    clearMask(ring);
  };
  requestAnimationFrame(tick);
}

function buildRings() {
  const reveals = revealsForSlide(session.slide);
  ringsEl.replaceChildren();
  const half = REVEAL_STROKE / 2;
  reveals.forEach((box, index) => {
    const [x, y, w, h] = box;
    const ring = document.createElement("div");
    ring.className = "ring";
    ring.dataset.step = String(index);
    ring.style.left = `${((x - half) / ART.width) * 100}%`;
    ring.style.top = `${((y - half) / ART.height) * 100}%`;
    ring.style.width = `${((w + REVEAL_STROKE) / ART.width) * 100}%`;
    ring.style.height = `${((h + REVEAL_STROKE) / ART.height) * 100}%`;
    ringsEl.append(ring);
  });
  builtForSlide = session.slide;
}

function renderRings() {
  if (builtForSlide !== session.slide) buildRings();
  const rings = [...ringsEl.querySelectorAll(".ring")];
  rings.forEach((ring, index) => {
    const shown = index < step;
    ring.classList.toggle("is-shown", shown);
    if (!shown || index !== playingIndex) clearMask(ring);
  });
}

function renderAnswer() {
  const onCover = session.slide === 1;
  keyWhich.textContent = indicatorText();
  keyNote.hidden = !onCover;
  keyList.hidden = onCover;
  keyEquation.hidden = onCover;
  keyDetail.hidden = onCover;
  if (onCover) return;
  const answer = answerForCard(cardNumber(session.slide));
  keyA.textContent = answer.a;
  keyB.textContent = answer.b;
  keyC.textContent = answer.c;
  keyEquation.textContent = answer.equation;
  keyDetail.textContent = `slope ${answer.slope}   ·   y-intercept ${answer.intercept}`;
}

function renderChrome() {
  const hidden = pinnedHidden || idleHidden;
  app.classList.toggle("is-chrome-hidden", hidden);
  hideButton.setAttribute("aria-pressed", String(pinnedHidden));
  revealButton.hidden = !hidden;
}

function render() {
  const slide = session.slide;
  const src = slideFile(slide);
  if (image.dataset.slide !== String(slide)) {
    image.dataset.slide = String(slide);
    image.src = src;
  }
  image.alt = slide === 1
    ? "Cover slide. Big idea: linear, quadratic, and exponential relationships."
    : `Card ${cardNumber(slide)} of 20. Practice reading a linear function from a table. Answers appear one at a time.`;
  indicator.textContent = indicatorText(slide);
  stepLabel.textContent = stepText();
  stepLabel.hidden = slide === 1;
  remain.textContent = remainText();
  noRepeatButton.setAttribute("aria-checked", String(session.noRepeat));
  noRepeatButton.classList.toggle("is-off", !session.noRepeat);
  const onCard = slide !== 1;
  revealStepButton.hidden = !onCard;
  resetCardButton.hidden = !onCard;
  revealStepButton.disabled = onCard && step >= maxStep() && playingIndex < 0;
  resetCardButton.disabled = onCard && step === 0 && playingIndex < 0;
  document.title = `${indicatorText(slide)} · Linear Flashcards`;
  answerButton.setAttribute("aria-expanded", String(answerOpen));
  keyPanel.hidden = !answerOpen;
  renderRings();
  renderAnswer();
  renderChrome();
  const fullscreen = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  fullscreenButton.textContent = fullscreen ? "Exit full screen" : "Fullscreen";
  fullscreenButton.setAttribute("aria-pressed", String(fullscreen));
}

function announce(message) {
  live.textContent = "";
  window.setTimeout(() => {
    live.textContent = message;
  }, 30);
}

function showChromeFromActivity() {
  if (!presenting || pinnedHidden) return;
  if (idleHidden) idleHidden = false;
  window.clearTimeout(idleTimer);
  renderChrome();
  if (!pointerOverDock && !answerOpen) {
    idleTimer = window.setTimeout(() => {
      if (!pointerOverDock && !answerOpen && !pinnedHidden) {
        idleHidden = true;
        renderChrome();
      }
    }, IDLE_MS);
  }
}

function goAnnouncement(extra) {
  const where = indicatorText();
  const reveal = maxStep() ? ` ${stepText()}.` : "";
  const mode = session.noRepeat ? `${remainText()}.` : "Any card may repeat.";
  announce(extra ? `${extra} ${where}.${reveal} ${mode}` : `${where}.${reveal} ${mode}`);
}

function showSlide(slide, nextStep) {
  stopAnimation();
  session.go(slide);
  step = nextStep;
  render();
  writeStorage();
  goAnnouncement("");
}

function randomize() {
  const result = session.randomSlide();
  stopAnimation();
  step = 0;
  if (result.reshuffled) {
    reshuffleNote = "New shuffle";
    window.clearTimeout(reshuffleTimer);
    reshuffleTimer = window.setTimeout(() => {
      reshuffleNote = "";
      remain.textContent = remainText();
    }, 1400);
  }
  render();
  writeStorage();
  goAnnouncement(result.reshuffled ? "New shuffle." : "");
}

function advance() {
  if (playingIndex >= 0) {
    finishAnimation();
    render();
    return;
  }
  if (step < maxStep()) {
    const index = step;
    step += 1;
    const ring = ringsEl.querySelector(`[data-step="${index}"]`);
    render();
    if (ring) playWheel(ring, index);
    announce(`${stepText()}.`);
    return;
  }
  const next = session.slide >= SLIDE_COUNT ? 1 : session.slide + 1;
  showSlide(next, 0);
}

function retreat() {
  if (playingIndex >= 0) {
    const index = playingIndex;
    stopAnimation();
    step = index;
    render();
    announce(`${stepText()}.`);
    return;
  }
  if (step > 0) {
    step -= 1;
    render();
    announce(`${stepText()}.`);
    return;
  }
  const prev = session.slide <= 1 ? SLIDE_COUNT : session.slide - 1;
  showSlide(prev, maxStep(prev));
}

function revealNextAnswer() {
  if (session.slide === 1) return;
  if (playingIndex >= 0) {
    finishAnimation();
    render();
    return;
  }
  if (step >= maxStep()) return;
  advance();
}

function resetCard() {
  if (session.slide === 1) return;
  stopAnimation();
  step = 0;
  render();
  announce("Answers hidden.");
}

function setAnswer(open) {
  answerOpen = open;
  if (open) {
    idleHidden = false;
    window.clearTimeout(idleTimer);
  }
  render();
  if (!open) showChromeFromActivity();
}

function setNoRepeat(next) {
  session.noRepeat = next;
  render();
  writeStorage();
  announce(next ? `No repeats is on. ${remainText()}.` : "No repeats is off. Any card can be chosen.");
}

function setPinned(next) {
  pinnedHidden = next;
  if (next) {
    answerOpen = false;
    idleHidden = false;
  }
  render();
  writeStorage();
  if (!next) showChromeFromActivity();
}

async function toggleFullscreen() {
  const active = document.fullscreenElement || document.webkitFullscreenElement;
  try {
    if (active) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } else if (app.requestFullscreen) {
      await app.requestFullscreen();
    } else if (app.webkitRequestFullscreen) {
      app.webkitRequestFullscreen();
    }
  } catch {
    // Some browsers reject fullscreen without a gesture. The button click is a gesture;
    // a keyboard shortcut can still be denied, and the layout is already full-window.
  }
  render();
}

document.querySelector("#randomize").addEventListener("click", randomize);
hotspot.addEventListener("click", (event) => {
  event.stopPropagation();
  randomize();
});
slideEl.addEventListener("click", (event) => {
  if (event.target.closest(".hotspot")) return;
  advance();
});
document.querySelector("#prev").addEventListener("click", retreat);
document.querySelector("#next").addEventListener("click", advance);
document.querySelector("#cover").addEventListener("click", () => showSlide(1, 0));
revealStepButton.addEventListener("click", revealNextAnswer);
resetCardButton.addEventListener("click", resetCard);
answerButton.addEventListener("click", () => setAnswer(!answerOpen));
document.querySelector("#key-close").addEventListener("click", () => setAnswer(false));
noRepeatButton.addEventListener("click", () => setNoRepeat(!session.noRepeat));
fullscreenButton.addEventListener("click", toggleFullscreen);
hideButton.addEventListener("click", () => setPinned(true));
revealButton.addEventListener("click", () => setPinned(false));

document.addEventListener("fullscreenchange", render);
document.addEventListener("webkitfullscreenchange", render);

window.addEventListener("keydown", (event) => {
  const tag = event.target && event.target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || event.metaKey || event.ctrlKey || event.altKey) return;
  if (!presenting) return;
  if (event.key === "Escape") {
    if (answerOpen) {
      setAnswer(false);
      return;
    }
    if (document.fullscreenElement || document.webkitFullscreenElement) return;
    window.dispatchEvent(new Event("library:back"));
    return;
  }
  if (event.repeat) return;
  if (!presenting) return;
  if (event.key === "r" || event.key === "R") {
    event.preventDefault();
    randomize();
  } else if (event.key === " " || event.key === "Enter" || event.key === "ArrowRight" || event.key === "ArrowDown") {
    event.preventDefault();
    advance();
  } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
    event.preventDefault();
    retreat();
  } else if (event.key === "f" || event.key === "F") {
    event.preventDefault();
    toggleFullscreen();
  } else if (event.key === "Home") {
    event.preventDefault();
    showSlide(1, 0);
  }
});

const dock = document.querySelector(".dock");
dock.addEventListener("pointerenter", () => {
  pointerOverDock = true;
  window.clearTimeout(idleTimer);
});
dock.addEventListener("pointerleave", () => {
  pointerOverDock = false;
  showChromeFromActivity();
});
keyPanel.addEventListener("pointerenter", () => {
  pointerOverDock = true;
  window.clearTimeout(idleTimer);
});
keyPanel.addEventListener("pointerleave", () => {
  pointerOverDock = false;
  showChromeFromActivity();
});
window.addEventListener("pointermove", showChromeFromActivity);
window.addEventListener("pointerdown", showChromeFromActivity);

let swipeStart = null;
slideEl.addEventListener("touchstart", (event) => {
  if (event.target.closest(".hotspot")) {
    swipeStart = null;
    return;
  }
  const touch = event.changedTouches[0];
  swipeStart = { x: touch.clientX, y: touch.clientY };
}, { passive: true });
slideEl.addEventListener("touchend", (event) => {
  if (!swipeStart) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - swipeStart.x;
  const dy = touch.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy)) return;
  if (dx < 0) advance();
  else retreat();
}, { passive: true });

export function enterPresenter() {
  presenting = true;
  stopAnimation();
  session.go(1);
  step = 0;
  answerOpen = false;
  idleHidden = false;
  pinnedHidden = false;
  render();
  writeStorage();
  preload();
  showChromeFromActivity();
}

export function leavePresenter() {
  presenting = false;
  stopAnimation();
  answerOpen = false;
  idleHidden = false;
  window.clearTimeout(idleTimer);
  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
}

const saved = readStorage();
if (saved) {
  session.importState(saved);
  session.go(1);
}
