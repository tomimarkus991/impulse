import Ionicons from "@expo/vector-icons/Ionicons";
import { GestureResponderEvent, Pressable } from "react-native";
import { SelectEvent } from "../../db/types";
import { Lip } from "../ui/Lip";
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
      className="mb-1"
      android_ripple={{ color: "transparent" }}
    >
      {/* A darker lip gives the pill depth, like the RealButtons */}
      <Lip
        lip={2}
        color={color}
        lipColor="rgba(0,0,0,0.35)"
        radius={6}
        faceClassName="px-[0.3rem] justify-center items-center flex-row gap-0.5"
      >
        {done && <Ionicons name="checkmark" size={12} color={textColor} />}
        <P className="text-sm" fontFamily="Rubik-Medium" style={{ color: textColor }}>
          {title}
        </P>
      </Lip>
    </Pressable>
  );
};
