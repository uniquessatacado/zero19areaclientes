// GERADO por scripts/sync-studio-core.mjs a partir do NovoVenduss (src/lib/zero19Studio.ts + zero19StudioRender.ts). Não edite aqui.
// ../novo venduss/src/lib/zero19Studio.ts
var KIND_LABEL = { CAMISETA: "Camiseta", BERMUDA: "Bermuda", MOLETOM: "Moletom", OUTRA: "Outra pe\xE7a" };
var uuid = () => globalThis.crypto && "randomUUID" in globalThis.crypto ? globalThis.crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
  const r = Math.random() * 16 | 0;
  return (c === "x" ? r : r & 3 | 8).toString(16);
});
var newId = uuid;
var shirtFront = [
  { view_code: "FRONT", name: "Peito esquerdo", x_cm: 14.2, y_cm: 3, sample_width_cm: 9 },
  { view_code: "FRONT", name: "Peito direito", x_cm: -14.2, y_cm: 3, sample_width_cm: 9 },
  { view_code: "FRONT", name: "Centro do peito", x_cm: 0, y_cm: 6.5, sample_width_cm: 10 },
  { view_code: "FRONT", name: "Frente grande", x_cm: 0, y_cm: 17, sample_width_cm: 25 }
];
var shirtBack = [
  { view_code: "BACK", name: "Nuca", x_cm: 0, y_cm: 4.5, sample_width_cm: 7 },
  { view_code: "BACK", name: "Costas em cima", x_cm: 0, y_cm: 16, sample_width_cm: 28 },
  { view_code: "BACK", name: "Costas grande", x_cm: 0, y_cm: 24, sample_width_cm: 30 }
];
var KIND_SEEDS = {
  CAMISETA: {
    views: [{ code: "FRONT", label: "Frente", ref_label: "Meio da gola" }, { code: "BACK", label: "Costas", ref_label: "Meio da gola" }],
    positions: [...shirtFront, ...shirtBack],
    measureHint: { FRONT: "largura do peito: de uma axila \xE0 outra", BACK: "largura das costas: de uma axila \xE0 outra" }
  },
  BERMUDA: {
    views: [{ code: "FRONT", label: "Frente", ref_label: "Meio do c\xF3s" }, { code: "BACK", label: "Costas", ref_label: "Meio do c\xF3s" }],
    positions: [
      { view_code: "FRONT", name: "Perna esquerda", x_cm: 13, y_cm: 28, sample_width_cm: 8 },
      { view_code: "FRONT", name: "Perna direita", x_cm: -13, y_cm: 28, sample_width_cm: 8 },
      { view_code: "BACK", name: "C\xF3s atr\xE1s", x_cm: 0, y_cm: 5, sample_width_cm: 10 },
      { view_code: "BACK", name: "Perna esquerda (atr\xE1s)", x_cm: -13, y_cm: 28, sample_width_cm: 8 },
      { view_code: "BACK", name: "Perna direita (atr\xE1s)", x_cm: 13, y_cm: 28, sample_width_cm: 8 }
    ],
    measureHint: { FRONT: "largura da cintura: de uma ponta do c\xF3s \xE0 outra", BACK: "largura da cintura: de uma ponta do c\xF3s \xE0 outra" }
  },
  MOLETOM: {
    views: [
      { code: "FRONT", label: "Frente", ref_label: "Meio da gola" },
      { code: "BACK", label: "Costas", ref_label: "Meio da gola" },
      { code: "SLEEVE_L", label: "Manga esquerda", ref_label: "Costura do ombro" },
      { code: "SLEEVE_R", label: "Manga direita", ref_label: "Costura do ombro" }
    ],
    positions: [
      ...shirtFront,
      ...shirtBack,
      { view_code: "SLEEVE_L", name: "Manga esquerda \xB7 em cima", x_cm: 0, y_cm: 9, sample_width_cm: 7 },
      { view_code: "SLEEVE_R", name: "Manga direita \xB7 em cima", x_cm: 0, y_cm: 9, sample_width_cm: 7 }
    ],
    measureHint: { FRONT: "largura do peito: de uma axila \xE0 outra", BACK: "largura das costas: de uma axila \xE0 outra", SLEEVE_L: "largura da manga perto do ombro", SLEEVE_R: "largura da manga perto do ombro" }
  },
  OUTRA: {
    views: [{ code: "FRONT", label: "Frente", ref_label: "Ponto de refer\xEAncia" }, { code: "BACK", label: "Costas", ref_label: "Ponto de refer\xEAncia" }],
    positions: [
      { view_code: "FRONT", name: "Centro da frente", x_cm: 0, y_cm: 15, sample_width_cm: 20 },
      { view_code: "BACK", name: "Centro das costas", x_cm: 0, y_cm: 15, sample_width_cm: 25 }
    ],
    measureHint: { FRONT: "uma largura que voc\xEA conhece na pe\xE7a", BACK: "uma largura que voc\xEA conhece na pe\xE7a" }
  }
};
var MOCKUP_STANDARD = {
  CAMISETA: {
    width: 1600,
    height: 2e3,
    cm: 52,
    noun: "uma camiseta",
    views: {
      FRONT: { a: { x: 188 / 793, y: 400 / 992 }, b: { x: 610 / 793, y: 400 / 992 }, ref: { x: 403 / 793, y: 193 / 992 }, molde: "/zero19/molde/camiseta-frente.png" },
      BACK: { a: { x: 169 / 793, y: 400 / 992 }, b: { x: 591 / 793, y: 400 / 992 }, ref: { x: 396 / 793, y: 107 / 992 }, molde: "/zero19/molde/camiseta-costas.png" }
    },
    layout: [
      "Imagem em p\xE9 de 1600 \xD7 2000 pixels (propor\xE7\xE3o 4:5).",
      "Pe\xE7a centralizada na largura, reta, de frente, mangas abertas iguais dos dois lados.",
      "Alto da gola a 8% da altura (160 px do topo) e barra de baixo a 92% (1840 px do topo).",
      "Mangas at\xE9 4% de cada lateral (cerca de 65 px da borda).",
      "De uma axila \xE0 outra: 53% da largura (cerca de 850 px)."
    ]
  }
};
function standardFor(kind, view, photo) {
  const standard = MOCKUP_STANDARD[kind], guide = standard?.views[view];
  if (!standard || !guide || !photo.width || !photo.height) return null;
  return Math.abs(photo.width / photo.height / (standard.width / standard.height) - 1) <= 0.02 ? { standard, guide } : null;
}
function standardCalib(kind, view, photo) {
  const found = standardFor(kind, view, photo);
  if (!found) return null;
  const { standard, guide } = found, at = (point) => ({ x: Math.round(point.x * photo.width * 10) / 10, y: Math.round(point.y * photo.height * 10) / 10 });
  const calib = { a: at(guide.a), b: at(guide.b), cm: standard.cm }, ref = at(guide.ref), ppc = pxPerCm(calib);
  return ppc ? { ...photo, px_per_cm: Math.round(ppc * 1e4) / 1e4, ref_x: ref.x, ref_y: ref.y, calib } : null;
}
var MOCKUP_FABRICS = [
  { id: "ALGODAO", label: "100% algod\xE3o", texture: "malha de algod\xE3o penteado 100%, toque macio, trama fina e discreta, superf\xEDcie fosca, caimento natural" },
  { id: "PV", label: "Malha PV (com viscose)", texture: "malha PV (poli\xE9ster com viscose), toque frio e liso, leve brilho acetinado, caimento fluido e um pouco mais pesado" },
  { id: "DRYFIT", label: "Dry fit", texture: "tecido dry fit esportivo de poli\xE9ster, textura discreta de microfuros tipo gr\xE3o de arroz, leve brilho t\xE9cnico" },
  { id: "POLIAMIDA", label: "Poliamida", texture: "poliamida com elastano, superf\xEDcie lisa e sedosa, brilho suave, caimento justo e el\xE1stico" },
  { id: "SUEDINE", label: "Suedine", texture: "suedine (malha de algod\xE3o com toque aveludado tipo pele de p\xEAssego), superf\xEDcie bem fosca e macia" },
  { id: "POLIESTER", label: "Poli\xE9ster", texture: "malha 100% poli\xE9ster lisa, superf\xEDcie uniforme com leve brilho" }
];
var MOCKUP_FITS = {
  CAMISETA: [
    { id: "REGULAR", label: "Camiseta regular (normal)", ai: "uma camiseta de corte regular", note: "corte regular tradicional, gola careca canelada, manga curta" },
    { id: "OVERSIZE", label: "Camiseta oversize", ai: "uma camiseta oversize", note: "corte oversize: corpo e mangas mais largos e um pouco mais compridos, ombro ca\xEDdo, gola careca canelada; a gola fica no MESMO lugar e do MESMO tamanho do molde" }
  ],
  BERMUDA: [{ id: "BERMUDA", label: "Bermuda", ai: "uma bermuda", note: "bermuda com c\xF3s e cord\xE3o, pernas retas at\xE9 o joelho" }],
  MOLETOM: [
    { id: "CAPUZ", label: "Moletom com capuz", ai: "um moletom com capuz", note: "moletom com capuz, bolso canguru, punhos e barra canelados" },
    { id: "CARECA", label: "Moletom careca", ai: "um moletom gola careca", note: "moletom gola careca canelada, punhos e barra canelados" }
  ],
  OUTRA: [{ id: "OUTRA", label: "Outra pe\xE7a", ai: "a pe\xE7a", note: "a pe\xE7a como no produto" }]
};
var MOCKUP_BACKGROUND = "transparente (PNG); se a IA n\xE3o conseguir, branco liso puro (#FFFFFF), sem sombra e sem textura (o sistema tira esse fundo sozinho ao subir)";
function mockupPrompt(input) {
  const standard = MOCKUP_STANDARD[input.kind];
  const fit = MOCKUP_FITS[input.kind].find((item) => item.id === input.choice.fit) || MOCKUP_FITS[input.kind][0];
  const fabric = MOCKUP_FABRICS.find((item) => item.id === input.choice.fabric) || MOCKUP_FABRICS[0];
  const color = input.choice.color.trim() || "a cor do produto";
  const views = input.views.map((view) => view.toUpperCase());
  return [
    `Preciso de ${views.length === 1 ? "1 imagem" : `${views.length} imagens separadas`} de mockup fotogr\xE1fico realista (${views.join(" e ")}) de ${fit.ai} na cor ${color}, tecido ${fabric.texture}. Pe\xE7a lisa: sem estampa, sem logo e sem etiqueta \xE0 mostra. Produto: ${input.productName.trim()}.`,
    `Modelo: ${fit.note}.`,
    `Use ${views.length === 1 ? "a imagem anexada" : "as imagens anexadas"} como MOLDE (${views.map((view) => {
      const name = view.toLowerCase(), of = /^costas\b/.test(name) ? `das ${name}` : `da ${name}`;
      return `molde ${of} para a imagem ${of}`;
    }).join(", ")}) e siga exatamente: mesma posi\xE7\xE3o, mesma escala, mesmo \xE2ngulo e o mesmo enquadramento. A gola fica no mesmo lugar e do mesmo tamanho do molde, com a mesma dist\xE2ncia at\xE9 o topo, at\xE9 embaixo e at\xE9 as duas laterais. Mude s\xF3 a cor, o tecido e o corte pedidos.`,
    "Medidas de cada imagem (iguais ao molde):",
    ...(standard ? standard.layout : ["Imagem em p\xE9, pe\xE7a centralizada, reta e de frente, com a mesma dist\xE2ncia das bordas do molde."]).map((line) => `- ${line}`),
    `- Fundo ${MOCKUP_BACKGROUND.replace(" (o sistema tira esse fundo sozinho ao subir)", "")}.`,
    "Luz suave de est\xFAdio, frontal e por igual, sem sombra dura; cor real do tecido e textura do tecido vis\xEDvel de perto. Costuras retas, sem amassados fortes, sem cabide, sem pessoa e sem nenhum objeto.",
    "Entregue cada vista como uma imagem separada."
  ].join("\n");
}
var measureHint = (kind, view) => KIND_SEEDS[kind]?.measureHint[view] || "uma largura que voc\xEA conhece na pe\xE7a";
function refHint(refLabel, view) {
  const label = refLabel.trim().toLowerCase();
  if (/gola/.test(label)) return view === "BACK" ? "no meio da gola, na parte de baixo da gola (logo abaixo da nuca)" : "no meio da gola, na parte de baixo da gola (onde a gola encosta no peito)";
  if (/c[oó]s/.test(label)) return "no meio do c\xF3s, na parte de baixo do c\xF3s";
  if (/ombro/.test(label)) return "na costura do ombro, no meio da manga";
  return `no ${label}`;
}
function newModel(kind) {
  const seed = KIND_SEEDS[kind];
  return {
    id: uuid(),
    name: "",
    kind,
    active: false,
    views: seed.views.map((view, index) => ({ ...view, sort: index + 1 })),
    colors: [],
    photos: [],
    positions: seed.positions.map((position, index) => ({ ...position, id: uuid(), sort: index + 1 }))
  };
}
var EXTRA_VIEWS = [
  { code: "FRONT", label: "Frente", ref_label: "Meio da gola" },
  { code: "BACK", label: "Costas", ref_label: "Meio da gola" },
  { code: "SLEEVE_L", label: "Manga esquerda", ref_label: "Costura do ombro" },
  { code: "SLEEVE_R", label: "Manga direita", ref_label: "Costura do ombro" },
  { code: "SIDE_L", label: "Lateral esquerda", ref_label: "Ponto de refer\xEAncia" },
  { code: "SIDE_R", label: "Lateral direita", ref_label: "Ponto de refer\xEAncia" }
];
function wearerSide(view, xCm) {
  if (Math.abs(xCm) < 0.25) return "no meio";
  const imageRight = xCm > 0;
  if (view === "FRONT") return imageRight ? "lado esquerdo de quem veste" : "lado direito de quem veste";
  if (view === "BACK") return imageRight ? "lado direito de quem veste" : "lado esquerdo de quem veste";
  return imageRight ? "para a direita na foto" : "para a esquerda na foto";
}
var distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function pxPerCm(calib) {
  const cm = Number(calib.cm);
  if (!(cm > 0)) return null;
  const value = distance(calib.a, calib.b) / cm;
  return value >= 1 && value <= 400 ? value : null;
}
var isCalibrated = (photo) => !!photo && Number(photo.px_per_cm) > 0 && photo.ref_x !== null && photo.ref_y !== null && Number.isFinite(Number(photo.ref_x)) && Number.isFinite(Number(photo.ref_y));
function cmToPx(photo, xCm, yCm) {
  const ppc = Number(photo.px_per_cm);
  return { x: Number(photo.ref_x) + xCm * ppc, y: Number(photo.ref_y) + yCm * ppc };
}
function pxToCm(photo, point) {
  const ppc = Number(photo.px_per_cm);
  return { x: (point.x - Number(photo.ref_x)) / ppc, y: (point.y - Number(photo.ref_y)) / ppc };
}
function printRect(photo, xCm, yCm, widthCm, heightCm) {
  const ppc = Number(photo.px_per_cm), center = cmToPx(photo, xCm, yCm), width = widthCm * ppc, height = heightCm * ppc;
  return { x: center.x - width / 2, y: center.y - height / 2, width, height, cx: center.x, cy: center.y };
}
var roundCm = (value) => Math.round(value * 10) / 10;
var formatCm = (value) => `${roundCm(Math.abs(value)).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} cm`;
var heightFromWidth = (widthCm, ratio) => ratio > 0 ? Math.round(widthCm / ratio * 100) / 100 : 0;
var widthFromHeight = (heightCm, ratio) => ratio > 0 ? Math.round(heightCm * ratio * 100) / 100 : 0;
function photoFor(model, colorId, view) {
  const own = colorId ? model.photos.find((photo) => photo.view_code === view && photo.color_id === colorId) : null;
  if (own && isCalibrated(own)) return { photo: own, tint: false };
  const base = model.photos.find((photo) => photo.view_code === view && !photo.color_id);
  if (base && isCalibrated(base)) return { photo: base, tint: true };
  return null;
}
function editorPhoto(model, view) {
  const base = model.photos.find((photo) => photo.view_code === view && !photo.color_id && isCalibrated(photo));
  if (base) return base;
  for (const color of model.colors) {
    const own = model.photos.find((photo) => photo.view_code === view && photo.color_id === color.id && isCalibrated(photo));
    if (own) return own;
  }
  return null;
}
function modelProblem(model) {
  if (!model.name.trim()) return "D\xEA um nome \xE0 pe\xE7a.";
  const color = model.colors[0];
  if (!color || color.product?.active === false) return "O produto est\xE1 desativado em Meus produtos.";
  for (const view of model.views) if (!photoFor(model, color.id, view.code)) return `Falta o mockup com a medida marcada na vista ${view.label}.`;
  return "";
}
function guessKind(name) {
  const text = String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  return /BERMUDA|SHORT/.test(text) ? "BERMUDA" : /MOLETOM|BLUSA|CASACO|JAQUETA/.test(text) ? "MOLETOM" : /CAMIS|REGATA|BLUSINHA|BABY ?LOOK/.test(text) ? "CAMISETA" : "OUTRA";
}
var NAMED = [
  [/AZUL MARINHO|MARINHO/, "#1B2A4A"],
  [/AZUL BEB|AZUL CLARO/, "#9CC9EA"],
  [/AZUL ROYAL|ROYAL/, "#2448B5"],
  [/AZUL/, "#2F5DA8"],
  [/VERDE MILITAR|MILITAR/, "#4B5A3A"],
  [/VERDE BANDEIRA|BANDEIRA/, "#13834A"],
  [/VERDE/, "#2E8B57"],
  [/PRET/, "#1A1A1A"],
  [/BRANC|OFF ?WHITE/, "#F4F4F2"],
  [/CINZA ESCURO|CHUMBO|GRAFITE/, "#4A4D52"],
  [/CINZA|MESCLA/, "#A3A6AA"],
  [/VERMELH/, "#C62828"],
  [/VINHO|BORDO/, "#6E1E2C"],
  [/ROSA BEB|ROSA CLARO/, "#F4C2CF"],
  [/PINK|ROSA/, "#E2669A"],
  [/AMAREL/, "#F2C230"],
  [/LARANJA CLARO/, "#F7A35C"],
  [/LARANJA/, "#EE7A1E"],
  [/ROX|LILAS|LILÁS/, "#6B3FA0"],
  [/MARROM|CAF[EÉ]/, "#6B4A33"],
  [/BEGE|AREIA|NUDE|CREME/, "#D9C3A0"]
];
function guessHex(name) {
  const text = String(name || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
  return NAMED.find(([pattern]) => pattern.test(text))?.[1] || "#9E9E9E";
}
var validHex = (value) => /^#[0-9A-Fa-f]{6}$/.test(value);
var parseCm = (value) => {
  const n = Number(String(value || "").trim().replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};
var cmText = (value) => Number.isFinite(value) ? String(roundCm(value)).replace(".", ",") : "";
var SIZE_ORDER = ["RN", "PP", "P", "M", "G", "GG", "XG", "XGG", "EG", "EGG", "G1", "G2", "G3", "G4", "G5", "U", "UNICO", "\xDANICO"];
function sizeRank(size) {
  const text = String(size || "").trim().toUpperCase();
  const index = SIZE_ORDER.indexOf(text);
  if (index >= 0) return index;
  const number = Number(text.replace(/\D/g, ""));
  if (/^\d+$/.test(text)) return 100 + number;
  return 500;
}
var sortSizes = (list, pick) => [...list].sort((a, b) => sizeRank(pick(a)) - sizeRank(pick(b)) || pick(a).localeCompare(pick(b), "pt-BR"));

// ../novo venduss/src/lib/zero19StudioRender.ts
var images = /* @__PURE__ */ new Map();
function loadStudioImage(url) {
  const cached = images.get(url);
  if (cached) return cached;
  const promise = new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => {
      images.delete(url);
      reject(new Error("N\xE3o foi poss\xEDvel carregar a imagem."));
    };
    image.src = url;
  });
  images.set(url, promise);
  return promise;
}
var hexRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
};
var lum = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
var bases = [];
function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}
async function baseLayer(photo, tintHex, width, height) {
  const key = `${photo.url}|${width}|${tintHex || ""}`;
  const hit = bases.find((item) => item.key === key);
  if (hit) return hit;
  const image = await loadStudioImage(photo.url);
  const canvas = makeCanvas(width, height), ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height), px = data.data, light = new Float32Array(width * height);
  let sum = 0, count = 0;
  for (let i = 0, p = 0; i < px.length; i += 4, p++) {
    const value = lum(px[i], px[i + 1], px[i + 2]);
    light[p] = value;
    if (px[i + 3] > 128) {
      sum += value;
      count++;
    }
  }
  if (tintHex) {
    const [r, g, b] = hexRgb(tintHex), mean = count ? sum / count : 0.85;
    const strength = 0.75 + 0.35 * (1 - lum(r, g, b));
    for (let i = 0, p = 0; i < px.length; i += 4, p++) {
      if (!px[i + 3]) continue;
      const delta = (light[p] - mean) * 255 * strength;
      px[i] = Math.max(0, Math.min(255, r + delta));
      px[i + 1] = Math.max(0, Math.min(255, g + delta));
      px[i + 2] = Math.max(0, Math.min(255, b + delta));
      light[p] = lum(px[i], px[i + 1], px[i + 2]);
    }
  }
  const base = { key, data, light };
  bases.unshift(base);
  if (bases.length > 8) bases.pop();
  return base;
}
async function renderStudioScene(canvas, scene, maxSize = 1400) {
  const { photo } = scene;
  const scale = Math.min(1, maxSize / Math.max(photo.width, photo.height));
  const width = Math.max(1, Math.round(photo.width * scale)), height = Math.max(1, Math.round(photo.height * scale));
  const base = await baseLayer(photo, scene.tintHex, width, height);
  const out = new ImageData(new Uint8ClampedArray(base.data.data), width, height), px = out.data;
  const failed = [];
  const art = makeCanvas(width, height), actx = art.getContext("2d", { willReadFrequently: true });
  actx.imageSmoothingQuality = "high";
  for (const layer of scene.layers) {
    let image;
    try {
      image = await loadStudioImage(layer.url);
    } catch {
      failed.push(layer.url);
      continue;
    }
    const rect = printRect(photo, layer.xCm, layer.yCm, layer.widthCm, layer.heightCm);
    const x0 = Math.max(0, Math.floor(rect.x * scale)), y0 = Math.max(0, Math.floor(rect.y * scale));
    const x1 = Math.min(width, Math.ceil((rect.x + rect.width) * scale)), y1 = Math.min(height, Math.ceil((rect.y + rect.height) * scale));
    if (x1 <= x0 || y1 <= y0) continue;
    actx.clearRect(0, 0, width, height);
    actx.drawImage(image, rect.x * scale, rect.y * scale, rect.width * scale, rect.height * scale);
    const w = x1 - x0, region = actx.getImageData(x0, y0, w, y1 - y0).data;
    let sum = 0, count = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const p = y * width + x, a = region[((y - y0) * w + (x - x0)) * 4 + 3];
      if (a > 16 && base.data.data[p * 4 + 3] > 128) {
        sum += base.light[p];
        count++;
      }
    }
    const mean = count ? sum / count : 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const r = ((y - y0) * w + (x - x0)) * 4, p = y * width + x, o = p * 4;
      const garmentAlpha = base.data.data[o + 3] / 255;
      const alpha = region[r + 3] / 255 * garmentAlpha;
      if (alpha <= 0) continue;
      const shade = mean > 0.02 ? Math.max(0.62, Math.min(1.12, 1 + (base.light[p] / mean - 1) * 0.85)) : 1;
      for (let c = 0; c < 3; c++) px[o + c] = px[o + c] * (1 - alpha) + Math.min(255, region[r + c] * shade) * alpha;
      px[o + 3] = Math.max(px[o + 3], Math.round(alpha * 255));
    }
  }
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").putImageData(out, 0, 0);
  return { width, height, scale, failed };
}
async function renderStudioBlob(scene, maxSize = 900, type = "image/webp") {
  const canvas = makeCanvas(1, 1);
  await renderStudioScene(canvas, scene, maxSize);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("N\xE3o foi poss\xEDvel gerar a imagem.")), type, 0.88));
}
async function photoInfo(url) {
  const image = await loadStudioImage(url);
  const size = 200, canvas = makeCanvas(size, Math.max(1, Math.round(image.naturalHeight / image.naturalWidth * size)));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let transparent = 0, total = 0, sum = 0, count = 0;
  for (let i = 0; i < px.length; i += 4) {
    total++;
    if (px[i + 3] < 16) transparent++;
    else if (px[i + 3] > 128) {
      sum += lum(px[i], px[i + 1], px[i + 2]);
      count++;
    }
  }
  return { transparentShare: transparent / total, meanLight: count ? sum / count : 0 };
}
export {
  EXTRA_VIEWS,
  KIND_LABEL,
  KIND_SEEDS,
  MOCKUP_BACKGROUND,
  MOCKUP_FABRICS,
  MOCKUP_FITS,
  MOCKUP_STANDARD,
  cmText,
  cmToPx,
  distance,
  editorPhoto,
  formatCm,
  guessHex,
  guessKind,
  heightFromWidth,
  isCalibrated,
  loadStudioImage,
  measureHint,
  mockupPrompt,
  modelProblem,
  newId,
  newModel,
  parseCm,
  photoFor,
  photoInfo,
  printRect,
  pxPerCm,
  pxToCm,
  refHint,
  renderStudioBlob,
  renderStudioScene,
  roundCm,
  sizeRank,
  sortSizes,
  standardCalib,
  standardFor,
  validHex,
  wearerSide,
  widthFromHeight
};
