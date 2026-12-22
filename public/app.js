import { answerForCard, createSession } from "./deck.js";
import { isWebp, rangeKey, sliceRange } from "./pack.js";

const ASSET_ROOT = "/__cursor/assets";
const REVEAL_MS = 700;

const STORAGE_KEY = "linear-flashcards-v2";
const IDLE_MS = 4200;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let session = createSession();
session.start();
let currentDeck = null;
let deckReady = false;

const app = document.querySelector(".app");
const slideEl = document.querySelector(".slide");
const image = document.querySelector(".slide-image");
const ringsEl = document.querySelector(".rings");
const hotspot = document.querySelector(".hotspot");
const actionsEl = document.querySelector(".slide-actions");
const mediaNote = document.querySelector("#media-note");
const mediaLayer = document.querySelector(".media-layer");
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
let mediaCues = { decks: {} };
let activeMedia = null;
let packBuffer = null;
let objectUrls = [];
const urlCache = new Map();

function assetUrl(path) {
  return `${ASSET_ROOT}/${path}`;
}

function revokeDeckUrls() {
  for (const url of objectUrls) URL.revokeObjectURL(url);
  objectUrls = [];
  urlCache.clear();
  packBuffer = null;
}

function packedDeck() {
  return Boolean(currentDeck && currentDeck.packFormat === "concat-webp-v1" && packBuffer);
}

function rangeUrl(range) {
  const key = rangeKey(range);
  if (urlCache.has(key)) return urlCache.get(key);
  const slice = sliceRange(packBuffer, range);
  if (!isWebp(slice)) throw new Error("Pack range is not a WebP image");
  const url = URL.createObjectURL(new Blob([slice], { type: "image/webp" }));
  urlCache.set(key, url);
  objectUrls.push(url);
  return url;
}

function slideRecord(number = session.slide) {
  if (!currentDeck) return null;
  return currentDeck.slides.find((item) => item.slide === number) || currentDeck.slides[number - 1] || null;
}

function slideUsesFinal(number) {
  const record = slideRecord(number);
  return Boolean(record && step > 0 && number === session.slide && step >= record.stepCount);
}

function slideFile(number) {
  const record = slideRecord(number);
  if (!record || !currentDeck) return "";
  const final = slideUsesFinal(number);
  if (packedDeck()) {
    return rangeUrl(final ? record.finalRange : record.baseRange);
  }
  const image = final ? record.finalImage : record.baseImage;
  return assetUrl(`decks/${currentDeck.id}/${image}`);
}

function finalImageUrl(record) {
  if (!record || !currentDeck) return "";
  if (packedDeck()) return rangeUrl(record.finalRange);
  return assetUrl(`decks/${currentDeck.id}/${record.finalImage}`);
}

function hiddenSlideNumbers() {
  if (!currentDeck) return [];
  if (Array.isArray(currentDeck.hiddenSlides) && currentDeck.hiddenSlides.length) {
    return currentDeck.hiddenSlides;
  }
  return currentDeck.slides.filter((item) => item.hidden).map((item) => item.slide);
}

function visibleSlides() {
  if (!currentDeck) return [1];
  const hidden = new Set(hiddenSlideNumbers());
  return currentDeck.slides.filter((item) => !hidden.has(item.slide) && !item.hidden).map((item) => item.slide);
}

function cardNumber(slide) {
  const cards = visibleSlides().filter((item) => item !== openingSlide());
  const index = cards.indexOf(slide);
  return index >= 0 ? index + 1 : Math.max(1, slide - 1);
}

function maxStep(slide = session.slide) {
  const record = slideRecord(slide);
  return record ? record.stepCount : 0;
}

function applyDeckChrome() {
  if (!currentDeck) return;
  const art = currentDeck.art || { width: 1100, height: 825 };
  slideEl.style.aspectRatio = `${art.width} / ${art.height}`;
  slideEl.style.width = `min(100cqw, calc(100cqh * ${art.width} / ${art.height}))`;
  const spot = currentDeck.hotspot;
  const showSpot = Boolean(spot && currentDeck.macros && currentDeck.macros.randomSlide);
  hotspot.hidden = !showSpot;
  if (!showSpot) return;
  hotspot.style.left = `${(spot.x / art.width) * 100}%`;
  hotspot.style.top = `${(spot.y / art.height) * 100}%`;
  hotspot.style.width = `${(spot.width / art.width) * 100}%`;
  hotspot.style.height = `${(spot.height / art.height) * 100}%`;
}

