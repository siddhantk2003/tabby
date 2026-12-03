/**
 * The splityy mark: a gold rupee coin split down the middle, halves leaning apart.
 * Rebuilt from the "Split rupee coin" design (Framer export). The ₹ is a path (Inter Bold,
 * as in the design's font fallback), so it renders the same everywhere, including icon
 * generation where SVG text isn't available.
 *
 * Pure string builder with no imports: used by <LogoMark> in the app and by
 * scripts/generate-icons.ts (run with plain Node).
 */

export const LOGO_COLORS = {
  gold: "#F7BE3A",
  rim: "#E39A1F",
  bronze: "#7A4A0C",
  tile: "#2A1E17",
} as const;

// ₹ glyph paths, centred on (100, 99) like the design's text, at the design's three sizes.
const RUPEE = {
  100: "M77.5 80.6L125 80.6L122.4 90.3L75.0 90.3L77.5 80.6ZM116.7 135.4L100.6 135.4L76.1 106.2L76.1 97.6L88.2 97.6Q92.4 97.6 95.1 96.1Q97.9 94.6 99.3 92.0Q100.7 89.4 100.7 86.0L100.7 86.0Q100.7 81.0 97.8 77.8Q94.9 74.7 88.2 74.7L88.2 74.7L75.0 74.7L77.8 62.6L88.2 62.6Q97.3 62.6 103.2 65.4Q109.2 68.1 112.2 73.1Q115.2 78.1 115.2 85.0L115.2 85.0Q115.2 91.0 113.2 95.7Q111.1 100.3 106.7 103.3Q102.3 106.3 95.3 107.6L95.3 107.6L94.8 107.9L116.7 134.7L116.7 135.4ZM86.1 62.6L125.0 62.6L122.4 72.5L83.5 72.5L86.1 62.6Z",
  110: "M75.3 78.8L127.5 78.8L124.7 89.4L72.4 89.4L75.3 78.8ZM118.4 139.0L100.6 139.0L73.7 106.9L73.7 97.4L87.1 97.4Q91.6 97.4 94.7 95.8Q97.7 94.2 99.2 91.3Q100.8 88.4 100.8 84.7L100.8 84.7Q100.8 79.2 97.6 75.7Q94.4 72.3 87.1 72.3L87.1 72.3L72.4 72.3L75.6 59.0L87.1 59.0Q97.0 59.0 103.6 62.0Q110.2 65.0 113.5 70.5Q116.8 76.0 116.8 83.6L116.8 83.6Q116.8 90.2 114.5 95.3Q112.2 100.4 107.4 103.7Q102.6 107.1 94.8 108.5L94.8 108.5L94.3 108.8L118.4 138.3L118.4 139.0ZM84.7 59.0L127.6 59.0L124.7 69.8L81.8 69.8L84.7 59.0Z",
  120: "M73.0 76.9L130 76.9L126.9 88.6L69.9 88.6L73.0 76.9ZM120.0 142.7L100.7 142.7L71.3 107.6L71.3 97.3L85.9 97.3Q90.9 97.3 94.2 95.5Q97.5 93.7 99.2 90.6Q100.9 87.5 100.9 83.4L100.9 83.4Q100.9 77.4 97.4 73.6Q93.8 69.8 85.9 69.8L85.9 69.8L69.9 69.8L73.4 55.3L85.9 55.3Q96.7 55.3 103.9 58.6Q111.1 61.9 114.7 67.9Q118.3 73.9 118.3 82.2L118.3 82.2Q118.3 89.4 115.8 95.0Q113.4 100.5 108.1 104.2Q102.8 107.8 94.4 109.4L94.4 109.4L93.8 109.7L120.0 141.9L120.0 142.7ZM83.4 55.3L130.1 55.3L126.9 67.2L80.2 67.2L83.4 55.3Z",
} as const;

// The torn edge: a fine zigzag for large sizes, a coarser one that stays readable when small.
const TEAR_FINE = "L100 14 L92 34 L108 54 L92 74 L108 94 L92 114 L108 134 L92 154 L108 174 L100 186";
const TEAR_COARSE = "L100 20 L90 60 L110 100 L90 140 L100 180";

