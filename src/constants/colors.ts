// Textile dye colours (rani, neel, haldi, mehendi, jamun, sindoor…) — all deep enough for white text
export const WHEEL_COLORS = [
  '#c2185b', // rani pink
  '#23307a', // neel indigo
  '#d4880b', // marigold
  '#0e7c7b', // peacock teal
  '#7b2d8e', // jamun purple
  '#c0392b', // sindoor red
  '#3a479e', // cobalt
  '#a8680a', // haldi brown
  '#1f6f43', // mehendi green
  '#d35a1e', // kesar orange
  '#5c0a2b', // maroon
  '#14908e', // turquoise
  '#9c3f8f', // bougainvillea
  '#2a5aa8', // blue pottery
  '#b7465e', // rose
  '#556b2f', // olive
];

export const getColorForIndex = (index: number): string =>
  WHEEL_COLORS[index % WHEEL_COLORS.length];