function openingSlide() {
  const visible = visibleSlides();
  return visible.includes(1) ? 1 : (visible[0] || 1);
}

function indicatorText(slide = session.slide) {
  if (!currentDeck) return "Deck";
  if (slide === openingSlide()) return "Cover";
  const cards = visibleSlides().filter((item) => item !== openingSlide()).length || currentDeck.cardCount || Math.max(0, currentDeck.slideCount - 1);
  return `Card ${cardNumber(slide)} of ${cards}`;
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
  if (!currentDeck) return;
  try {
    for (const record of currentDeck.slides) {
      if (record.hidden) continue;
      const preloadImage = new Image();
      preloadImage.src = packedDeck() ? rangeUrl(record.baseRange) : assetUrl(`decks/${currentDeck.id}/${record.baseImage}`);
      const finalImage = new Image();
      finalImage.src = finalImageUrl(record);
    }
  } catch {
    image.alt = "A slide image in this deck could not be read from the pack.";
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
  ringsEl.replaceChildren();
  const record = slideRecord();
  const art = (currentDeck && currentDeck.art) || { width: 1100, height: 825 };
  if (!record) return;
  record.steps.forEach((stepInfo, index) => {
    for (const target of stepInfo.targets || []) {
      if (!target.bbox) continue;
      const [x, y, w, h] = target.bbox;
      const pad = Math.max(4, target.strokeWidth || 0);
      const ring = document.createElement("div");
      ring.className = "ring reveal-crop";
      ring.dataset.step = String(index);
      ring.dataset.kind = target.presetClass || "entr";
      ring.style.left = `${((x - pad) / art.width) * 100}%`;
      ring.style.top = `${((y - pad) / art.height) * 100}%`;
      ring.style.width = `${((w + pad * 2) / art.width) * 100}%`;
      ring.style.height = `${((h + pad * 2) / art.height) * 100}%`;
      ring.style.backgroundImage = `url("${finalImageUrl(record)}")`;
      ring.style.backgroundSize = `${(art.width / (w + pad * 2)) * 100}% ${(art.height / (h + pad * 2)) * 100}%`;
      ring.style.backgroundPosition = `${((x - pad) / (art.width - (w + pad * 2))) * 100}% ${((y - pad) / (art.height - (h + pad * 2))) * 100}%`;
      ringsEl.append(ring);
    }
  });
  builtForSlide = session.slide;
}

function renderRings() {
  if (builtForSlide !== session.slide) buildRings();
  const record = slideRecord();
  const complete = record && step >= record.stepCount && record.stepCount > 0;
  const rings = [...ringsEl.querySelectorAll(".ring")];
  rings.forEach((ring) => {
    const index = Number(ring.dataset.step);
    const exiting = ring.dataset.kind === "exit";
    const shown = !complete && (exiting ? index >= step : index < step);
    ring.classList.toggle("is-shown", shown);
    if (!shown || index !== playingIndex) clearMask(ring);
  });
}

function renderAnswer() {
  const keyed = currentDeck && currentDeck.id === "algebra-1-asc-a1-2-c-linear-functions-tables-20-cards";
  answerButton.hidden = !keyed;
  if (!keyed) {
    keyPanel.hidden = true;
    return;
  }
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
  let src = "";
  try {
    src = slideFile(slide);
  } catch {
    src = "";
  }
  const slideKey = `${currentDeck ? currentDeck.id : ""}:${slide}:${step >= maxStep(slide) && maxStep(slide) > 0 ? "final" : "base"}`;
  if (image.dataset.slide !== slideKey) {
    image.dataset.slide = slideKey;
    image.src = src;
  }
  image.onerror = () => {
    image.alt = "This slide image was not included in the prepared deck files.";
  };
  image.alt = slide === openingSlide()
    ? `${currentDeck ? currentDeck.title : "Cover"} cover slide.`
    : `Card ${cardNumber(slide)}. Answers appear one at a time.`;
  renderActions();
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
  document.title = `${indicatorText(slide)} · ${currentDeck ? currentDeck.title : "STAAR Cards"}`;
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
  stopMedia();
  session.go(slide);
  step = nextStep;
  render();
  writeStorage();
  goAnnouncement("");
}

function deckMedia() {
  if (!currentDeck) return null;
  return mediaCues.decks[currentDeck.id] || null;
}

function stopMedia() {
  if (activeMedia) {
    activeMedia.pause();
    activeMedia.removeAttribute("src");
    activeMedia.load();
    activeMedia = null;
  }
  if (mediaLayer) {
    mediaLayer.replaceChildren();
    mediaLayer.hidden = true;
  }
}

function playSource(source, bbox) {
  if (!source || !mediaLayer) return;
  stopMedia();
  const video = /\.(mp4|webm|mov)$/i.test(source);
  const media = document.createElement(video ? "video" : "audio");
  media.className = "slide-media";
  media.src = assetUrl(source);
  media.controls = video;
  media.playsInline = true;
  media.autoplay = true;
  if (video && bbox && currentDeck) {
    const art = currentDeck.art || { width: 1100, height: 825 };
    media.style.left = `${(bbox.x / art.width) * 100}%`;
    media.style.top = `${(bbox.y / art.height) * 100}%`;
    media.style.width = `${(bbox.width / art.width) * 100}%`;
    media.style.height = `${(bbox.height / art.height) * 100}%`;
  } else if (video) {
    media.style.left = "8%";
    media.style.top = "12%";
    media.style.width = "84%";
    media.style.height = "76%";
  }
  mediaLayer.hidden = false;
  mediaLayer.append(media);
  activeMedia = media;
  media.play().catch(() => {
    if (mediaNote) {
      mediaNote.hidden = false;
      mediaNote.textContent = "The browser blocked media playback. Click the media again.";
    }
  });
  if (mediaNote) {
    mediaNote.hidden = true;
    mediaNote.textContent = "";
  }
}

function slideVideo() {
  const cues = deckMedia();
  if (!cues || !cues.slides) return null;
  return cues.slides[String(session.slide)] || null;
}

function mediaActionForSlide() {
  if (!currentDeck) return null;
  return (currentDeck.actions || []).find((action) => action.action === "media" && actionApplies(action, session.slide) && action.slide);
}

function playSlideVideo() {
  const source = slideVideo();
  if (!source) return false;
  const action = mediaActionForSlide();
  playSource(source, action && action.bbox);
  return true;
}

function playMasterAudio() {
  const cues = deckMedia();
  if (!cues || !cues.masterAudio) return false;
  playSource(cues.masterAudio);
  return true;
}

function stepHasMediaCall(stepIndex) {
  const record = slideRecord();
  const stepInfo = record && record.steps && record.steps[stepIndex];
  return Boolean(stepInfo && (stepInfo.targets || []).some((target) => target.presetClass === "mediacall"));
}

function randomize() {
  const result = session.randomSlide();
  stopAnimation();
  stopMedia();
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
  const cues = deckMedia();
  if (cues && cues.playAudioOnRandomize) playMasterAudio();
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
    if (stepHasMediaCall(index)) playSlideVideo();
    announce(`${stepText()}.`);
    return;
  }
  session.step(1);
  showSlide(session.slide, 0);
}

