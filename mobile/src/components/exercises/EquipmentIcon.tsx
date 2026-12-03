import React from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import type { Equipment } from "../../workout/exerciseFilter";

/** Line icons on a 24 × 24 grid, drawn for the equipment filter. */
const SHAPES: Record<Equipment, React.ReactNode> = {
  bodyweight: (
    <>
      <Circle cx={16} cy={5} r={2.4} />
      <Path d="M4 19 L12 15 L18 16 L21 19" />
      <Path d="M12 15 L15 9 L20 11" />
      <Path d="M15 9 L11 8" />
    </>
  ),
  dumbbell: (
    <>
      <Rect x={2.5} y={8} width={3} height={8} rx={1} />
      <Rect x={5.5} y={6} width={3} height={12} rx={1} />
      <Rect x={15.5} y={6} width={3} height={12} rx={1} />
      <Rect x={18.5} y={8} width={3} height={8} rx={1} />
      <Path d="M8.5 12h7" />
    </>
  ),
  barbell: (
    <>
      <Path d="M1.5 12h21" />
      <Rect x={4} y={6.5} width={2.5} height={11} rx={0.8} />
      <Rect x={6.5} y={8} width={2} height={8} rx={0.8} />
      <Rect x={17.5} y={6.5} width={2.5} height={11} rx={0.8} />
      <Rect x={15.5} y={8} width={2} height={8} rx={0.8} />
    </>
  ),
  kettlebell: (
    <>
      <Path d="M8 9V7a4 4 0 0 1 8 0v2" />
      <Path d="M6.5 10.5h11a6.5 6.5 0 0 1-11 0z" />
      <Circle cx={12} cy={15} r={6} />
    </>
  ),
  cable: (
    <>
      <Path d="M4 2v20M4 3h10" />
      <Circle cx={14} cy={5} r={2} />
      <Path d="M15.5 6.5 18 15" />
      <Path d="M15.5 15h5l-1 3h-3z" />
    </>
  ),
  machine: (
    <>
      <Path d="M3 21V3h4v18M3 21h18M7 8h6M17 21v-7h-7v-3" />
      <Rect x={4} y={12} width={2} height={2} rx={0.3} />
      <Rect x={4} y={15} width={2} height={2} rx={0.3} />
      <Rect x={4} y={18} width={2} height={2} rx={0.3} />
    </>
  ),
  bands: <Path d="M5 8c0-3 14-3 14 0s-2 5-7 8-7 5-7 1 2-6 7-9 7-3 7 0" />,
  other: (
    <>
      <Circle cx={6} cy={12} r={1.6} />
      <Circle cx={12} cy={12} r={1.6} />
      <Circle cx={18} cy={12} r={1.6} />
    </>
  ),
};

export const EquipmentIcon = ({
  equipment,
  size = 30,
  color = "#E5E5E7",
}: {
  equipment: Equipment;
  size?: number;
  color?: string;
}) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={1.7}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {SHAPES[equipment]}
  </Svg>
);
