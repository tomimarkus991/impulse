import clsx from "clsx";
import { GestureResponderEvent, Pressable, View } from "react-native";
import { SelectEvent } from "../../db/types";
import { Icon } from "../ui/Icon";
import { Lip } from "../ui/Lip";
import { useEvent } from "../../hooks/EventContext";
import { isRestPreset } from "../../utils/presets";
import { isMissed, outcomeIcon, outcomeTag } from "../../workout/eventOutcome";
import { ymd } from "../../workout/guardrails/history";
import { resolveEventPreset } from "../../workout/planWorkout";
import { pillReadiness, withReadinessLabel } from "../../workout/readiness";
import { pillRpe, rpeInfo, withRpeLabel } from "../../workout/rpe";
import { Battery } from "../workout/Battery";
import { P } from "../P";

interface Props extends SelectEvent {
  onPress: ((event: GestureResponderEvent) => void) | undefined;
}

export const CalendarEvent = ({ onPress, ...event }: Props) => {
  const { id, color, title } = event;
  const { workoutStatus, workoutReadiness, workoutRpe, presets, isUnwellDay } = useEvent();
  const textColor = color === "#eab308" ? "#121212" : "#FFFFFF";
  const status = workoutStatus.get(id);
  // Trained days look like planned ones; only a plan that didn't happen is struck through
  const missed = isMissed(status, isRestPreset(resolveEventPreset(event, presets) ?? event));
  const tag = outcomeTag(status);
  const icon = outcomeIcon(status);
  const readinessValue = workoutReadiness.get(id);
  // The corner holds one mark: a sick or injured icon wins over the battery
  const readiness = pillReadiness(icon, readinessValue);
  const rpeValue = workoutRpe.get(id);
  const rpe = pillRpe(icon, rpeValue);
  // A day under an Unwell log shows the blanket; sick or injured wins over it
  const unwell = !icon && isUnwellDay(ymd(new Date(event.start)));
  // A pill with marks grows a little, so they sit over space instead of over the title
  const hasMarks = !!icon || unwell || !!readiness || rpe != null;
  return (
    <Pressable
      onPress={onPress}
      key={id}
      accessibilityLabel={withRpeLabel(withReadinessLabel(title, readinessValue), rpeValue)}
      className="mb-1"
      android_ripple={{ color: "transparent" }}
    >
      <View className="relative">
        {/* A darker lip gives the pill depth, like the RealButtons */}
        <Lip
          lip={2}
          color={color}
          lipColor="rgba(0,0,0,0.35)"
          radius={6}
          style={missed ? { opacity: 0.45 } : undefined}
          faceClassName={clsx(
            "px-[0.3rem] justify-center items-center flex-row gap-0.5",
            hasMarks && "pt-2 pb-1"
          )}
        >
          <P
            className="text-sm"
            fontFamily="Rubik-Medium"
            style={{ color: textColor, textDecorationLine: missed ? "line-through" : "none" }}
          >
            {event.trip ? `✈ ${title}` : title}
          </P>
        </Lip>
        {/* One top-right group, read like the week chip: battery, then effort. A sick or injured
            icon takes the same corner, and those days have neither. */}
        {hasMarks && (
          <View
            className="absolute -top-1.5 -right-1 flex-row items-center"
            style={{ gap: 2 }}
            accessible={false}
          >
            {icon && <Icon name={icon} size={16} />}
            {unwell && <Icon name="unwell" size={16} accessibilityLabel="Unwell" />}
            {readiness && (
              // A dark backing so the battery reads on any pill colour; below 16px its fill vanishes
              <View style={{ backgroundColor: "#121212", borderRadius: 4, padding: 1.5 }}>
                <Battery level={readiness} width={16} />
              </View>
            )}
            {rpe != null && (
              <View
                className="items-center justify-center"
                style={{
                  minWidth: 13,
                  height: 13,
                  borderRadius: 4,
                  paddingHorizontal: 2,
                  backgroundColor: rpeInfo(rpe).color,
                }}
              >
                <P className="text-[9px]" fontFamily="Rubik-Bold" style={{ color: "#000" }}>
                  {rpe}
                </P>
              </View>
            )}
          </View>
        )}
      </View>
      {tag && (
        <P
          className="text-[11px] text-center mt-0.5"
          numberOfLines={1}
          style={{ color: "#a1a1a6" }}
        >
          {tag}
        </P>
      )}
    </Pressable>
  );
};
