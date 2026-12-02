import Ionicons from "@expo/vector-icons/Ionicons";
import { GestureResponderEvent, Pressable } from "react-native";
import { SelectEvent } from "../../db/types";
import { clsx } from "clsx";
import { useEvent } from "../../hooks/EventContext";
import { P } from "../P";

interface Props extends SelectEvent {
  onPress: ((event: GestureResponderEvent) => void) | undefined;
}

export const CalendarEvent = ({ id, color, title, onPress }: Props) => {
  const { workoutStatus } = useEvent();
  const textColor = color === "#eab308" ? "#121212" : "#FFFFFF";
  const done = workoutStatus.get(id) === "finished";
  return (
    <Pressable
      onPress={onPress}
      key={id}
      className={clsx("px-[0.3rem] rounded-md mb-1 justify-center items-center flex-row gap-0.5")}
      // A darker bottom edge gives the pill depth, like the RealButtons
      style={{
        backgroundColor: color,
        borderBottomWidth: 2,
        borderBottomColor: "rgba(0,0,0,0.35)",
      }}
      android_ripple={{ color: "transparent" }}
    >
      {done && <Ionicons name="checkmark" size={12} color={textColor} />}
      <P className="text-sm" fontFamily="Rubik-Medium" style={{ color: textColor }}>
        {title}
      </P>
    </Pressable>
  );
};
