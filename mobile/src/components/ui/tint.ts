/** The dark chip face the tints are laid over */
export const FACE = "#3a3a39";

/** `color` laid at `alpha` over the dark chip face, as one solid colour (the lip darkens it) */
export const tint = (color: string, alpha = 0.17) => {
  const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const [face, top] = [rgb(FACE), rgb(color)];
  return `#${face
    .map((f, i) =>
      Math.round(f + (top[i] - f) * alpha)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
};