/**
 * - "icon":   the large app icon (rim, face and inner ring), for 128px and up
 * - "lockup": flat coin next to the wordmark
 * - "small":  simplified tear, no tilt, for 48px and below
 */
export type LogoVariant = "icon" | "lockup" | "small";

export function logoSvg(variant: LogoVariant, idPrefix = "tabby"): string {
  const c = LOGO_COLORS;
  const tear = variant === "small" ? TEAR_COARSE : TEAR_FINE;
  const gap = variant === "small" ? 10 : 8;
  const tilt = variant === "small" ? 0 : 4;
  const L = `${idPrefix}-l`;
  const R = `${idPrefix}-r`;

  const face =
    variant === "icon"
      ? `<circle cx="100" cy="100" r="82" fill="${c.rim}"/><circle cx="100" cy="96" r="80" fill="${c.gold}"/>` +
        `<circle cx="100" cy="96" r="64" fill="none" stroke="${c.rim}" stroke-width="5"/>` +
        `<path d="${RUPEE[100]}" fill="${c.bronze}"/>`
      : variant === "lockup"
        ? `<circle cx="100" cy="100" r="82" fill="${c.gold}"/><path d="${RUPEE[110]}" fill="${c.bronze}"/>`
        : `<circle cx="100" cy="100" r="84" fill="${c.gold}"/><path d="${RUPEE[120]}" fill="${c.bronze}"/>`;

  const half = (side: "l" | "r") => {
    const sign = side === "l" ? -1 : 1;
    const t = `translate(${sign * gap} 0)` + (tilt ? ` rotate(${sign * tilt} 100 100)` : "");
    return `<g transform="${t}" clip-path="url(#${side === "l" ? L : R})">${face}</g>`;
  };

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true">` +
    `<defs>` +
    `<clipPath id="${L}"><path d="M0 0 L100 0 ${tear} L100 200 L0 200 Z"/></clipPath>` +
    `<clipPath id="${R}"><path d="M200 0 L100 0 ${tear} L100 200 L200 200 Z"/></clipPath>` +
    `</defs>${half("l")}${half("r")}</svg>`
  );
}

/**
 * The mark on its tile, as a complete square SVG (for app icons / favicon).
 * `shape`: "rounded" (radius like the design: 80/340) or "square" (full bleed, for maskable and
 * iOS, which round the corners themselves). `glyph` is the mark's size as a share of the tile.
 */
export function iconSvg(opts: { variant: LogoVariant; shape: "rounded" | "square"; glyph: number }): string {
  const radius = opts.shape === "rounded" ? (80 / 340) * 1000 : 0;
  const g = opts.glyph * 1000;
  const off = (1000 - g) / 2;
  const mark = logoSvg(opts.variant, "icon").replace(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true">`,
    `<svg x="${off}" y="${off}" width="${g}" height="${g}" viewBox="0 0 200 200">`,
  );
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">` +
    `<rect width="1000" height="1000" rx="${radius}" fill="${LOGO_COLORS.tile}"/>${mark}</svg>`
  );
}