function retreat() {
  stopMedia();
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
  session.step(-1);
  showSlide(session.slide, maxStep(session.slide));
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
  if (event.target.closest(".hotspot, .slide-action")) return;
  advance();
});
document.querySelector("#prev").addEventListener("click", retreat);
document.querySelector("#next").addEventListener("click", advance);
document.querySelector("#cover").addEventListener("click", () => showSlide(openingSlide(), 0));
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
    showSlide(openingSlide(), 0);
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
  if (event.target.closest(".hotspot, .slide-action")) {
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

function actionApplies(action, slide) {
  if (!action) return false;
  if (action.scope === "master" || action.slide == null) return true;
  return Number(action.slide) === slide;
}

function placeAction(button, bbox, art) {
  const offSlide = bbox.x + bbox.width < 8 || bbox.y + bbox.height < 8 || bbox.x > art.width - 8 || bbox.y > art.height - 8;
  if (offSlide && button.classList.contains("media-action")) {
    button.style.left = "12px";
    button.style.top = "12px";
    button.style.width = "42px";
    button.style.height = "42px";
    button.textContent = "♪";
    return;
  }
  button.style.left = `${(bbox.x / art.width) * 100}%`;
  button.style.top = `${(bbox.y / art.height) * 100}%`;
  button.style.width = `${(bbox.width / art.width) * 100}%`;
  button.style.height = `${(bbox.height / art.height) * 100}%`;
}

function renderActions() {
  if (!actionsEl) return;
  actionsEl.replaceChildren();
  if (!currentDeck) return;
  const art = currentDeck.art || { width: 1100, height: 825 };
  const actions = Array.isArray(currentDeck.actions) ? currentDeck.actions : [];
  let randomButtons = 0;
  let soundButtons = 0;
  for (const action of actions) {
    if (!actionApplies(action, session.slide) || !action.bbox) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "slide-action";
    if (action.action === "randomSlide") {
      randomButtons += 1;
      button.classList.add("hotspot");
      button.setAttribute("aria-label", action.text || "Randomize Slides");
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        randomize();
      });
    } else if (action.url) {
      button.classList.add("link-action");
      button.setAttribute("aria-label", action.text || "Open link");
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        window.open(action.url, "_blank", "noopener,noreferrer");
      });
    } else if (action.action === "media") {
      if (!action.slide && soundButtons > 0) continue;
      button.classList.add("media-action");
      const cues = deckMedia();
      const source = action.slide && cues && cues.slides
        ? cues.slides[String(action.slide)]
        : cues && cues.masterAudio;
      button.dataset.media = source || "";
      button.setAttribute("aria-label", action.slide ? "Play video" : "Play sound");
      if (!action.slide) {
        soundButtons += 1;
        button.classList.add("slide-sound");
      }
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        if (action.slide) playSlideVideo();
        else playMasterAudio();
      });
    } else {
      continue;
    }
    placeAction(button, action.bbox, art);
    actionsEl.append(button);
  }
  const showFallback = randomButtons === 0 && Boolean(currentDeck.hotspot && currentDeck.macros && currentDeck.macros.randomSlide);
  hotspot.hidden = !showFallback;
}

