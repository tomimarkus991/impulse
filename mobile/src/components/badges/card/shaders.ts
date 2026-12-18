/**
 * The badge card's Skia shaders, moved from the materials prototype and tuned on device: one per
 * material, the Shiny glints and the Expert and Elite edge light.
 */
import type { MaterialName } from "../../../achievements/material";
import { LOOP } from "../effects/useCardMotion";

const HEAD = `
uniform float2 size;
uniform float2 tilt;
uniform float time;
float hash(float2 p) {
  float3 q = fract(float3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), u.x),
             mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), u.x), u.y);
}
float fbm(float2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}
`;

/** Chalk: dark slate dusted with gym chalk; fine powder in soft clouds, a matte sheen. */
const CHALK = `${HEAD}
half4 main(float2 p) {
  float2 uv = p / size.x;
  float layers = noise(float2(p.x * 0.02, p.y * 0.5)) * 0.5 + noise(p * 0.3) * 0.5;
  float3 c = float3(0.12, 0.13, 0.145) * (0.88 + 0.22 * layers);
  float cloud = smoothstep(0.4, 0.78, fbm(uv * 2.6 + float2(1.7, 4.2)));
  float speck = noise(p * 1.1) * 0.6 + noise(p * 0.45) * 0.4;
  float2 s = float2(uv.x * 0.7 + uv.y * 0.7, (uv.y - uv.x) * 5.0);
  float swipe = smoothstep(0.55, 0.85, fbm(s * float2(2.2, 1.0) + 9.0)) * cloud;
  float dust = cloud * (0.35 + 0.65 * speck) * 0.32 + swipe * speck * 0.3;
  c = mix(c, float3(0.9, 0.9, 0.88), clamp(dust, 0.0, 0.6));
  float2 l = float2(0.5, 0.3) + tilt * 0.35;
  c *= 0.85 + 0.3 * exp(-dot(uv - l, uv - l) * 3.0);
  return half4(half3(c), 1.0);
}`;

/** Steel: horizontally brushed steel; the highlight is a vertical streak that follows the tilt. */
const STEEL = `${HEAD}
half4 main(float2 p) {
  float2 uv = p / size;
  float brush = noise(float2(p.x * 0.015, p.y * 1.6)) * 0.6 + noise(float2(p.x * 0.04, p.y * 0.5)) * 0.4;
  float3 c = float3(0.42, 0.45, 0.49) * (0.72 + 0.32 * brush);
  float x = uv.x - 0.5 - tilt.x * 0.9;
  float streak = exp(-x * x * 18.0) * (0.55 + 0.45 * brush);
  float soft = exp(-pow(uv.y - 0.4 + tilt.y * 0.6, 2.0) * 4.0) * 0.18;
  c += float3(0.85, 0.88, 0.92) * (streak * 0.6 + soft);
  return half4(half3(c), 1.0);
}`;

/** Glass: frosted glass over soft colour; a bright rim catches the light on the tilted side. */
const GLASS = `${HEAD}
half4 main(float2 p) {
  float2 uv = p / size;
  float2 par = -tilt * 0.12;
  float t = time * 0.08;
  float3 c = float3(0.08, 0.12, 0.2);
  float2 b1 = float2(0.3 + 0.1 * sin(t * 2.0), 0.3 + 0.08 * cos(t * 3.0)) + par;
  float2 b2 = float2(0.75 + 0.08 * cos(t * 2.5), 0.55 + 0.1 * sin(t * 1.7)) + par;
  float2 b3 = float2(0.4 + 0.1 * cos(t * 1.3), 0.85 + 0.05 * sin(t * 2.2)) + par;
  c += float3(0.15, 0.55, 0.75) * exp(-length(uv - b1) * 4.0);
  c += float3(0.55, 0.3, 0.8) * exp(-length(uv - b2) * 4.0);
  c += float3(0.2, 0.7, 0.6) * exp(-length(uv - b3) * 4.5);
  c = mix(c, float3(0.85, 0.9, 0.95), 0.22) + (noise(p * 1.4) - 0.5) * 0.05;
  float2 d = min(uv, 1.0 - uv) * size / size.x;
  float edge = min(d.x, d.y);
  float2 n = normalize(uv - 0.5);
  float face = 0.5 + 0.5 * dot(n, normalize(tilt + float2(0.001, -0.3)));
  c += float3(1.0) * exp(-edge * 60.0) * (0.25 + 0.75 * face);
  return half4(half3(c), 1.0);
}`;

