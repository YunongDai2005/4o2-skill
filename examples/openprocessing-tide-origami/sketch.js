// Paste this file into a p5.js sketch on OpenProcessing.
// See examples/openprocessing-tide-origami/README.md. Use your own public taskId.
// Never share private management credentials, owner tokens or Run Keys.
// Block the SDK after p5 loads and change both chips to verify the local drawing fallback.
const TASK_ID = "YOUR_TASK_ID";
const APP_ID = ""; // Include the public app ID for web tasks from /register.
const SDK_URL = "https://4o2.org/v1/4o2.js";

// p5 binds these unused sensor listeners before setup(), even in restricted embeds.
const embeddingPolicy = document.permissionsPolicy ?? document.featurePolicy;
if (embeddingPolicy?.allowsFeature("accelerometer") === false && globalThis.p5) {
  p5.prototype._ondeviceorientation = null;
  p5.prototype._ondevicemotion = null;
}

const currents = ["tide", "moss", "ember", "rain"];
const folds = ["origami", "clockwork", "glass", "lantern"];
const palettes = {
  indigo: ["#101d32", "#24465a", "#6bb4bb", "#f2dfaf"],
  moss: ["#1b281f", "#394c39", "#94b681", "#efe1a7"],
  ember: ["#2c1c28", "#733846", "#db8262", "#ffe0a6"],
  rain: ["#182136", "#3e476a", "#8e9fc9", "#f5d1be"],
};
const foldTitles = ["Paper Wings", "Brass Teeth", "Sea Glass", "Lantern Light"];
const titlePattern = /^[A-Za-z]+( [A-Za-z]+){3}$/;

let canvas, grain, chips = [], artwork, ai, loadingSDK;
let currentChoice = 0, foldChoice = 0, keyboardChip = -1;
let status = "Local study";
let pending = false, retryAt = 0;
let reducedMotion;

function setup() {
  pixelDensity(1);
  canvas = createCanvas(artWidth(), artWidth() < 560 ? 625 : 690);
  canvas.elt.tabIndex = 0;
  canvas.elt.addEventListener("click", chooseByPointer);
  canvas.elt.addEventListener("keydown", chooseByKeyboard);
  canvas.elt.addEventListener("blur", clearKeyboardFocus);
  frameRate(30);
  reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) noLoop();
  grain = makeGrain();
  setArtwork(localStudy(), "Local study");
}

function artWidth() {
  return Math.min(1040, windowWidth);
}

function windowResized() {
  resizeCanvas(artWidth(), artWidth() < 560 ? 625 : 690);
}

function makeGrain() {
  const texture = createImage(220, 170);
  texture.loadPixels();
  let seed = 1321;
  for (let i = 0; i < texture.pixels.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const shade = seed & 256 ? 236 : 18;
    texture.pixels[i] = shade;
    texture.pixels[i + 1] = shade;
    texture.pixels[i + 2] = shade;
    texture.pixels[i + 3] = (seed >>> 24) % 24;
  }
  texture.updatePixels();
  return texture;
}

function draw() {
  if (!artwork) return;
  const narrow = width < 560;
  const margin = narrow ? 20 : 48;
  const panelY = narrow ? 207 : 159;
  const panelH = height - panelY - 82;
  background("#f3ebdb");
  noStroke();
  textAlign(LEFT, BASELINE);
  fill("#594c41");
  textFont("monospace");
  textSize(10);
  text("CHOOSE A CURRENT AND A FOLD", margin, 28);
  fill("#242b2c");
  textFont("Georgia");
  textSize(narrow ? 35 : 50);
  text("Tide × Origami", margin, narrow ? 69 : 82);

  chips = [];
  drawChoiceRow("Current", currents, currentChoice, margin, narrow ? 90 : 102, narrow);
  drawChoiceRow("Fold", folds, foldChoice, narrow ? margin : width / 2 + 3, narrow ? 146 : 102, narrow);

  drawRelief(margin, panelY, width - 2 * margin, panelH);
  noStroke();
  fill("#242b2c");
  textFont("Georgia");
  const titleSize = narrow ? 22 : 29;
  textSize(titleSize);
  textSize(titleSize * Math.min(1, (width - 2 * margin) / textWidth(artwork.title)));
  text(artwork.title, margin, panelY + panelH + 32);
  textFont("monospace");
  textSize(10);
  fill("#594c41");
  text(status, margin, panelY + panelH + 53);
}

