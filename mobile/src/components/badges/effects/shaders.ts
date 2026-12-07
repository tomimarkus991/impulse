import { Skia, type SkRuntimeEffect } from "@shopify/react-native-skia";

/**
 * Spec 1 Foil: an etched pattern (a diamond lattice over fine diagonal lines) whose colour runs
 * with the tilt, brightest under a sheen that slides as the phone tilts. `palette` 0 rainbow,
 * 1 gold, 2 prism (rainbow, stronger). Output is premultiplied, drawn with a screen blend.
 */
const FOIL = `
uniform float2 size;
uniform float2 tilt;
uniform float time;
uniform float palette;

float3 hue(float h) {
  float3 k = abs(fract(h + float3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0;
  return clamp(k, 0.0, 1.0);
}

half4 main(float2 p) {
  float2 uv = p / size;
  float2 q = p * 0.11;
  float lattice = abs(fract(q.x + q.y) - 0.5) + abs(fract(q.x - q.y) - 0.5);
  float etch = smoothstep(0.82, 1.0, lattice);
  float lines = 0.5 + 0.5 * sin((p.x - p.y) * 0.9);
  float pattern = max(etch, lines * 0.22);
  float band = uv.x * 0.6 + uv.y * 0.8 + tilt.x * 0.5 - tilt.y * 0.4 + time * 0.04;
  float3 rainbow = hue(fract(band));
  float3 gold = mix(float3(0.55, 0.38, 0.08), float3(1.0, 0.88, 0.45), 0.5 + 0.5 * sin(band * 6.2831));
  float3 c = palette > 0.5 && palette < 1.5 ? gold : rainbow;
  float d = (uv.x - 0.5 - tilt.x * 0.6) + (uv.y - 0.5 + tilt.y * 0.6) * 0.5;
  float sheen = exp(-d * d * 18.0);
  float strength = palette > 1.5 ? 0.3 : 0.18;
  float a = pattern * (strength + 0.5 * sheen);
  return half4(half3(c * a), half(a));
}
`;

let foil: SkRuntimeEffect | null | undefined;
/** The compiled foil shader, or null when it doesn't compile (the card then shows no foil). */
export const foilEffect = () => {
  if (foil === undefined) {
    foil = Skia.RuntimeEffect.Make(FOIL);
    if (!foil) console.warn("Badge foil shader failed to compile");
  }
  return foil;
};
