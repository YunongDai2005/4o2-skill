// Load in p5.js. The app validates parameters before drawing.
const SDK_URL = "https://4o2.org/4o2.js";
const TASK = "Return one JSON object for an abstract drawing. Include palette (indigo, moss, ember or rain), integer foldSymmetry (4-12), integer waveCadence (1-6), strokeWeight (0.5-1.7), driftSpeed (0.3-1.4) and title (four English words, spaces only).";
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

let canvas, grain, chips = [], artwork, loadingSDK;
let currentChoice = 0, foldChoice = 0, keyboardChip = -1;
let status = "Local study";
let pending = false, retryAt = 0;
let reducedMotion;

// OpenProcessing supplies setup/draw. The standalone page uses native canvas.
const standalone = document.currentScript?.hasAttribute("data-standalone");
const area = () => Math.min(1040, document.documentElement.clientWidth);

function setup() {
  const w = area(), h = w < 560 ? 625 : 690;
  reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (standalone) {
    canvas = { elt: document.createElement("canvas") };
    document.body.append(canvas.elt);
    canvas.elt.width = w;
    canvas.elt.height = h;
    addEventListener("resize", windowResized);
  } else {
    pixelDensity(1);
    canvas = createCanvas(w, h);
    frameRate(30);
    if (reducedMotion) noLoop();
  }
  canvas.elt.tabIndex = 0;
  canvas.elt.addEventListener("click", chooseByPointer);
  canvas.elt.addEventListener("keydown", chooseByKeyboard);
  canvas.elt.addEventListener("blur", clearKeyboardFocus);
  grain = makeGrain();
  setArtwork(localStudy(), "Local study");
  if (standalone && !reducedMotion) {
    let tick = 0;
    function animate(t) {
      if (t - tick >= 1000 / 30) { draw(); tick = t; }
      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);
  }
}

function windowResized() {
  const w = area(), h = w < 560 ? 625 : 690;
  if (standalone) {
    canvas.elt.width = w;
    canvas.elt.height = h;
    draw();
  } else resizeCanvas(w,h);
}

function makeGrain() {
  const layer = document.createElement("canvas");
  layer.width = 220;
  layer.height = 170;
  const ctx = layer.getContext("2d");
  const img = ctx.createImageData(layer.width,layer.height);
  let seed = 1321;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const shade = seed & 256 ? 236 : 18;
    img.data[i] = img.data[i+1] = img.data[i+2] = shade;
    img.data[i+3] = (seed >>> 24) % 24;
  }
  ctx.putImageData(img,0,0);
  return layer;
}

function draw() {
  if (!artwork) return;
  const {width, height} = canvas.elt;
  const ctx = canvas.elt.getContext("2d");
  const narrow = width < 560, margin = narrow ? 20 : 48;
  const panelY = narrow ? 207 : 159, panelH = height - panelY - 82;
  ctx.fillStyle = "#f3ebdb";
  ctx.fillRect(0,0,width,height);
  function text(s, x, y, font="10px monospace", color="#594c41") {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(s,x,y,width - 2*margin);
  }
  text(navigator.onLine ? "ONLINE CHOICES GO TO 4O2" : "OFFLINE",margin,27);
  text("Tide × Origami",margin,narrow ? 69 : 82,(narrow ? 35 : 50)+"px Georgia","#242b2c");
  chips = [];
  function row(label,words,choice,x,y) {
    text(label,x,y+8);
    const available = narrow ? width - 40 : width / 2 - 52;
    const w = Math.min(100, (available-15)/4);
    words.forEach((word,i)=>{
      const active = choice===i, focused = keyboardChip===chips.length;
      const chip = {x:x+i*(w+5),y:y+16,w,h:29};
      chips.push(chip);
      ctx.save();
      ctx.fillStyle = active ? "#253b3d" : "#f3ebdb";
      ctx.strokeStyle = focused ? "#a54e32" : active ? "#253b3d" : "#a19685";
      ctx.lineWidth = focused ? 2 : .8;
      ctx.beginPath();
      ctx.roundRect(chip.x,chip.y,w,29,15);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      text(word,chip.x+w/2,chip.y+14.5,(w<70 ? 10 : 11)+"px monospace",active ? "#fff7e8" : "#343b3b");
      ctx.restore();
    });
  }
  row("CURRENT",currents,currentChoice,margin,narrow ? 90 : 102);
  row("FOLD",folds,foldChoice,narrow ? margin : width/2+3,narrow ? 146 : 102);
  drawRelief(ctx,margin,panelY,width-2*margin,panelH);
  text(artwork.title,margin,panelY+panelH+32,(narrow ? 22 : 29)+"px Georgia","#242b2c");
  text(status,margin,panelY+panelH+53);
  if (navigator.onLine) text("Multiple providers may receive both settings.",margin,panelY+panelH+69);
}