function drawChoiceRow(label, words, selected, x, y, narrow) {
  noStroke();
  fill("#594c41");
  textFont("monospace");
  textSize(10);
  text(label.toUpperCase(), x, y + 8);
  const available = narrow ? width - 40 : width / 2 - 52;
  const chipWidth = Math.min(100, (available - 15) / words.length);
  for (const [index, word] of words.entries()) {
    const chip = { x: x + index * (chipWidth + 5), y: y + 16, w: chipWidth, h: 29 };
    const active = index === selected;
    const focused = keyboardChip === chips.length;
    chips.push(chip);
    fill(active ? "#253b3d" : "#f3ebdb");
    stroke(focused ? "#a54e32" : active ? "#253b3d" : "#a19685");
    strokeWeight(focused ? 2 : 0.8);
    rect(chip.x, chip.y, chip.w, chip.h, 15);
    noStroke();
    fill(active ? "#fff7e8" : "#343b3b");
    textAlign(CENTER, CENTER);
    textSize(chipWidth < 70 ? 10 : 11);
    text(word, chip.x + chip.w / 2, chip.y + chip.h / 2);
    textAlign(LEFT, BASELINE);
  }
}

function drawRelief(x, y, w, h) {
  const tones = palettes[artwork.palette].map(value => color(value));
  const phase = reducedMotion ? 0 : millis() * 0.0004 * artwork.driftSpeed;
  const context = drawingContext;
  context.save();
  context.beginPath();
  context.rect(x, y, w, h);
  context.clip();
  push();
  translate(x, y);
  noStroke();
  for (let yy = 0; yy < h; yy += 2) {
    fill(lerpColor(tones[0], tones[1], 0.35 * sin(PI * yy / h)));
    rect(0, yy, w, 2);
  }

  // Contour lines give the folded form a continuous field to sit in.
  noFill();
  stroke(withOpacity(tones[2], 42));
  strokeWeight(0.6);
  for (let line = 0; line < 28; line++) {
    beginShape();
    for (let i = 0; i <= 80; i++) {
      const u = i / 80;
      const wave = sin(u * TWO_PI * artwork.waveCadence + line * 0.17 - phase);
      vertex(u * w, h * (-0.03 + line / 27 * 1.08 + wave * 0.085));
    }
    endShape();
  }

  translate(w / 2, h * 0.49);
  const radius = Math.min(w * 0.38, h * 0.73);
  const form = (theta, r) => {
    const pleat = abs(sin(artwork.foldSymmetry * theta / 2));
    const lift = sin(theta * artwork.waveCadence + phase + r * 2);
    return [
      radius * r * cos(theta) * (0.82 + 0.22 * pleat + 0.07 * lift),
      radius * r * (0.46 * sin(theta) + (0.29 * pleat - 0.12) * sin(theta + 0.7) + 0.12 * lift),
    ];
  };

  // Ink-to-light bands follow the pleats. Straight creases join the layers.
  for (let ring = 48; ring >= 1; ring--) {
    const r = ring / 48;
    const accent = pow(sin(PI * r), 1.7);
    const band = lerpColor(tones[1], tones[2], accent * 0.85);
    fill(withOpacity(band, 29));
    stroke(withOpacity(lerpColor(tones[2], tones[3], accent), ring % 6 === 0 ? 159 : 84));
    strokeWeight(artwork.strokeWeight * (ring % 6 === 0 ? 1 : 0.55));
    beginShape();
    const steps = artwork.foldSymmetry * 24;
    for (let i = 0; i < steps; i++) vertex(...form(i / steps * TWO_PI, r));
    endShape(CLOSE);
  }
  stroke(withOpacity(tones[3], 121));
  strokeWeight(0.7);
  for (let i = 0; i < artwork.foldSymmetry * 2; i++) {
    const angle = i * PI / artwork.foldSymmetry;
    const inner = form(angle, 0.16);
    const outer = form(angle, 1);
    line(...inner, ...outer);
    noStroke();
    fill(tones[3]);
    circle(...outer, 2.4);
    stroke(withOpacity(tones[3], 121));
  }
  pop();
  image(grain, x, y, w, h);
  context.restore();
}

function withOpacity(ink, opacity) {
  return color(red(ink), green(ink), blue(ink), opacity);
}

function localStudy() {
  return {
    palette: Object.keys(palettes)[currentChoice],
    foldSymmetry: [7, 10, 5, 8][foldChoice],
    waveCadence: [3, 2, 4, 5][currentChoice],
    strokeWeight: [0.95, 0.75, 0.8, 0.7][foldChoice],
    driftSpeed: [0.8, 0.48, 1.2, 0.65][currentChoice],
    title: currents[currentChoice].replace(/^./, letter => letter.toUpperCase()) +
      " Beneath " + foldTitles[foldChoice],
  };
}

