/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// The other buildings of the monastery as plan lines: their low walls in "What is left", and the base for buildings.js.
// The lines are measured on the sketch plan by "Cherno More" (Wikimedia Commons, File:Zarski_Manastir_-_EN.svg,
// CC BY-SA 4.0), in the pixels of that drawing; toPlan() turns them into the plan metres of scriptorium.js.
// The sketch is not a measured survey: positions are good to about a metre.

const U = [.987, .160], O = [545, 333], K = 1.055 / 18.8;   // direction of the long side; the hall's north-west corner; metres per pixel
export const toPlan = ([px, py]) => { const a = px - O[0], b = py - O[1]; return [(a * U[0] + b * U[1]) * K, (b * U[0] - a * U[1]) * K]; };

// straight walls of each building (its part id): lists of corners in drawing pixels, thickness in metres
export const WALLS = {
  church: [[.9, [[1108, 725], [1113, 683], [1228, 702]]], [.9, [[1101, 764], [1096, 804], [1208, 820]]], [.7, [[1173, 693], [1169, 735]]], [.7, [[1160, 775], [1155, 813]]]],
  tower: [[.7, [[620, 562], [595, 728]]]],
  well: [[.7, [[578, 850], [625, 835], [648, 875], [597, 902], [578, 850]]], [.6, [[585, 795], [578, 850]]]],
  school: [[.8, [[250, 475], [165, 964], [297, 979], [380, 492], [250, 475]]], [.7, [[243, 540], [370, 556]]]],
  abbot: [[.9, [[1020, 395], [1238, 425], [1218, 525], [1008, 495], [1020, 395]]]],
  dwellings: [[.9, [[1283, 400], [1618, 462], [1600, 562], [1270, 515], [1283, 400]]]],
  walk: [[.8, [[382, 515], [514, 538]]], [.8, [[968, 520], [1215, 563], [1712, 645]]], [.6, [[963, 578], [1205, 620], [1213, 565]]], [.6, [[1725, 590], [1712, 640]]]],
  stores: [[.9, [[1618, 462], [1949, 510], [1926, 680]]], [.8, [[1712, 645], [1926, 680]]], [.7, [[1733, 480], [1728, 535], [1780, 543], [1788, 490]]]],
  enclosure: [[.9, [[1926, 680], [1892, 907]]]],
};
// short pilasters along the walls: [x, y] in drawing pixels
export const PILASTERS = {
  school: [[233, 610], [218, 697], [203, 785], [187, 875], [350, 628], [335, 716], [320, 804], [303, 905]],
  abbot: [[1060, 413], [1097, 418], [1097, 498], [1143, 506]],
  dwellings: [[1331, 420], [1418, 434], [1508, 450], [1575, 460], [1345, 513], [1431, 530], [1500, 545], [1571, 553]],
};
// round walls: centre, radius of the middle line (drawing pixels), from angle to angle (drawing, degrees, clockwise from east)
export const ROUNDS = {
  church: [[[1252, 770], 37, 0, 360], [[1265, 715], 36, -180, 20], [[1318, 781], 38, -100, 120], [[1246, 818], 36, -10, 190]],   // under the dome; its three round arms
  tower: [[[665, 713], 39, 0, 360]],
};
export const BUILDINGS = Object.keys(WALLS);
