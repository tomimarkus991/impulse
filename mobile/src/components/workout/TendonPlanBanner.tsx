import React from "react";
import { Pressable, View } from "react-native";
import { planBannerText, type PlanBanner } from "../../workout/loadPlan";
import { P } from "../P";
import { Icon, type IconName } from "../ui/Icon";

/** Each banner's colour, its tint, its icon and the text on its filled button */
const LOOK: Record<PlanBanner["kind"], { color: string; bg: string; icon: IconName; ink: string }> =
  {
    offer: { color: "#64d2ff", bg: "rgba(100,210,255,0.12)", icon: "trend", ink: "#04222e" },
    due: { color: "#30D158", bg: "rgba(48,209,88,0.12)", icon: "arrow-up", ink: "#08240f" },
    held: { color: "#FF9F0A", bg: "rgba(255,159,10,0.12)", icon: "pause", ink: "#2e1c02" },
    reached: { color: "#30D158", bg: "rgba(48,209,88,0.12)", icon: "check-circle", ink: "#08240f" },
  };

/**
 * A tendon plan's banner on a workout card, where the step strip sits: the offer to set one up,
 * a due step, a held step or a reached target. The same tinted strip and icon tile as the step
 * strip and the finish page's rows.
 */
export const TendonPlanBanner = ({
  banner,
  onUse,
  onLater,
}: {
  banner: PlanBanner;
  /** "Set up plan" or "Use 9 kg"; absent on a card that can't be changed */
  onUse?: () => void;
  /** "Not now" or "Not yet" */
  onLater?: () => void;
}) => {
  const { color, bg, icon, ink } = LOOK[banner.kind];
  const text = planBannerText(banner);
  return (
    <View className="gap-2 rounded-[12px] px-2.5 py-2 mt-1" style={{ backgroundColor: bg }}>
      <View className="flex-row items-start gap-2.5">
        <View
          className="items-center justify-center size-7 rounded-[8px]"
          style={{ backgroundColor: bg }}
        >
          <Icon name={icon} size={16} color={color} />
        </View>
        <View className="flex-1 gap-0.5">
          <P className="text-[14px] text-white" fontFamily="Rubik-Medium">
            {text.title}
          </P>
          {text.line && <P className="text-[12px] text-[#a1a1a6]">{text.line}</P>}
        </View>
      </View>
      {(text.use && onUse) || (text.later && onLater) ? (
        <View className="flex-row items-center justify-end gap-3">
          {text.later && onLater && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={text.later}
              onPress={onLater}
              hitSlop={8}
              className="px-1 active:opacity-60"
            >
              <P className="text-[13px] text-[#a1a1a6]" fontFamily="Rubik-Medium">
                {text.later}
              </P>
            </Pressable>
          )}
          {text.use && onUse && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={text.use}
              onPress={onUse}
              hitSlop={6}
              className="rounded-[8px] px-2.5 py-1 active:opacity-70"
              style={{ backgroundColor: color }}
            >
              <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color: ink }}>
                {text.use}
              </P>
            </Pressable>
          )}
        </View>
      ) : null}
    </View>
  );
};
