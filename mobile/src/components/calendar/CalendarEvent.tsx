import clsx from "clsx";
import { GestureResponderEvent, Pressable, View } from "react-native";
import { SelectEvent } from "../../db/types";
import { Icon } from "../ui/Icon";
import { Lip } from "../ui/Lip";
import { useEvent } from "../../hooks/EventContext";
import { isRestPreset } from "../../utils/presets";
import { endedBeforeToday, isMissed, outcomeIcon, outcomeTag } from "../../workout/eventOutcome";
import { resolveEventPreset } from "../../workout/planWorkout";
import { pillReadiness, withReadinessLabel } from "../../workout/readiness";
import { pillRpe, rpeInfo, withRpeLabel } from "../../workout/rpe";
import { Battery } from "../workout/Battery";
import { P } from "../P";
import { PillTitle } from "./PillTitle";

interface Props extends SelectEvent {
  onPress: ((event: GestureResponderEvent) => void) | undefined;
  /** In the week's last column, where marks hanging past the pill's right edge leave the screen */
  atEdge?: boolean;
}

export const CalendarEvent = ({ onPress, atEdge = false, ...event }: Props) => {
  const { id, color, title } = event;
  const { workoutStatus, workoutReadiness, workoutRpe, presets } = useEvent();
  const textColor = color === "#eab308" ? "#121212" : "#FFFFFF";
  const status = workoutStatus.get(id);
  // Trained days look like planned ones; only a plan that didn't happen is struck through, which
  // includes a routine's past day with nothing saved on it
  const routine = resolveEventPreset(event, presets);
  const missed = isMissed(
    status,
    isRestPreset(routine ?? event),
    endedBeforeToday(event, routine != null, new Date())
  );
  const tag = outcomeTag(status);
  const icon = outcomeIcon(status);
  const readinessValue = workoutReadiness.get(id);
  // The corner holds one mark: a sick or injured icon wins over the battery
  const readiness = pillReadiness(icon, readinessValue);
  const rpeValue = workoutRpe.get(id);
  const rpe = pillRpe(icon, rpeValue);
  // A pill with marks grows a little, so they sit over space instead of over the title
  const hasMarks = !!icon || !!readiness || rpe != null;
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
          // A new view for each state, as on the week card: Android kept the old look otherwise
          key={missed ? "missed" : "plan"}
          faceClassName={clsx(
            "px-[2px] justify-center items-center flex-row gap-0.5",
            hasMarks && "pt-2 pb-1"
          )}
        >
          <PillTitle
            text={event.trip ? `✈ ${title}` : title}
            style={{ color: textColor, textDecorationLine: missed ? "line-through" : "none" }}
          />
        </Lip>
        {/* One top-right group, read like the week chip: battery, then effort. A sick or injured
            icon takes the same corner, and those days have neither. */}
        {hasMarks && (
          <View
            className={clsx(
              "absolute -top-1.5 flex-row items-center",
              atEdge ? "right-0" : "-right-1"
            )}
            style={{ gap: 2 }}
            accessible={false}
          >
            {icon && <Icon name={icon} size={16} />}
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