/** Gold: liquid gold, smooth and slow; it mirrors a bright band that slides with the tilt. */
const GOLD = `${HEAD}
float height(float2 uv, float t) {
  float2 q = uv * 1.3 + float2(t, -t * 0.7);
  return noise(q + noise(q * 0.7 + t) * 1.2) * 0.7 + noise(q * 2.1 - t) * 0.3;
}
float3 shade(float2 uv, float t) {
  float e = 0.01;
  float h = height(uv, t);
  float2 g = float2(h - height(uv + float2(e, 0.0), t), h - height(uv + float2(0.0, e), t)) * 22.0;
  float3 n = normalize(float3(g, 1.0));
  float3 r = reflect(float3(0.0, 0.0, -1.0), n);
  float2 env = r.xy * 1.6 + uv * float2(0.5, 0.8) - float2(0.25, 0.55) - tilt * 0.9;
  float sky = smoothstep(0.7, -0.7, env.y);
  float band = exp(-pow(env.x * 0.6 + env.y * 0.8, 2.0) * 7.0);
  float3 c = mix(float3(0.3, 0.16, 0.03), float3(0.88, 0.62, 0.2), sky);
  return c + float3(1.0, 0.9, 0.62) * band * 0.75;
}
half4 main(float2 p) {
  float2 uv = p / size.x;
  float k = time / ${LOOP}.0;
  float3 c = mix(shade(uv, time * 0.04), shade(uv, (time - ${LOOP}.0) * 0.04), k);
  return half4(half3(c), 1.0);
}`;

/** Titanium: anodized titanium; thin-film colours shift through blue, violet and gold with the tilt. */
const TITANIUM = `${HEAD}
half4 main(float2 p) {
  float2 uv = p / size.x;
  float t = time * 0.03;
  float brush = noise(float2(p.x * 0.015, p.y * 1.4));
  float film = fbm(uv * 2.2 + t) * 0.7 + uv.y * 0.35 + dot(tilt, float2(0.45, -0.35))
             + length(uv - 0.5 - tilt * 0.25) * 0.4;
  float3 c = 0.5 + 0.5 * cos(6.2831 * (film + float3(0.55, 0.68, 0.85)));
  c = mix(float3(0.3, 0.32, 0.36), c, 0.78) * (0.8 + 0.25 * brush);
  float x = uv.x - 0.5 - tilt.x * 0.8;
  c += float3(1.0) * exp(-x * x * 22.0) * 0.35 * (0.5 + 0.5 * brush);
  return half4(half3(c), 1.0);
}`;

/** Flames: rising from the bottom of a dark card, leaning with the tilt, with drifting embers. */
const FLAMES = `${HEAD}
float flame(float2 uv, float H, float t) {
  float y = H - uv.y;
  float2 q = float2(uv.x - tilt.x * 0.3 * y, y);
  float n1 = fbm(float2(q.x * 3.0, q.y * 2.0 - t * 0.9));
  float n2 = fbm(float2(q.x * 5.0 + n1 * 1.5, q.y * 3.0 - t * 1.5));
  return clamp(n2 * 1.25 - y * 1.05 + 0.05, 0.0, 1.0) * (0.75 + 0.25 * n1);
}
half4 main(float2 p) {
  float2 uv = p / size.x;
  float H = size.y / size.x;
  float k = time / ${LOOP}.0;
  float f = mix(flame(uv, H, time), flame(uv, H, time - ${LOOP}.0), k);
  float3 c = float3(0.06, 0.025, 0.02);
  float3 fire = mix(float3(0.5, 0.06, 0.02), float3(1.0, 0.45, 0.08), smoothstep(0.15, 0.5, f));
  fire = mix(fire, float3(1.0, 0.88, 0.6), smoothstep(0.55, 0.9, f));
  c = mix(c, fire, smoothstep(0.04, 0.3, f));
  float y = H - uv.y;
  float2 g = float2(uv.x * 7.0 - tilt.x * y * 2.0, (y - time * 0.12) * 7.0);
  float2 cell = floor(g);
  float r = hash(cell);
  float2 d = fract(g) - float2(0.25 + 0.5 * hash(cell + 5.0), 0.5);
  float ember = step(0.6, r) * exp(-dot(d, d) * 900.0) * (0.6 + 0.4 * sin(time * 6.0 + r * 30.0));
  c += float3(1.0, 0.55, 0.15) * ember * smoothstep(H, 0.2, y);
  return half4(half3(c), 1.0);
}`;

