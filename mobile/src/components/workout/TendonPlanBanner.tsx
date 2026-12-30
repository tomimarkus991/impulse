import React from "react";
import { View } from "react-native";
import { planBannerText, type PlanBanner } from "../../workout/loadPlan";
import { P } from "../P";
import { Icon, type IconName } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";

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
  loadStyle,
  onUse,
  onLater,
}: {
  banner: PlanBanner;
  /** The exercise's: added weight on bodyweight reads "+9 kg" */
  loadStyle: string;
  /** "Set up plan" or "Use 9 kg"; absent on a card that can't be changed */
  onUse?: () => void;
  /** "Not now" or "Not yet" */
  onLater?: () => void;
}) => {
  const { color, bg, icon, ink } = LOOK[banner.kind];
  const text = planBannerText(banner, loadStyle);
  const later = text.later && onLater ? text.later : undefined;
  const use = text.use && onUse ? text.use : undefined;
  return (
    <View
      className="gap-3 rounded-[14px] p-3.5 mt-1"
      // A thin rim in the banner's colour, at low opacity
      style={{ backgroundColor: bg, borderWidth: 1, borderColor: `${color}40` }}
    >
      <View className="flex-row items-start gap-3">
        <View
          className="items-center justify-center size-9 rounded-[10px]"
          style={{ backgroundColor: bg }}
        >
          <Icon name={icon} size={18} color={color} />
        </View>
        <View className="flex-1 gap-1">
          <P className="text-[16px] text-white" fontFamily="Rubik-SemiBold">
            {text.title}
          </P>
          {text.line && (
            <P className="text-[14px] text-[#c7c7cc]" style={{ lineHeight: 20 }}>
              {text.line}
            </P>
          )}
        </View>
      </View>
      {later || use ? (
        // Two equal buttons side by side across the banner
        <View className="flex-row gap-2.5">
          {later && (
            <RealButton
              title={later}
              accessibilityLabel={later}
              onPress={onLater}
              variant="neutral"
              size="md"
              className="flex-1"
            />
          )}
          {use && (
            <RealButton
              title={use}
              accessibilityLabel={use}
              onPress={onUse}
              color={color}
              textColor={ink}
              size="md"
              className="flex-1"
            />
          )}
        </View>
      ) : null}
    </View>
  );
};
