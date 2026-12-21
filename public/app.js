import { ART, HOTSPOT, SLIDE_COUNT, answerForCard, createSession } from "./deck.js";

const STORAGE_KEY = "linear-flashcards-v1";
const IDLE_MS = 4200;

const session = createSession();
session.start();

const app = document.querySelector(".app");
const slideEl = document.querySelector(".slide");
const image = document.querySelector(".slide-image");
const hotspot = document.querySelector(".hotspot");
const indicator = document.querySelector("#indicator");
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

let answerOpen = false;
let pinnedHidden = false;
let idleHidden = false;
let idleTimer = 0;
let pointerOverDock = false;
let reshuffleNote = "";
let reshuffleTimer = 0;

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

function indicatorText(slide = session.slide) {
  if (slide === 1) return "Cover";
  return `Card ${cardNumber(slide)} of 20`;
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
    : `Card ${cardNumber(slide)} of 20. Practice reading a linear function from a table.`;
  indicator.textContent = indicatorText(slide);
  remain.textContent = remainText();
  noRepeatButton.setAttribute("aria-checked", String(session.noRepeat));
  noRepeatButton.classList.toggle("is-off", !session.noRepeat);
  document.title = `${indicatorText(slide)} · Linear Flashcards`;
  answerButton.setAttribute("aria-expanded", String(answerOpen));
  keyPanel.hidden = !answerOpen;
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
  if (pinnedHidden) return;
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
  const mode = session.noRepeat ? `${remainText()}.` : "Any card may repeat.";
  announce(extra ? `${extra} ${where}. ${mode}` : `${where}. ${mode}`);
}

function randomize() {
  const result = session.randomSlide();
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

function go(slide) {
  session.go(slide);
  render();
  writeStorage();
  goAnnouncement("");
}

function step(delta) {
  session.step(delta);
  render();
  writeStorage();
  goAnnouncement("");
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
hotspot.addEventListener("click", randomize);
document.querySelector("#prev").addEventListener("click", () => step(-1));
document.querySelector("#next").addEventListener("click", () => step(1));
document.querySelector("#cover").addEventListener("click", () => go(1));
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
  if (event.key === "Escape") {
    if (answerOpen) setAnswer(false);
    return;
  }
  if (event.repeat) return;
  if (event.key === "r" || event.key === "R" || event.key === " ") {
    event.preventDefault();
    randomize();
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    step(1);
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    step(-1);
  } else if (event.key === "f" || event.key === "F") {
    event.preventDefault();
    toggleFullscreen();
  } else if (event.key === "Home") {
    event.preventDefault();
    go(1);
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
  step(dx < 0 ? 1 : -1);
}, { passive: true });

const saved = readStorage();
if (saved) {
  session.importState(saved);
  pinnedHidden = Boolean(saved.pinnedHidden);
}
render();
writeStorage();
preload();
showChromeFromActivity();