/** Marble: black with thin cream veins; polished, so a soft reflection band slides with the tilt. */
const MARBLE = `${HEAD}
half4 main(float2 p) {
  float2 uv = p / size.x;
  float2 q = uv * 2.2;
  float w = fbm(q + fbm(q * 1.5 + 2.0) * 1.8);
  float vein = pow(1.0 - abs(sin(uv.x * 3.0 + uv.y * 1.5 + w * 4.0)), 18.0);
  float vein2 = pow(1.0 - abs(sin(uv.x * 7.0 - uv.y * 4.0 + w * 7.0)), 40.0);
  float3 c = float3(0.05, 0.055, 0.06) + float3(0.06) * w;
  c += float3(0.86, 0.79, 0.62) * (vein * 0.75 + vein2 * 0.3);
  float b = uv.x * 0.8 + uv.y * 0.6 - 0.8 - tilt.x * 0.8 + tilt.y * 0.5;
  c += float3(1.0) * exp(-b * b * 25.0) * 0.12;
  return half4(half3(c), 1.0);
}`;

/** Carbon: carbon fibre twill; the two weave directions trade the light as the phone tilts. */
const CARBON = `${HEAD}
half4 main(float2 p) {
  float2 uv = p / size.x;
  float2 g = p / 7.0;
  float2 cell = floor(g);
  float2 f = fract(g);
  float dir = mod(floor((cell.x + cell.y) * 0.5), 2.0);
  float across = dir < 0.5 ? f.y : f.x;
  float along = dir < 0.5 ? f.x : f.y;
  float bump = sin(across * 3.14159);
  float fib = 0.85 + 0.15 * noise(float2(along * 2.0, across * 20.0) + cell * 7.0);
  float2 L = tilt * 1.6 + float2(0.35, -0.5);
  float sheen = clamp(dir < 0.5 ? abs(L.x) : abs(L.y), 0.0, 1.0);
  float3 c = float3(0.045, 0.05, 0.055) + float3(0.24, 0.26, 0.29) * sheen * bump * fib;
  float b = uv.x * 0.7 + uv.y * 0.7 - 0.9 - tilt.x * 0.8 + tilt.y * 0.6;
  c += float3(0.9) * exp(-b * b * 20.0) * 0.08;
  return half4(half3(c), 1.0);
}`;

/** Ice: cracked ice; facets catch the light one by one with the tilt, the cracks sit at depth. */
const ICE = `${HEAD}
half4 main(float2 p) {
  float2 uv = p / size.x;
  float2 g = (uv + tilt * 0.03) * 4.0;
  float2 id = floor(g);
  float2 f = fract(g);
  float d1 = 8.0;
  float d2 = 8.0;
  float2 best = float2(0.0);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      float2 o = float2(float(i), float(j));
      float2 pt = o + float2(hash(id + o), hash(id + o + 17.0));
      float d = length(pt - f);
      if (d < d1) { d2 = d1; d1 = d; best = id + o; } else if (d < d2) { d2 = d; }
    }
  }
  float crack = 1.0 - smoothstep(0.0, 0.06, d2 - d1);
  float depth = fbm(uv * 3.0 - tilt * 0.15);
  float3 c = mix(float3(0.42, 0.62, 0.78), float3(0.86, 0.94, 0.99), depth);
  float facet = hash(best);
  c += float3(0.15, 0.2, 0.25) * pow(0.5 + 0.5 * sin(facet * 30.0 + tilt.x * 5.0 - tilt.y * 4.0), 6.0);
  c = mix(c, float3(1.0), crack * 0.7);
  c += (noise(p * 0.9) - 0.5) * 0.04;
  return half4(half3(c), 1.0);
}`;

/** Aurora: northern lights over a night sky; the curtains sway and shift with the tilt. */
const AURORA = `${HEAD}
half4 main(float2 p) {
  float2 uv = p / size.x;
  float H = size.y / size.x;
  float w = 6.2832 / ${LOOP}.0;
  float3 c = mix(float3(0.01, 0.02, 0.06), float3(0.03, 0.07, 0.15), uv.y / H);
  float2 sg = floor(p * 0.5);
  c += float3(0.8) * step(0.996, hash(sg)) * (0.5 + 0.5 * sin(time * w * 3.0 + hash(sg + 3.0) * 6.28));
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float y0 = 0.4 + fi * 0.25 + 0.07 * sin(uv.x * 3.0 + time * w + fi * 2.0)
             + 0.04 * sin(uv.x * 7.0 - time * w * 2.0 + fi) - tilt.y * 0.08 * (fi + 1.0);
    float dy = uv.y - y0;
    float band = dy < 0.0 ? exp(dy * 7.0) : exp(-dy * 70.0);
    float streak = 0.5 + 0.5 * noise(float2((uv.x + tilt.x * 0.08 * (fi + 1.0)) * 30.0, fi * 7.0));
    float3 col = mix(float3(0.15, 0.95, 0.55), float3(0.55, 0.25, 0.85), clamp(-dy * 3.0, 0.0, 1.0));
    c += col * band * streak * 0.5;
  }
  return half4(half3(c), 1.0);
}`;

