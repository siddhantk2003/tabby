import { ImageResponse } from "next/og";

/** The tabby "t" mark, drawn in code so every icon size stays crisp. Colors match theme tokens. */
export function appIcon(size: number, { maskable = false } = {}) {
  // Maskable icons get cropped to a circle on Android; keep the mark inside the safe zone.
  const inset = maskable ? size * 0.2 : 0;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: maskable ? "#f4a26b" : "transparent" }}>
        <div
          style={{
            margin: inset,
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#f4a26b",
            borderRadius: maskable ? 0 : size * 0.22,
            color: "#1a1a1a",
            fontSize: (size - inset * 2) * 0.62,
            fontWeight: 900,
            fontFamily: "sans-serif",
          }}
        >
          t
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
