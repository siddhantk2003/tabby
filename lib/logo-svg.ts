/**
 * The tabby mark: a gold rupee coin split down the middle, halves leaning apart.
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

// "tabby" in Fredoka SemiBold (letter-spacing -0.02em), as a path so it renders in
// generated images. Ink box: 256.4 x 94.1, top-left at (0, 0).
const WORDMARK = { width: 256.4, height: 94.1, d: "M29.8 72.7L29.8 72.7Q24.7 72.7 21.1 71.6Q17.4 70.5 15 68.2Q12.6 65.9 11.5 62.3Q10.3 58.8 10.3 53.9L10.3 53.9L10.3 13.3Q10.3 11.3 10.7 9.7Q11 8.1 12.6 7Q14.2 6 17.8 6L17.8 6Q21.4 6 23 7.1Q24.6 8.2 25 9.9Q25.3 11.6 25.3 13.6L25.3 13.6L25.3 53.3Q25.3 54.9 25.6 55.9Q25.8 57 26.3 57.5Q26.8 58 27.7 58.2Q28.6 58.4 29.9 58.4L29.9 58.4Q32.1 58.4 33.8 58.8Q35.5 59.2 36.5 60.6Q37.4 62 37.4 65.3L37.4 65.3Q37.4 68.9 36.3 70.5Q35.2 72.1 33.5 72.4Q31.7 72.7 29.8 72.7ZM7.2 23.5L7.2 23.5L18.2 23.5L32 23.1Q33.9 23.1 35.6 23.4Q37.3 23.8 38.4 25.4Q39.5 27 39.5 30.7L39.5 30.7Q39.5 34.1 38.5 35.7Q37.4 37.3 35.7 37.7Q34 38.2 32 38.2L32 38.2L18.9 37.9L6.8 37.9Q3.9 37.8 2.8 36.1Q1.6 34.5 1.6 30.6L1.6 30.6Q1.6 27 3 25.2Q4.4 23.5 7.2 23.5ZM84 72.6L84 72.6Q80.3 72.6 78.5 71.3Q76.8 70 76.8 68.1L76.8 68.1L77.8 66.4Q77.2 67.4 75.5 68.8Q73.8 70.3 71.1 71.5Q68.4 72.6 64.4 72.6L64.4 72.6Q59.8 72.6 55.6 70.6Q51.5 68.6 48.3 65Q45.1 61.5 43.2 57Q41.4 52.5 41.4 47.5L41.4 47.5Q41.4 42.6 43.2 38.1Q45.1 33.7 48.3 30.2Q51.6 26.8 55.7 24.8Q59.8 22.8 64.4 22.8L64.4 22.8Q68.1 22.8 70.7 23.8Q73.3 24.9 75 26.3Q76.8 27.7 77.7 29L77.7 29L76.9 27.6Q76.8 25.2 78.5 23.9Q80.3 22.7 84.1 22.7L84.1 22.7Q87.7 22.7 89.3 23.8Q90.8 24.9 91.2 26.7Q91.5 28.5 91.5 30.5L91.5 30.5L91.5 65Q91.5 66.9 91.2 68.7Q90.8 70.5 89.3 71.5Q87.7 72.6 84 72.6ZM66.6 57.7L66.6 57.7Q69.2 57.7 71.3 56.3Q73.5 55 74.8 52.7Q76 50.4 76 47.6L76 47.6Q76 44.7 74.7 42.4Q73.4 40.2 71.2 38.8Q69 37.5 66.4 37.5L66.4 37.5Q63.5 37.5 61.3 38.9Q59 40.3 57.6 42.6Q56.3 44.9 56.3 47.8L56.3 47.8Q56.3 50.5 57.6 52.8Q59 55 61.3 56.3Q63.7 57.7 66.6 57.7ZM124.3 72.6L124.3 72.6Q119.4 72.6 115.6 70.5Q111.9 68.5 109.4 65Q107 61.5 105.8 57Q104.5 52.5 104.6 47.4L104.6 47.4Q104.6 42.5 105.9 38Q107.2 33.5 109.6 30.1Q112.1 26.7 115.8 24.7Q119.4 22.8 124.3 22.8L124.3 22.8Q128.7 22.8 132.8 24.8Q137 26.8 140.2 30.2Q143.4 33.7 145.3 38.1Q147.1 42.6 147.1 47.5L147.1 47.5Q147.1 52.6 145.3 57.1Q143.4 61.7 140.2 65.2Q137 68.7 132.9 70.6Q128.8 72.6 124.3 72.6ZM122.2 57.8L122.2 57.8Q125 57.8 127.2 56.4Q129.4 55.1 130.8 52.8Q132.1 50.5 132.1 47.7L132.1 47.7Q132.1 44.8 130.8 42.5Q129.5 40.3 127.3 39Q125.1 37.7 122.3 37.7L122.3 37.7Q119.6 37.7 117.3 39Q115.1 40.3 113.8 42.5Q112.6 44.8 112.6 47.7L112.6 47.7Q112.6 50.5 113.9 52.8Q115.2 55.1 117.4 56.4Q119.6 57.8 122.2 57.8ZM104.8 72.7L104.8 72.7Q101.2 72.7 99.6 71.6Q98 70.5 97.6 68.8Q97.3 67 97.3 65.1L97.3 65.1L97.3 7.6Q97.3 5.5 97.7 3.8Q98.1 2.1 99.6 1Q101.2 0 104.9 0L104.9 0Q108.5 0 110 1.1Q111.5 2.2 111.8 3.9Q112.1 5.7 112 7.6L112 7.6L112 68.2Q111.5 70.5 109.9 71.6Q108.3 72.7 104.8 72.7ZM178.6 72.6L178.6 72.6Q173.7 72.6 169.9 70.5Q166.2 68.5 163.8 65Q161.3 61.5 160 57Q158.8 52.5 158.9 47.4L158.9 47.4Q158.9 42.5 160.2 38Q161.5 33.5 163.9 30.1Q166.4 26.7 170 24.7Q173.7 22.8 178.6 22.8L178.6 22.8Q183 22.8 187.1 24.8Q191.3 26.8 194.5 30.2Q197.7 33.7 199.5 38.1Q201.4 42.6 201.4 47.5L201.4 47.5Q201.4 52.6 199.5 57.1Q197.7 61.7 194.5 65.2Q191.3 68.7 187.2 70.6Q183.1 72.6 178.6 72.6ZM176.5 57.8L176.5 57.8Q179.3 57.8 181.5 56.4Q183.7 55.1 185 52.8Q186.4 50.5 186.4 47.7L186.4 47.7Q186.4 44.8 185.1 42.5Q183.8 40.3 181.6 39Q179.4 37.7 176.6 37.7L176.6 37.7Q173.9 37.7 171.6 39Q169.4 40.3 168.1 42.5Q166.9 44.8 166.9 47.7L166.9 47.7Q166.9 50.5 168.2 52.8Q169.5 55.1 171.7 56.4Q173.9 57.8 176.5 57.8ZM159.1 72.7L159.1 72.7Q155.5 72.7 153.9 71.6Q152.3 70.5 151.9 68.8Q151.6 67 151.6 65.1L151.6 65.1L151.6 7.6Q151.6 5.5 152 3.8Q152.4 2.1 153.9 1Q155.5 0 159.2 0L159.2 0Q162.8 0 164.3 1.1Q165.8 2.2 166.1 3.9Q166.4 5.7 166.3 7.6L166.3 7.6L166.3 68.2Q165.8 70.5 164.2 71.6Q162.6 72.7 159.1 72.7ZM220.3 92.9L220.3 92.9Q216.2 91.1 215.6 88.9Q214.9 86.7 216.6 83L216.6 83L241.7 26.9Q243.4 23 245.4 22.2Q247.5 21.5 251.6 23.1L251.6 23.1Q255.6 25 256.3 27.1Q256.9 29.2 255.3 32.7L255.3 32.7L230.1 89.2Q228.4 93.1 226.4 93.9Q224.4 94.7 220.3 92.9ZM235.4 52.4L229 69.6L205.5 33.8Q203.3 30.5 203.8 28.3Q204.2 26.1 207.7 23.8L207.7 23.8Q211.6 21.4 213.8 21.9Q215.9 22.5 218.1 25.9L218.1 25.9L235.4 52.4Z" } as const;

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
