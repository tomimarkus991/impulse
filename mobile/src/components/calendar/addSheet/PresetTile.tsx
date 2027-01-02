import { Icon } from "../../ui/Icon";
import { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { PresetName } from "../../presets/PresetEmoji";
import { HeroBackdrop } from "../../presets/PresetHero";
import { Lip } from "../../ui/Lip";
import { textColorOn } from "../../../utils/presets";

export { textColorOn };

// A few drifting balls, as on the week cards; the seed keeps tiles side by side from matching
const TILE_BUBBLES = 4;
/** Lip included, so a tile takes the same room as before */
export const TILE_HEIGHT = 76;
export const TILE_LIP = 5;

interface Props {
  title: string;
  emoji?: string | null;
  color: string;
  selected?: boolean;
  dimmed?: boolean;
  /** Places the drifting balls; pass the preset id */
  seed?: number;
  onPress: () => void;
  // Optional corner control, e.g. an unpin button in edit mode
  corner?: ReactNode;
}

export const PresetTile = ({
  title,
  emoji,
  color,
  selected,
  dimmed,
  seed,
  onPress,
  corner,
}: Props) => {
  const textColor = textColorOn(color);

  return (
    // Outer ring keeps the layout stable whether or not the tile is selected
    <View
      className="flex-1 rounded-[22px] p-[3px] border-2"
      style={{ borderColor: selected ? "#FFFFFF" : "transparent" }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onPress={onPress}
        style={{ opacity: dimmed ? 0.55 : 1 }}
      >
        {({ pressed }) => (
          // Pressed like a RealButton: the tile sinks onto its darker lip
          <Lip
            pressed={pressed}
            lip={TILE_LIP}
            sink={3}
            color={color}
            lipColor="rgba(0,0,0,0.35)"
            radius={18}
            height={TILE_HEIGHT}
            faceClassName="px-4 pb-3 justify-end overflow-hidden"
          >
            <HeroBackdrop seed={seed ?? 0} bubbles={TILE_BUBBLES} />
            <PresetName
              title={title}
              emoji={emoji}
              className="text-xl"
              fontFamily="Rubik-SemiBold"
              numberOfLines={1}
              style={{ color: textColor }}
            />
            {selected && !corner && (
              <View className="absolute items-center justify-center bg-white rounded-full top-2.5 right-2.5 size-[26px]">
                <Icon name="check" size={16} color={color} />
              </View>
            )}
            {corner && <View className="absolute top-1.5 right-1.5">{corner}</View>}
          </Lip>
        )}
      </Pressable>
    </View>
  );
};
