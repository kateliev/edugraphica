/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Human anatomy — the body diagram (front, back, side; skin, muscles, skeleton) and where every
// part sits on it. Diagram units: viewBox 0 0 200 440, the figure standing in the anatomical
// position (palms forward); the side view faces right.
// Words for the parts are in i18n/<lang>/parts.json; quiz answers (English) are here.

export const VIEWS = ['front', 'back', 'side'];

// level: 1 easy (basic parts), 2 medium (more detailed parts), 3 hard (bones, muscles, organs).
// at: marker per view [x, y]; a part is shown only in the views it has.
// answers: accepted English answers besides the English name (lower case).
// layer: the picture the part is best seen on (default skin); the quiz and the word list switch to it.
export const PARTS = [
  // ── level 1 ──
  { id: 'head', level: 1, at: { front: [82, 28], back: [86, 34], side: [102, 16] } },
  { id: 'hair', level: 1, at: { front: [100, 13], back: [100, 22], side: [82, 24] } },
  { id: 'face', level: 1, at: { front: [90, 55] } },
  { id: 'eye', level: 1, at: { front: [108, 43], side: [115, 42] }, answers: ['eyes'] },
  { id: 'ear', level: 1, at: { front: [121, 45], back: [79, 45], side: [92, 45] }, answers: ['ears'] },
  { id: 'nose', level: 1, at: { front: [100, 53], side: [125, 52] } },
  { id: 'mouth', level: 1, at: { front: [100, 61], side: [120, 61] } },
  { id: 'neck', level: 1, at: { front: [106, 76], back: [100, 74], side: [99, 77] } },
  { id: 'shoulder', level: 1, at: { front: [143, 94], back: [56, 95], side: [92, 99] }, answers: ['shoulders'] },
  { id: 'arm', level: 1, at: { front: [151, 128], back: [51, 128], side: [95, 140] }, answers: ['arms'] },
  { id: 'elbow', level: 1, at: { front: [157, 160], back: [43, 160], side: [97, 174] }, answers: ['elbows'] },
  { id: 'hand', level: 1, at: { front: [175, 238], back: [24, 238], side: [119, 237] }, answers: ['hands'] },
  { id: 'finger', level: 1, at: { front: [180, 255] }, answers: ['fingers'] },
  { id: 'chest', level: 1, at: { front: [120, 112], side: [118, 118] } },
  { id: 'belly', level: 1, at: { front: [110, 166], side: [120, 165] }, answers: ['stomach', 'tummy', 'abdomen'] },
  { id: 'back', level: 1, at: { back: [114, 135], side: [72, 135] } },
  { id: 'hip', level: 1, at: { front: [134, 197], back: [64, 197] }, answers: ['hips'] },
  { id: 'leg', level: 1, at: { front: [118, 262], back: [81, 262], side: [100, 262] }, answers: ['legs'] },
  { id: 'knee', level: 1, at: { front: [118, 306], side: [115, 306] }, answers: ['knees'] },
  { id: 'foot', level: 1, at: { front: [124, 414], side: [110, 415] }, answers: ['feet'] },
  { id: 'toe', level: 1, at: { front: [132, 421], side: [124, 421] }, answers: ['toes'] },

  // ── level 2 ──
  { id: 'forehead', level: 2, at: { front: [100, 30], side: [119, 30] } },
  { id: 'temple', level: 2, at: { front: [117, 37], side: [108, 38] }, answers: ['temples'] },
  { id: 'eyebrow', level: 2, at: { front: [91, 39] }, answers: ['eyebrows', 'brow', 'brows'] },
  { id: 'cheek', level: 2, at: { front: [110, 55], side: [110, 55] }, answers: ['cheeks'] },
  { id: 'chin', level: 2, at: { front: [100, 69], side: [119, 69] } },
  { id: 'jaw', level: 2, at: { front: [86, 63], side: [104, 64] }, answers: ['jaws'] },
  { id: 'lip', level: 2, at: { front: [105, 61], side: [121, 59] }, answers: ['lips'] },
  { id: 'throat', level: 2, at: { front: [97, 80], side: [108, 77] } },
  { id: 'armpit', level: 2, at: { front: [136, 117] }, answers: ['armpits', 'underarm'] },
  { id: 'forearm', level: 2, at: { front: [165, 188], back: [35, 188], side: [102, 198] }, answers: ['forearms'] },
  { id: 'wrist', level: 2, at: { front: [168, 215], back: [28, 216], side: [112, 219] }, answers: ['wrists'] },
  { id: 'palm', level: 2, at: { front: [172, 232] }, answers: ['palms'] },
  { id: 'thumb', level: 2, at: { front: [186, 241] }, answers: ['thumbs'] },
  { id: 'waist', level: 2, at: { front: [130, 168], back: [70, 168] } },
  { id: 'navel', level: 2, at: { front: [100, 180] }, answers: ['belly button', 'bellybutton', 'tummy button'] },
  { id: 'lowerBack', level: 2, at: { back: [108, 184], side: [76, 185] }, answers: ['small of the back'] },
  { id: 'thigh', level: 2, at: { front: [119, 240], back: [81, 240], side: [100, 240] }, answers: ['thighs'] },
  { id: 'calf', level: 2, at: { back: [122, 338], side: [89, 335] }, answers: ['calves'] },
  { id: 'ankle', level: 2, at: { front: [124, 398], back: [79, 400], side: [98, 401] }, answers: ['ankles'] },
  { id: 'heel', level: 2, at: { back: [126, 418], side: [84, 419] }, answers: ['heels'] },
  { id: 'sole', level: 2, at: { side: [104, 426] }, answers: ['soles', 'sole of the foot'] },

  // ── level 3: bones and organs (skeleton), muscles (muscles) ──
  { id: 'skull', level: 3, layer: 'skeleton', at: { front: [86, 30], back: [100, 26], side: [84, 28] }, answers: ['cranium'] },
  { id: 'brain', level: 3, layer: 'skeleton', at: { front: [108, 18], side: [100, 20] } },
  { id: 'adamsApple', level: 3, at: { front: [100, 77], side: [108, 77] }, answers: ['adams apple', 'larynx', 'voice box'] },
  { id: 'collarbone', level: 3, layer: 'skeleton', at: { front: [121, 89] }, answers: ['clavicle', 'collar bone', 'collarbones'] },
  { id: 'breastbone', level: 3, layer: 'skeleton', at: { front: [100, 108] }, answers: ['sternum', 'breast bone'] },
  { id: 'ribs', level: 3, layer: 'skeleton', at: { front: [127, 135], side: [110, 140] }, answers: ['rib', 'rib cage', 'ribcage'] },
  { id: 'heart', level: 3, layer: 'skeleton', at: { front: [108, 122] } },
  { id: 'lungs', level: 3, layer: 'skeleton', at: { front: [80, 118] }, answers: ['lung'] },
  { id: 'liver', level: 3, layer: 'skeleton', at: { front: [84, 150] } },
  { id: 'kidneys', level: 3, layer: 'skeleton', at: { back: [114, 166] }, answers: ['kidney'] },
  { id: 'spine', level: 3, layer: 'skeleton', at: { front: [100, 172], back: [100, 137], side: [77, 140] }, answers: ['backbone', 'spinal column', 'vertebral column', 'back bone'] },
  { id: 'shoulderBlade', level: 3, layer: 'skeleton', at: { back: [125, 110] }, answers: ['scapula', 'shoulder blades'] },
  { id: 'humerus', level: 3, layer: 'skeleton', at: { front: [146, 128], back: [51, 132], side: [90, 130] }, answers: ['upper arm bone'] },
  { id: 'radius', level: 3, layer: 'skeleton', at: { front: [163, 192] } },
  { id: 'ulna', level: 3, layer: 'skeleton', at: { front: [153, 188], back: [42, 188] } },
  { id: 'pelvis', level: 3, layer: 'skeleton', at: { front: [127, 193], side: [80, 196] }, answers: ['hip bone', 'hipbone', 'hip bones'] },
  { id: 'tailbone', level: 3, layer: 'skeleton', at: { back: [100, 217] }, answers: ['coccyx', 'tail bone'] },
  { id: 'femur', level: 3, layer: 'skeleton', at: { front: [126, 258], back: [76, 258], side: [96, 265] }, answers: ['thighbone', 'thigh bone'] },
  { id: 'kneecap', level: 3, layer: 'skeleton', at: { front: [121, 312], side: [112, 310] }, answers: ['knee cap', 'patella'] },
  { id: 'tibia', level: 3, layer: 'skeleton', at: { front: [116, 365], side: [98, 365] }, answers: ['shinbone', 'shin bone', 'shin'] },
  { id: 'fibula', level: 3, layer: 'skeleton', at: { front: [126, 360] }, answers: ['calf bone'] },
  { id: 'trapezius', level: 3, layer: 'muscles', at: { back: [88, 100], side: [94, 86] }, answers: ['traps', 'trapezius muscle'] },
  { id: 'deltoid', level: 3, layer: 'muscles', at: { front: [146, 104], back: [52, 105], side: [89, 104] }, answers: ['deltoids', 'delts', 'deltoid muscle'] },
  { id: 'pectorals', level: 3, layer: 'muscles', at: { front: [118, 114], side: [114, 115] }, answers: ['pecs', 'pectoral', 'pectoral muscles', 'pectoralis', 'pectoralis major', 'chest muscles'] },
  { id: 'biceps', level: 3, layer: 'muscles', at: { front: [54, 124] }, answers: ['bicep'] },
  { id: 'triceps', level: 3, layer: 'muscles', at: { back: [148, 130] }, answers: ['tricep'] },
  { id: 'abdominals', level: 3, layer: 'muscles', at: { front: [110, 160], side: [116, 162] }, answers: ['abs', 'abdominal muscles', 'abdominal', 'six pack', 'sixpack'] },
  { id: 'gluteus', level: 3, layer: 'muscles', at: { back: [82, 222], side: [76, 210] }, answers: ['glutes', 'gluteus maximus muscle', 'gluteal muscles', 'buttock muscle'] },
  { id: 'quadriceps', level: 3, layer: 'muscles', at: { front: [79, 268], side: [106, 258] }, answers: ['quads', 'quadricep', 'quadriceps muscle'] },
  { id: 'hamstrings', level: 3, layer: 'muscles', at: { back: [124, 270], side: [85, 268] }, answers: ['hamstring'] },
  { id: 'achilles', level: 3, layer: 'muscles', at: { back: [124, 398], side: [82, 396] }, answers: ['achilles tendon', 'achilles heel tendon', 'heel tendon', 'calcaneal tendon'] },
];

// ── pictures ──

// Three layers per view, made with Gemini as pixel-aligned turnaround sheets and cut by
// tools/cut_sheet.py (side view mirrored to face right). All layers of a view share one place
// in the diagram box: head top at y = 10, soles at y = 426, figure centred on x = 100.
export const LAYERS = ['skin', 'muscles', 'skeleton'];
const PLACE = {
  front: { x: 6.8, y: 6.7, w: 186.9, h: 423.2 },
  back: { x: 7.0, y: 6.7, w: 186.6, h: 423.2 },
  side: { x: 61.5, y: 6.7, w: 76.4, h: 423.2 },
};

// The layer a part is best seen on, and the layer a level starts with.
export const layerOf = p => p.layer || 'skin';
export const levelLayer = level => (level === 3 ? 'skeleton' : 'skin');

// SVG markup of one view and layer; markers go into <g id="pts"> and are added by the page.
export function drawView(view, layer) {
  const { x, y, w, h } = PLACE[view];
  return `<rect class="paper" x="0" y="0" width="200" height="440" rx="6"/>`
    + `<image href="img/${layer}-${view}.png" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
}
