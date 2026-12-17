import React from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { bodySpots, spotPoints, type BodyRow, type SpotPoint } from "../../workout/bodySpots";
import { painInfo } from "../../workout/pain";
import { P } from "../P";
import { Chevron } from "./parts";
import { barPath, OFF_BLUE } from "./SpotChart";

const W = 56;
const H = 18;
const SLOTS = 5;
const BAR = 4;

/** The spot's last 5 days, the newest on the right */
const MiniChart = ({ points }: { points: SpotPoint[] }) => {
  const last = points.slice(-SLOTS);
  const slot = W / SLOTS;
  return (
    <Svg width={W} height={H}>
      {last.map((p, i) => {
        const cx = (SLOTS - last.length + i) * slot + slot / 2;
        if (p.off) {
          return (
            <Circle
              key={p.date}
              cx={cx}
              cy={H - 4.25}
              r={3.5}
              fill="none"
              stroke={OFF_BLUE}
              strokeWidth={1.5}
            />
          );
        }
        const color = painInfo(p.score).color;
        const top = H - Math.max((p.score / 10) * H, 3);
        return p.ongoing ? (
          <Path
            key={p.date}
            d={barPath(cx - BAR / 2 + 0.75, BAR - 1.5, top + 0.75, H, 2)}
            fill="none"
            stroke={color}
            strokeWidth={1.5}
          />
        ) : (
          <Path key={p.date} d={barPath(cx - BAR / 2, BAR, top, H, 2)} fill={color} />
        );
      })}
    </Svg>
  );
};

/** Spots felt in the last 8 weeks as Watch out rows (spec 1.5) */
export const BodySpotRows = ({
  rows,
  now,
  onOpen,
  divideFirst,
}: {
  rows: BodyRow[];
  now: Date;
  onOpen: (key: string) => void;
  /** Rows sit under warnings, so the first one needs a divider too */
  divideFirst: boolean;
}) => (
  <>
    {bodySpots(rows, now).map((s, i) => (
      <Pressable
        key={s.key}
        accessibilityRole="button"
        accessibilityLabel={`${s.label}${s.ongoing ? ", still there" : ""}`}
        onPress={() => onOpen(s.key)}
        className={`flex-row items-center gap-2.5 active:opacity-60 ${i > 0 || divideFirst ? "mt-3 pt-3 border-t border-[#2c2c2b]" : ""}`}
      >
        <P className="flex-1 text-[15px]" fontFamily="Rubik-SemiBold" numberOfLines={1}>
          {s.label}
        </P>
        {s.ongoing && (
          <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: "#dc262633" }}>
            <P className="text-[12px]" style={{ color: "#ff8a8a" }} fontFamily="Rubik-Medium">
              still there
            </P>
          </View>
        )}
        <MiniChart points={spotPoints(rows, s.key, now)} />
        <Chevron />
      </Pressable>
    ))}
  </>
);
