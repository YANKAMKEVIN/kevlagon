/** Direction artistique : « lagon cinématique », aquarelle douce et lumière chaude. */
export const PALETTE = {
  lagonLight: [150, 238, 222],
  lagon: [72, 205, 200],
  recif: [34, 160, 180],
  large: [22, 98, 152],
  abysse: [10, 38, 86],
  abysseDeep: [6, 18, 52],
  sand: [246, 226, 178],
  sandWet: [222, 196, 142],
  grass: [112, 186, 92],
  grassDark: [62, 132, 70],
  rock: [138, 128, 112],
  foam: 'rgba(255,255,255,0.85)',
  night: [8, 16, 46],
  dusk: [255, 140, 70],
  wood: '#8a5a35',
  woodDark: '#5c3a22',
  trim: '#f6efe2',
  accent: '#ff8a5c',
  gold: '#ffd479',
} as const;

export type RGB = readonly [number, number, number];

export const mix = (a: RGB, b: RGB, t: number): [number, number, number] => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export function waterColor(d: number): [number, number, number] {
  const stops: [number, RGB][] = [
    [0, PALETTE.lagonLight],
    [0.22, PALETTE.lagon],
    [0.42, PALETTE.recif],
    [0.62, PALETTE.large],
    [0.8, PALETTE.abysse],
    [1, PALETTE.abysseDeep],
  ];
  for (let i = 1; i < stops.length; i++) {
    const [d1, c1] = stops[i] as [number, RGB];
    const [d0, c0] = stops[i - 1] as [number, RGB];
    if (d <= d1) return mix(c0, c1, (d - d0) / (d1 - d0));
  }
  return [...PALETTE.abysseDeep];
}
