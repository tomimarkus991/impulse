/** The badge card's Skia layers: the material, the Shiny glints and the Expert and Elite edge light. */
import { Group, Rect, Shader, Skia, type SkRuntimeEffect } from "@shopify/react-native-skia";
import { useDerivedValue } from "react-native-reanimated";
import type { MaterialName } from "../../../achievements/material";
import type { CardMotion } from "../effects/useCardMotion";
import { EDGE, GLINTS, MATERIAL_SHADER } from "./shaders";

const compiled = new Map<string, SkRuntimeEffect | null>();
const effectOf = (name: string, source: string) => {
  if (!compiled.has(name)) {
    const e = Skia.RuntimeEffect.Make(source);
    if (!e) console.warn(`Badge shader ${name} failed to compile`);
    compiled.set(name, e);
  }
  return compiled.get(name) ?? null;
};

/** The card's material. `still` draws one fixed frame (grid and thumb cards). */
export const MaterialLayer = ({
  material,
  width,
  height,
  m,
  still,
}: {
  material: MaterialName;
  width: number;
  height: number;
  m: CardMotion;
  still?: boolean;
}) => {
  const effect = effectOf(material, MATERIAL_SHADER[material]);
  // Only the shared values go into the worklet: `m` also holds a React element
  const { t, tx, ty } = m;
  const uniforms = useDerivedValue(() => ({
    size: [width, height],
    tilt: still ? [0, 0] : [tx.value, ty.value],
    time: still ? 0 : t.value,
  }));
  if (!effect) return null;
  return (
    <Rect x={0} y={0} width={width} height={height}>
      <Shader source={effect} uniforms={uniforms} />
    </Rect>
  );
};

/** Shiny, large cards only: glints that flash as the tilt lines up with them. */
export const GlintLayer = ({
  width,
  height,
  m,
}: {
  width: number;
  height: number;
  m: CardMotion;
}) => {
  const effect = effectOf("Glints", GLINTS);
  // Only the shared values go into the worklet: `m` also holds a React element
  const { t, tx, ty } = m;
  const uniforms = useDerivedValue(() => ({
    size: [width, height],
    tilt: [tx.value, ty.value],
    time: t.value,
  }));
  if (!effect) return null;
  return (
    <Group blendMode="plus">
      <Rect x={0} y={0} width={width} height={height}>
        <Shader source={effect} uniforms={uniforms} />
      </Rect>
    </Group>
  );
};

/** Expert (1) and Elite (2): a light that runs around the card's edge. */
export const EdgeLight = ({
  level,
  width,
  height,
  radius,
  m,
}: {
  level: 1 | 2;
  width: number;
  height: number;
  radius: number;
  m: CardMotion;
}) => {
  const effect = effectOf("Edge", EDGE);
  // Only the shared values go into the worklet: `m` also holds a React element
  const { t } = m;
  const uniforms = useDerivedValue(() => ({
    size: [width, height],
    time: t.value,
    level,
    radius,
  }));
  if (!effect) return null;
  return (
    <Group blendMode="plus">
      <Rect x={0} y={0} width={width} height={height}>
        <Shader source={effect} uniforms={uniforms} />
      </Rect>
    </Group>
  );
};