// "splityy" in Fredoka SemiBold (letter-spacing -0.02em), as a path so it renders in
// generated images. Ink box: 294.7 x 94.3, top-left at (0, 0).
const WORDMARK = { width: 294.7, height: 94.3, d: "M22.1 73.7L22.1 73.7Q19.4 73.7 16.3 73.1Q13.1 72.5 10.1 71.3Q7.1 70.2 5.1 68.7Q3.1 67.1 2.8 65.1L2.8 65.1Q2.6 64.1 2.9 63Q3.1 61.8 3.8 60.5Q4.5 59.3 5.5 57.9L5.5 57.9Q6.3 56.8 7.3 56.5Q8.3 56.2 9.6 56.6L9.6 56.6Q11.2 56.9 12.9 57.6Q14.5 58.4 16.2 59.3Q17.8 60.1 19.6 60.8Q21.4 61.4 23.3 61.4L23.3 61.4Q26.1 61.4 27.7 60.5Q29.2 59.7 29.2 58.2L29.2 58.2Q29.2 57.1 28.6 56.4Q27.9 55.7 26.8 55.1Q25.6 54.6 24.1 54.2Q22.6 53.8 20.9 53.3Q19.1 52.9 17.3 52.4L17.3 52.4Q14.8 51.7 12.5 50.6Q10.2 49.5 8.3 47.8Q6.4 46 5.3 43.5Q4.2 40.9 4.2 37.2L4.2 37.2Q4.2 32.3 6.5 29Q8.8 25.7 13.2 23.9Q17.6 22.2 23.9 22.2L23.9 22.2Q25.7 22.2 27.5 22.4Q29.3 22.6 31.1 23.1Q32.8 23.6 34.5 24.3Q36.2 25 37.9 26L37.9 26Q40.9 27.4 41 29.8Q41.1 32.2 39.3 34.7L39.3 34.7Q38.2 36.4 37 37.1Q35.8 37.9 34.5 37.6L34.5 37.6Q32.9 37.2 31.1 36.3Q29.2 35.4 27.2 34.6Q25.1 33.8 23.1 33.8L23.1 33.8Q21.4 33.8 20.2 34.3Q19 34.7 18.4 35.4Q17.8 36.2 17.8 37.2L17.8 37.2Q17.8 38.5 18.6 39.3Q19.3 40 20.6 40.5Q21.9 41 23.6 41.4Q25.3 41.8 27.3 42.2L27.3 42.2Q30 42.7 32.9 43.5Q35.7 44.4 38.1 46Q40.4 47.6 41.9 50.3Q43.3 53 43.3 57.4L43.3 57.4Q43.3 65.3 37.8 69.5Q32.3 73.7 22.1 73.7ZM74.1 72L74.1 72Q69.2 72 65.5 70Q61.7 68.1 59.3 64.8Q56.8 61.4 55.6 57Q54.3 52.6 54.4 47.5L54.4 47.5Q54.4 42.6 55.7 38.1Q57 33.7 59.5 30.3Q61.9 26.8 65.6 24.8Q69.2 22.9 74.1 22.9L74.1 22.9Q78.5 22.9 82.7 24.9Q86.8 26.9 90 30.3Q93.2 33.8 95.1 38.3Q96.9 42.8 96.9 47.8L96.9 47.8Q96.9 52.8 95.1 57.3Q93.2 61.7 90 65Q86.8 68.3 82.7 70.2Q78.6 72 74.1 72ZM54.8 93.6L54.8 93.6Q51.2 93.6 49.7 92.5Q48.1 91.5 47.8 89.8Q47.4 88.2 47.4 86.3L47.4 86.3L47.4 30.4Q47.4 28.4 47.7 26.8Q48 25.1 49.6 24Q51.1 22.9 54.7 22.9L54.7 22.9Q57.8 22.9 59.7 23.8Q61.5 24.7 62.3 26.6L62.3 26.6L62.3 86.2Q62.4 88.1 62 89.8Q61.6 91.5 60.1 92.5Q58.5 93.6 54.8 93.6ZM72 57.9L72 57.9Q74.8 57.9 77 56.5Q79.2 55.2 80.6 52.9Q81.9 50.6 81.9 47.8L81.9 47.8Q81.9 44.9 80.6 42.6Q79.3 40.4 77.1 39.1Q74.9 37.8 72.1 37.8L72.1 37.8Q69.4 37.8 67.2 39.1Q64.9 40.5 63.7 42.8Q62.4 45 62.4 47.8L62.4 47.8Q62.4 50.6 63.7 52.9Q65 55.2 67.2 56.5Q69.4 57.9 72 57.9ZM120.3 72.9L120.3 72.9Q116.2 72.9 113 72.5Q109.9 72 107.7 70.8Q105.4 69.6 104 67.5Q102.6 65.4 102 62Q101.3 58.7 101.3 53.8L101.3 53.8L101.3 7.6Q101.3 5.6 101.7 3.9Q102 2.2 103.6 1.1Q105.2 0 108.8 0L108.8 0Q112.4 0 114 1.1Q115.5 2.2 115.9 3.9Q116.3 5.6 116.3 7.6L116.3 7.6L116.3 53.1Q116.3 54.7 116.5 55.8Q116.6 56.8 117 57.4Q117.5 58 118.3 58.2Q119.1 58.4 120.4 58.4L120.4 58.4Q121.6 58.4 122.8 58.7Q124.1 59 125 60.5Q125.9 62 125.9 65.5L125.9 65.5Q125.9 69.1 125 70.7Q124.1 72.3 122.8 72.6Q121.6 72.9 120.3 72.9ZM137.2 72.9L137.2 72.9Q133.5 72.9 131.9 71.8Q130.4 70.8 130 69Q129.7 67.3 129.7 65.4L129.7 65.4L129.7 30.5Q129.7 28.5 130 26.8Q130.4 25.1 132 24Q133.6 23 137.3 23L137.3 23Q140.9 23 142.4 24.1Q144 25.2 144.3 26.9Q144.7 28.6 144.7 30.7L144.7 30.7L144.7 65.5Q144.7 67.4 144.3 69.2Q144 70.9 142.4 71.9Q140.9 72.9 137.2 72.9ZM137.2 15.7L137.2 15.7Q133.4 15.7 131.8 14.6Q130.2 13.5 129.8 11.7Q129.5 9.9 129.5 7.9L129.5 7.9Q129.5 5.8 129.9 4Q130.3 2.3 131.9 1.3Q133.5 0.2 137.3 0.2L137.3 0.2Q141 0.2 142.6 1.3Q144.2 2.4 144.6 4.2Q144.9 6 144.9 8L144.9 8Q144.9 10 144.6 11.8Q144.2 13.6 142.6 14.6Q141 15.7 137.2 15.7ZM177.1 72.9L177.1 72.9Q172 72.9 168.3 71.8Q164.7 70.7 162.3 68.4Q159.9 66.1 158.7 62.5Q157.6 59 157.6 54.1L157.6 54.1L157.6 13.5Q157.6 11.5 157.9 9.9Q158.3 8.3 159.9 7.3Q161.5 6.2 165.1 6.2L165.1 6.2Q168.7 6.2 170.3 7.3Q171.9 8.4 172.3 10.1Q172.6 11.8 172.6 13.8L172.6 13.8L172.6 53.5Q172.6 55.1 172.8 56.1Q173.1 57.2 173.6 57.7Q174.1 58.2 175 58.4Q175.9 58.6 177.2 58.6L177.2 58.6Q179.4 58.6 181.1 59Q182.8 59.4 183.8 60.8Q184.7 62.2 184.7 65.5L184.7 65.5Q184.7 69.1 183.6 70.7Q182.5 72.3 180.8 72.6Q179 72.9 177.1 72.9ZM154.5 23.7L154.5 23.7L165.5 23.7L179.3 23.3Q181.2 23.3 182.9 23.6Q184.6 24 185.7 25.6Q186.8 27.2 186.8 30.9L186.8 30.9Q186.8 34.3 185.8 35.9Q184.7 37.5 183 37.9Q181.3 38.4 179.3 38.4L179.3 38.4L166.2 38.1L154.1 38.1Q151.2 38 150 36.4Q148.9 34.7 148.9 30.8L148.9 30.8Q148.9 27.2 150.3 25.4Q151.7 23.7 154.5 23.7ZM204.7 93.1L204.7 93.1Q200.6 91.3 199.9 89.1Q199.3 86.9 201 83.2L201 83.2L226.1 27.1Q227.8 23.2 229.8 22.4Q231.9 21.7 236 23.3L236 23.3Q240 25.2 240.6 27.3Q241.3 29.4 239.7 32.9L239.7 32.9L214.5 89.4Q212.8 93.3 210.8 94.1Q208.8 94.9 204.7 93.1ZM219.8 52.6L213.4 69.8L189.9 34Q187.7 30.7 188.1 28.5Q188.6 26.3 192.1 24L192.1 24Q196 21.6 198.1 22.1Q200.3 22.7 202.5 26.1L202.5 26.1L219.8 52.6ZM258.6 93.1L258.6 93.1Q254.5 91.3 253.8 89.1Q253.2 86.9 254.9 83.2L254.9 83.2L280 27.1Q281.7 23.2 283.8 22.4Q285.8 21.7 289.9 23.3L289.9 23.3Q293.9 25.2 294.5 27.3Q295.2 29.4 293.6 32.9L293.6 32.9L268.4 89.4Q266.7 93.3 264.7 94.1Q262.7 94.9 258.6 93.1ZM273.7 52.6L267.3 69.8L243.8 34Q241.6 30.7 242 28.5Q242.5 26.3 246 24L246 24Q249.9 21.6 252 22.1Q254.2 22.7 256.4 26.1L256.4 26.1L273.7 52.6Z" } as const;

