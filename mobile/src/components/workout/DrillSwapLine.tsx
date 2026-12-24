import { Pressable, View } from "react-native";

import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";

const PINK = "#FF375F";

/** A sore spot's drill card: "Another" swaps it, or, with none left, drop it or take a skipped one */
export type DrillSwap =
  | { kind: "another"; label: string; skipped: number; onAnother: () => void }
  | {
      kind: "empty";
      label: string;
      skipped: { id: string; name: string }[];
      onDrop: () => void;
      onUse: (id: string) => void;
    };

export const DrillSwapLine = ({ swap }: { swap: DrillSwap }) =>
  swap.kind === "another" ? (
    <View className="flex-row items-center gap-2">
      <P className="flex-1 text-[13px] text-[#a1a1a6]">
        {swap.label} drill{swap.skipped ? ` · ${swap.skipped} skipped` : ""}
      </P>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Another ${swap.label.toLowerCase()} drill`}
        onPress={swap.onAnother}
        hitSlop={8}
        className="flex-row items-center gap-1 px-2 h-7 rounded-lg active:opacity-70"
        style={{ backgroundColor: "rgba(255,55,95,0.15)" }}
      >
        <Icon name="swap" size={14} color={PINK} />
        <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color: PINK }}>
          Another
        </P>
      </Pressable>
    </View>
  ) : (
    <View
      className="gap-2 p-3 mt-1 rounded-xl"
      style={{
        backgroundColor: "rgba(255,55,95,0.08)",
        borderColor: "rgba(255,55,95,0.3)",
        borderWidth: 1,
      }}
    >
      <View className="gap-0.5">
        <P className="text-[15px]" fontFamily="Rubik-SemiBold">
          No good drills left
        </P>
        <P className="text-[13px] text-[#a1a1a6]">
          {swap.label} · {swap.skipped.length} skipped
        </P>
        <P className="text-[13px] text-[#a1a1a6]">Drop it, or take one you skipped.</P>
      </View>
      <RealButton variant="danger" size="pillSm" title="Drop it" onPress={swap.onDrop} />
      {swap.skipped.map(d => (
        <View key={d.id} className="flex-row items-center gap-2">
          <P className="flex-1 text-sm" numberOfLines={1}>
            {d.name}
          </P>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Use ${d.name}`}
            onPress={() => swap.onUse(d.id)}
            hitSlop={8}
          >
            <P className="text-sm text-primary" fontFamily="Rubik-Medium">
              Use
            </P>
          </Pressable>
        </View>
      ))}
    </View>
  );