function playMedia(action) {
  if (action && action.slide) playSlideVideo();
  else playMasterAudio();
}

async function loadDeckRecord(deckId) {
  const packed = await fetch(assetUrl(`decks/${deckId}.json`));
  if (packed.ok) return packed.json();
  const legacy = await fetch(assetUrl(`decks/${deckId}/deck.json`));
  if (!legacy.ok) return null;
  return legacy.json();
}

async function loadMediaCues() {
  if (mediaCues.loaded) return;
  try {
    const response = await fetch("media-cues.json");
    if (response.ok) mediaCues = await response.json();
  } catch {
    mediaCues = { decks: {} };
  }
  mediaCues.loaded = true;
}

export async function enterPresenter(deckId) {
  presenting = true;
  stopAnimation();
  stopMedia();
  revokeDeckUrls();
  await loadMediaCues();
  deckReady = false;
  if (mediaNote) {
    mediaNote.hidden = true;
    mediaNote.textContent = "";
  }
  const record = await loadDeckRecord(deckId);
  if (!record) {
    currentDeck = null;
    image.alt = "Slides for this deck are not loaded yet.";
    image.removeAttribute("src");
    indicator.textContent = "Slides not loaded";
    return;
  }
  currentDeck = record;
  if (currentDeck.packUrl || currentDeck.packFormat === "concat-webp-v1") {
    const packResponse = await fetch(assetUrl(currentDeck.packUrl || `decks/${deckId}.pack`));
    if (!packResponse.ok) {
      currentDeck = null;
      image.alt = "Slides for this deck are not loaded yet.";
      image.removeAttribute("src");
      indicator.textContent = "Slides not loaded";
      return;
    }
    packBuffer = await packResponse.arrayBuffer();
    if (currentDeck.packBytes && packBuffer.byteLength !== currentDeck.packBytes) {
      currentDeck = null;
      packBuffer = null;
      image.alt = "This deck pack did not match its recorded size.";
      image.removeAttribute("src");
      indicator.textContent = "Slides not loaded";
      return;
    }
  }
  deckReady = true;
  const hiddenSlides = hiddenSlideNumbers();
  session = createSession(Math.random, {
    slideCount: currentDeck.slideCount,
    excludeCover: !currentDeck.macros || currentDeck.macros.excludeCover !== false,
    hiddenSlides,
    randomSlidePool: currentDeck.macros && currentDeck.macros.randomSlidePool,
  });
  session.start();
  applyDeckChrome();
  session.go(openingSlide());
  step = 0;
  answerOpen = false;
  idleHidden = false;
  pinnedHidden = false;
  builtForSlide = 0;
  render();
  writeStorage();
  preload();
  showChromeFromActivity();
}

export function leavePresenter() {
  presenting = false;
  stopAnimation();
  stopMedia();
  revokeDeckUrls();
  answerOpen = false;
  idleHidden = false;
  window.clearTimeout(idleTimer);
  if (actionsEl) actionsEl.replaceChildren();
  if (mediaNote) {
    mediaNote.hidden = true;
    mediaNote.textContent = "";
  }
  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
}

const saved = readStorage();
if (saved) {
  session.importState(saved);
  session.go(1);
}
