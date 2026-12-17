import { format } from "date-fns";
import React, { useRef } from "react";
import { Pressable, View } from "react-native";
import { recordOverride } from "../../db/guardrails";
import {
  anywayLabel,
  insteadLabel,
  noPastLine,
  pastLine,
  why,
} from "../../workout/guardrails/copy";
import { fromYmd } from "../../workout/guardrails/history";
import type { Watched } from "../../workout/guardrails/index";
import type { PastTimes } from "../../workout/guardrails/pastTimes";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { SEVERITY_COLOR } from "./colors";

/**
 * The sheet behind a keep button (spec 1.5): the user's own past times that went wrong (C), or a
 * plain risk warning without them (D). "Anyway" records an override before `onAnyway`. Not for a
 * dropped-out warning, whose keep button needs no sheet (spec 2.4).
 */
export const OverrideSheet = ({
  warning: w,
  past,
  onFix,
  onAnyway,
  onClose,
}: {
  warning: Watched;
  past: PastTimes;
  onFix: () => void;
  onAnyway: () => void;
  onClose: () => void;
}) => {
  // One tap: a second before the sheet closes would record the override or apply the fix twice
  const busy = useRef(false);
  const once = (run: () => void) => () => {
    if (busy.current) return;
    busy.current = true;
    run();
  };
  const withPast = past.wrong.length > 0;
  const title = withPast
    ? "Last time you did this"
    : w.rule === "rampUp"
      ? "Risky comeback"
      : w.title;
  return (
    <Sheet visible onClose={onClose}>
      <View className="gap-3">
        <View className="flex-row items-center gap-2">
          <Icon name="warning" size={22} color={SEVERITY_COLOR.amber} />
          <P
            className="flex-shrink text-[20px]"
            style={{ color: SEVERITY_COLOR.amber }}
            fontFamily="Rubik-SemiBold"
          >
            {title}
          </P>
        </View>
        {withPast ? (
          <>
            <P className="text-[15px]" style={{ color: "#e5e5ea" }}>
              {pastLine(w, past)}
            </P>
            <View className="rounded-[18px] bg-[#2c2c2b] p-3 gap-3">
              {past.wrong.map((p, i) => {
                const tone = SEVERITY_COLOR[p.tone];
                return (
                  <View key={`${p.date}-${i}`} className="flex-row gap-2.5">
                    <View
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 3.5,
                        marginTop: 7,
                        backgroundColor: tone,
                      }}
                    />
                    <View className="flex-1">
                      <P className="text-[15px]" fontFamily="Rubik-SemiBold">
                        {format(fromYmd(p.date), "MMM yyyy")}
                      </P>
                      {!!p.before && <P className="text-[14px] text-[#a1a1a6]">{p.before}</P>}
                      <P className="text-[14px]" style={{ color: tone }}>
                        {p.outcome}
                      </P>
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        ) : (
          <>
            <P className="text-[15px]" style={{ color: "#e5e5ea" }}>
              {why(w)}
            </P>
            <P className="text-[14px] text-[#a1a1a6]">{noPastLine(w)}</P>
          </>
        )}
        <View className="gap-1 mt-2">
          {w.fix && <RealButton variant="success" title={insteadLabel(w)} onPress={once(onFix)} />}
          <Pressable
            accessibilityRole="button"
            onPress={once(() => {
              recordOverride(w.key, w.level);
              onAnyway();
            })}
            className="items-center py-3 active:opacity-60"
          >
            <P className="text-[15px]" style={{ color: "#FF453A" }} fontFamily="Rubik-Medium">
              {anywayLabel(w)}
            </P>
          </Pressable>
        </View>
      </View>
    </Sheet>
  );
};