function drawRelief(ctx,x,y,w,h) {
  const tones = palettes[artwork.palette].map(hex=>hex.match(/\w\w/g).map(x=>parseInt(x,16)));
  const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t);
  const ink = (tone,alpha=255) => "rgba("+tone.join(",")+","+alpha/255+")";
  const {sin,cos,abs,pow,PI} = Math, TWO_PI=2*PI;
  const phase = reducedMotion ? 0 : performance.now() * .0004 * artwork.driftSpeed;
  ctx.save();
  ctx.translate(x,y);
  ctx.beginPath();
  ctx.rect(0,0,w,h);
  ctx.clip();
  for(let yy=0;yy<h;yy+=2){
    ctx.fillStyle=ink(mix(tones[0],tones[1],.35*sin(PI*yy/h)));
    ctx.fillRect(0,yy,w,2);
  }
  ctx.strokeStyle=ink(tones[2],42);
  ctx.lineWidth=.6;
  for(let line=0;line<28;line++){
    ctx.beginPath();
    for(let i=0;i<=80;i++){
      const u=i/80;
      const wave=sin(u*TWO_PI*artwork.waveCadence+line*.17-phase);
      ctx.lineTo(u*w,h*(-.03+line/27*1.08+wave*.085));
    }
    ctx.stroke();
  }
  ctx.translate(w/2,h*.49);
  const radius = Math.min(w * 0.38, h * 0.73);
  const form = (theta, r) => {
    const pleat = abs(sin(artwork.foldSymmetry * theta / 2));
    const lift = sin(theta * artwork.waveCadence + phase + r * 2);
    return [
      radius * r * cos(theta) * (0.82 + 0.22 * pleat + 0.07 * lift),
      radius * r * (0.46 * sin(theta) + (0.29 * pleat - 0.12) * sin(theta + 0.7) + 0.12 * lift),
    ];
  };
  for(let ring=48;ring>=1;ring--){
    const r=ring/48, accent=pow(sin(PI*r),1.7);
    ctx.fillStyle=ink(mix(tones[1],tones[2],accent*.85),29);
    ctx.strokeStyle=ink(mix(tones[2],tones[3],accent),ring%6===0 ? 159 : 84);
    ctx.lineWidth=artwork.strokeWeight*(ring%6===0 ? 1 : .55);
    ctx.beginPath();
    const steps=artwork.foldSymmetry*24;
    for(let i=0;i<steps;i++)ctx.lineTo(...form(i/steps*TWO_PI,r));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle=ink(tones[3],121);
  ctx.fillStyle=ink(tones[3]);
  ctx.lineWidth=.7;
  for(let i=0;i<artwork.foldSymmetry*2;i++){
    const angle=i*PI/artwork.foldSymmetry, outer=form(angle,1);
    ctx.beginPath();
    ctx.moveTo(...form(angle,.16));
    ctx.lineTo(...outer);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(...outer,1.2,0,TWO_PI);
    ctx.fill();
  }
  ctx.restore();
  ctx.drawImage(grain,x,y,w,h);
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
    `${artwork.title}. ${status}. Use arrows. Online, Enter can send both choices to multiple providers via 4O2.`);
  if (reducedMotion) standalone ? draw() : redraw();
}

function clearKeyboardFocus() {
  keyboardChip = -1;
  if (reducedMotion) standalone ? draw() : redraw();
}

function chooseByPointer(event) {
  const {width,height} = canvas.elt;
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
    canvas.elt.setAttribute("aria-label", `Choose ${[...currents, ...folds][keyboardChip]}. Online, Enter can send both choices to multiple providers via 4O2.`);
    if (reducedMotion) standalone ? draw() : redraw();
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
  const data = JSON.parse(result.outputText);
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
    const result = await sdk.ask(TASK, input, { signal: AbortSignal.timeout(15000) });
    setArtwork(readParameters(result), "Shared pool");
  } catch (error) {
    if (error?.status === 429) {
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

if (standalone) setup();