/** Pool: on the bottom of a pool, light caustics ripple over the tiles, shifting with the tilt. */
const POOL = `${HEAD}
float caus(float2 q, float t) {
  float r1 = 1.0 - abs(noise(q + float2(t * 0.35, t * 0.2)) * 2.0 - 1.0);
  float r2 = 1.0 - abs(noise(q * 1.4 + float2(-t * 0.3, t * 0.25) + 5.0) * 2.0 - 1.0);
  return pow(r1, 6.0) * 0.5 + pow(r2, 6.0) * 0.4 + pow(r1 * r2, 4.0) * 0.6;
}
half4 main(float2 p) {
  float2 uv = p / size.x;
  float H = size.y / size.x;
  float2 q = uv * 5.0 + tilt * 0.25;
  float v = mix(caus(q, time), caus(q, time - ${LOOP}.0), time / ${LOOP}.0);
  float3 c = mix(float3(0.0, 0.22, 0.34), float3(0.05, 0.5, 0.6), 1.0 - uv.y / H * 0.7);
  c += float3(0.7, 0.95, 1.0) * v * 0.6;
  return half4(half3(c), 1.0);
}`;

/** Damascus steel: folded wavy layers, with a highlight streak that follows the tilt. */
const DAMASCUS = `${HEAD}
half4 main(float2 p) {
  float2 uv = p / size.x;
  float w = fbm(uv * float2(2.2, 1.4)) * 2.2 + fbm(uv * 4.0 + 3.0) * 0.6;
  float layers = sin((uv.x * 1.2 + uv.y * 0.4 + w) * 34.0);
  float3 c = mix(float3(0.16, 0.17, 0.19), float3(0.62, 0.64, 0.68), smoothstep(-0.6, 0.6, layers));
  c *= 0.85 + 0.2 * noise(float2(p.x * 0.02, p.y * 1.2));
  float x = uv.x - 0.5 - tilt.x * 0.9;
  c += float3(0.8, 0.83, 0.88) * exp(-x * x * 14.0) * 0.35;
  return half4(half3(c), 1.0);
}`;

/** Shiny, large cards only: sparse glints that flash when the tilt lines up with them. */
const GLINTS = `${HEAD}
half4 main(float2 p) {
  float2 g = p / size.x * 6.0;
  float2 cell = floor(g);
  float2 f = fract(g) - 0.5;
  float r = hash(cell);
  float2 d = f - (float2(hash(cell + 3.0), hash(cell + 7.0)) - 0.5) * 0.5;
  float face = 0.5 + 0.5 * sin(r * 40.0 + tilt.x * 6.0 - tilt.y * 5.0 + time * (0.5 + r));
  float flash = pow(face, 16.0) * step(0.55, r);
  float star = 0.003 / (abs(d.x * d.y) + 0.003) * exp(-length(d) * 10.0);
  float v = clamp(star * flash * 1.4, 0.0, 1.0);
  return half4(half3(v), half(v));
}`;

/**
 * Expert and Elite only, on top of any material: a light that runs around the card's edge.
 * Expert has one soft white light; Elite has two warmer, brighter ones going twice as fast.
 * Both come round a whole number of times per loop, so the clock's restart doesn't show.
 */
const EDGE = `
uniform float2 size;
uniform float time;
uniform float level;
uniform float radius;
half4 main(float2 p) {
  float2 c = size * 0.5;
  float2 q = abs(p - c) - (c - float2(radius));
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  float line = exp(-abs(d + 1.5) * 0.9);
  float glow = exp(-abs(d) * 0.12) * 0.35;
  float a = atan(p.y - c.y, p.x - c.x);
  float elite = step(1.5, level);
  float turn = a - time * 6.2832 / ${LOOP}.0 * (1.0 + elite);
  float light = pow(0.5 + 0.5 * cos(turn * (1.0 + elite)), 14.0);
  float3 col = mix(float3(0.95, 0.97, 1.0), float3(1.0, 0.86, 0.55), elite);
  float v = (line + glow) * light * (0.8 + 0.5 * elite);
  return half4(half3(col * v), half(v));
}`;

export const MATERIAL_SHADER: Record<MaterialName, string> = {
  Chalk: CHALK,
  Steel: STEEL,
  Glass: GLASS,
  Flames: FLAMES,
  Gold: GOLD,
  Titanium: TITANIUM,
  Marble: MARBLE,
  Carbon: CARBON,
  Ice: ICE,
  Aurora: AURORA,
  Pool: POOL,
  Damascus: DAMASCUS,
};

export { GLINTS, EDGE };
