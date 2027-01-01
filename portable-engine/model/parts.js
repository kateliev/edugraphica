/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Portable steam engine — part catalogue (structure only; names and texts are in portable-engine/i18n/<lang>/engine.json).
// Order = list order and tour order: the tour follows the heat and the steam, from the fire to the flywheel.
//   off     where the part moves in the exploded view (metres; -x chimney end, +y up, +z flywheel side)
//   split   its two halves (or its two wheels) part to their own sides
//   inside  shown only in the cutaway and in the exploded view
//   near    stands on a half that the cutaway takes away: selecting it closes the cutaway

export const GROUPS = ['boiler', 'engine', 'control', 'chassis'];

export const PARTS = [
  // the boiler, in the order of the fire's way
  { id: 'fire', group: 'boiler', off: [.25, -.1, 0], spread: 0, inside: true, label: true },
  { id: 'firebox', group: 'boiler', off: [.25, 0, 0], spread: 0, inside: true, label: true },
  { id: 'tubes', group: 'boiler', off: [0, 0, 0], spread: 0, inside: true, label: true },
  { id: 'water', group: 'boiler', off: [0, 0, 0], spread: 0, inside: true, label: true },
  { id: 'barrel', group: 'boiler', off: [0, 0, .75], spread: 0, split: true, label: true },
  { id: 'smokebox', group: 'boiler', off: [-.5, 0, .75], spread: 0, split: true, label: true },
  { id: 'chimney', group: 'boiler', off: [-.5, .9, 0], spread: 0, label: true },
  { id: 'firedoor', group: 'boiler', off: [.8, 0, 0], spread: 0, label: true },
  { id: 'ashpan', group: 'boiler', off: [.25, -.22, 0], spread: 0 },
  { id: 'handhole', group: 'boiler', off: [0, 0, 1.0], spread: 0 },
  // the engine, in the order of the steam's way
  { id: 'cylinder', group: 'engine', off: [0, .45, 0], spread: 0, label: true },
  { id: 'valve', group: 'engine', off: [0, .8, 0], spread: 0, inside: true, label: true },
  { id: 'piston', group: 'engine', off: [0, .8, 0], spread: 0, inside: true, label: true },
  { id: 'exhaust', group: 'engine', off: [0, .1, 0], spread: 0, inside: true, label: true },
  { id: 'crosshead', group: 'engine', off: [0, .8, 0], spread: 0, label: true },
  { id: 'conrod', group: 'engine', off: [0, .8, 0], spread: 0, label: true },
  { id: 'crankshaft', group: 'engine', off: [0, .8, 0], spread: 0, label: true },
  { id: 'eccentric', group: 'engine', off: [0, .8, 0], spread: 0, label: true },
  { id: 'bearings', group: 'engine', off: [0, .4, 0], spread: 0 },
  { id: 'flywheel', group: 'engine', off: [0, .8, 1.1], spread: 0, label: true },
  // control and safety
  { id: 'regulator', group: 'control', off: [.7, .3, 0], spread: 0, label: true },
  { id: 'governor', group: 'control', off: [0, .7, .75], spread: 0, label: true },
  { id: 'safetyValve', group: 'control', off: [0, 1.6, 0], spread: 0, near: true, label: true },
  { id: 'gauge', group: 'control', off: [.7, .5, 0], spread: 0, label: true },
  { id: 'waterGlass', group: 'control', off: [.9, 0, 0], spread: 0, label: true },
  { id: 'pump', group: 'control', off: [0, 0, -1.0], spread: 0, near: true, label: true },
  { id: 'tub', group: 'control', off: [0, 0, -1.0], spread: 0, label: true },
  // wheels and towing
  { id: 'rearWheels', group: 'chassis', off: [0, 0, 1.1], spread: 0, split: true, label: true },
  { id: 'frontWheels', group: 'chassis', off: [0, 0, 1.1], spread: 0, split: true, label: true },
  { id: 'forecarriage', group: 'chassis', off: [0, -.2, 0], spread: 0 },
  { id: 'drawbar', group: 'chassis', off: [-.7, 0, 0], spread: 0, label: true },
];