function setArtwork(next, note) {
  artwork = next;
  status = note;
  canvas.elt.setAttribute("aria-label",
    `Tide and Origami. Current ${currents[currentChoice]}, fold ${folds[foldChoice]}. ` +
    `${artwork.title}. ${status}. Use arrow keys to browse choices and Enter to choose.`);
  if (reducedMotion) redraw();
}

function clearKeyboardFocus() {
  keyboardChip = -1;
  if (reducedMotion) redraw();
}

function chooseByPointer(event) {
  const box = canvas.elt.getBoundingClientRect();
  const x = (event.clientX - box.left) * width / box.width;
  const y = (event.clientY - box.top) * height / box.height;
  const hit = chips.findIndex(chip =>
    x >= chip.x && x <= chip.x + chip.w && y >= chip.y && y <= chip.y + chip.h);
  if (hit >= 0) {
    clearKeyboardFocus();
    choose(hit);
  }
}

function chooseByKeyboard(event) {
  const directions = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 };
  if (Object.hasOwn(directions, event.key)) {
    event.preventDefault();
    keyboardChip = keyboardChip < 0 ? currentChoice : (keyboardChip + directions[event.key] + chips.length) % chips.length;
    canvas.elt.setAttribute("aria-label", `Choose ${[...currents, ...folds][keyboardChip]}. Press Enter to apply.`);
    if (reducedMotion) redraw();
  } else if ((event.key === "Enter" || event.key === " ") && keyboardChip >= 0) {
    event.preventDefault();
    choose(keyboardChip);
  }
}

function loadSDK() {
  if (globalThis.O4O2) return Promise.resolve(globalThis.O4O2);
  loadingSDK ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SDK_URL;
    const timer = setTimeout(() => {
      script.remove();
      reject(new Error("SDK timed out"));
    }, 5000);
    script.onload = () => {
      clearTimeout(timer);
      globalThis.O4O2 ? resolve(globalThis.O4O2) : reject(new Error("SDK unavailable"));
    };
    script.onerror = () => {
      clearTimeout(timer);
      script.remove();
      reject(new Error("SDK unavailable"));
    };
    document.head.append(script);
  }).catch(error => {
    loadingSDK = undefined;
    throw error;
  });
  return loadingSDK;
}

function readParameters(result) {
  const data = result.outputJson ?? JSON.parse(result.outputText);
  const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
  if (!data || typeof data !== "object" || !Object.hasOwn(palettes, data.palette) ||
      !Number.isInteger(data.foldSymmetry) || !inRange(data.foldSymmetry, 4, 12) ||
      !Number.isInteger(data.waveCadence) || !inRange(data.waveCadence, 1, 6) ||
      !inRange(data.strokeWeight, 0.5, 1.7) || !inRange(data.driftSpeed, 0.3, 1.4) ||
      typeof data.title !== "string" || data.title.length > 40 || !titlePattern.test(data.title)) {
    throw new Error("Invalid drawing parameters");
  }
  return data;
}

async function choose(index) {
  if (pending) return;
  if (index < currents.length) currentChoice = index;
  else foldChoice = index - currents.length;
  const local = localStudy();
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(TASK_ID)) {
    setArtwork(local, "Local study");
    return;
  }
  if (Date.now() < retryAt) {
    setArtwork(local, "fallback · 429 · Pool busy");
    return;
  }
  if (navigator.onLine === false) {
    setArtwork(local, "fallback · Offline");
    return;
  }

  pending = true;
  setArtwork(local, "Asking 4O2…");
  const input = JSON.stringify({ current: currents[currentChoice], fold: folds[foldChoice] });
  try {
    const sdk = await loadSDK();
    ai ??= APP_ID ? sdk.connect({ appId: APP_ID, taskId: TASK_ID }) : sdk.connect(TASK_ID);
    const result = await ai.run(input, {
      silent: true,
      autoAuthorize: false,
      maxTokens: 512,
      signal: AbortSignal.timeout(25000),
    });
    if (result.neutralFallback || result.source === "fallback") {
      setArtwork(local, "fallback · Local study");
      return;
    }
    setArtwork(readParameters(result), result.source ?? "shared-pool");
  } catch (error) {
    if (error?.code === "trial_cap_exhausted") {
      setArtwork(local, "fallback · 429 · Trial limit reached");
    } else if (error?.status === 429) {
      retryAt = Date.now() + 1000 * (error.retryAfterSeconds ?? 60);
      setArtwork(local, "fallback · 429 · Pool busy");
    } else if (error?.status === 413) {
      setArtwork(local, "fallback · 413 · Input too large");
    } else {
      setArtwork(local, "fallback · Local study");
    }
  } finally {
    pending = false;
  }
}
