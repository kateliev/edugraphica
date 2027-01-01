/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Varna Scriptorium — part catalogue (structure only; names are in scriptorium/i18n/<lang>/scriptorium.json).
// Order = list order and tour order: the scriptorium, the way a book was made, then the other buildings of the monastery.
//   group   key into i18n "groups"
//   label   shown when "Labels" is on

export const GROUPS = ['rooms', 'book', 'structure', 'place'];

export const PARTS = [
  { id: 'hall', group: 'rooms', label: true },
  { id: 'bays', group: 'rooms', label: true },
  { id: 'antechamber', group: 'rooms', label: true },
  { id: 'westRoom', group: 'rooms', label: true },
  { id: 'upper', group: 'rooms', label: true },
  { id: 'parchment', group: 'book', label: true },
  { id: 'styli', group: 'book', label: true },
  { id: 'inks', group: 'book', label: true },
  { id: 'tables', group: 'book', label: true },
  { id: 'binding', group: 'book', label: true },
  { id: 'books', group: 'book', label: true },
  { id: 'walls', group: 'structure', label: true },
  { id: 'vaults', group: 'structure', label: true },
  { id: 'benches', group: 'structure', label: true },
  { id: 'roof', group: 'structure', label: true },
  { id: 'church', group: 'place', label: true },
  { id: 'tower', group: 'place', label: true },
  { id: 'well', group: 'place', label: true },
  { id: 'abbot', group: 'place', label: true },
  { id: 'dwellings', group: 'place', label: true },
  { id: 'walk', group: 'place', label: true },
  { id: 'school', group: 'place', label: true },
  { id: 'stores', group: 'place', label: true },
  { id: 'enclosure', group: 'place', label: true },
];