/** App background behind the launch screen (matches --color-bg and the manifest). */
const SPLASH_BG = "#111111";
const WORDMARK_FILL = "#F2F2F2";

/**
 * iPhone launch screen: the coin tile with the wordmark under it, centred on the app background.
 * Sizes are in device pixels.
 */
export function splashSvg(width: number, height: number): string {
  const tile = Math.round(Math.min(width, height) * 0.26);
  const radius = tile * (22 / 84); // lockup tile radius from the design
  const glyph = tile * (72 / 84);
  const wordH = tile * 0.42;
  const wordW = (WORDMARK.width / WORDMARK.height) * wordH;
  const gap = tile * 0.22;
  const blockH = tile + gap + wordH;
  const top = (height - blockH) / 2 - height * 0.03; // a touch above centre, like most launch screens
  const tileX = (width - tile) / 2;
  const mark = logoSvg("lockup", "splash").replace(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true">`,
    `<svg x="${tileX + (tile - glyph) / 2}" y="${top + (tile - glyph) / 2}" width="${glyph}" height="${glyph}" viewBox="0 0 200 200">`,
  );
  const scale = wordH / WORDMARK.height;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill="${SPLASH_BG}"/>` +
    `<rect x="${tileX}" y="${top}" width="${tile}" height="${tile}" rx="${radius}" fill="${LOGO_COLORS.tile}"/>${mark}` +
    `<path transform="translate(${(width - wordW) / 2} ${top + tile + gap}) scale(${scale})" d="${WORDMARK.d}" fill="${WORDMARK_FILL}"/>` +
    `</svg>`
  );
}

/**
 * iPhone launch screens (portrait). CSS size x pixel ratio; one image per distinct screen.
 * iOS only shows a launch image whose media query matches the device exactly.
 */
export const IPHONE_SPLASHES = [
  { w: 440, h: 956, dpr: 3, label: "16 Pro Max" },
  { w: 402, h: 874, dpr: 3, label: "16 Pro" },
  { w: 430, h: 932, dpr: 3, label: "14 Pro Max, 15 Plus/Pro Max, 16 Plus" },
  { w: 393, h: 852, dpr: 3, label: "14 Pro, 15, 15 Pro, 16" },
  { w: 428, h: 926, dpr: 3, label: "12/13 Pro Max, 14 Plus" },
  { w: 390, h: 844, dpr: 3, label: "12, 13, 14, 12/13 Pro" },
  { w: 375, h: 812, dpr: 3, label: "X, XS, 11 Pro, 12/13 mini" },
  { w: 414, h: 896, dpr: 3, label: "XS Max, 11 Pro Max" },
  { w: 414, h: 896, dpr: 2, label: "XR, 11" },
  { w: 375, h: 667, dpr: 2, label: "SE (2nd/3rd gen), 8" },
] as const;

export const splashFile = (s: { w: number; h: number; dpr: number }) => `/splash/iphone-${s.w}x${s.h}@${s.dpr}x.png`;
