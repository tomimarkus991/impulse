import { Icon, type IconName } from "../../ui/Icon";
import type { LoggedBody } from "../../../db/bodyLog";
import { format } from "date-fns";
import React, { ReactNode, useState } from "react";
import { Keyboard, Pressable, TextInput, View } from "react-native";
import { SelectPreset } from "../../../db/types";
import { otherPresets, pinnedPresets } from "../../../utils/presets";
import type { BodyLogKind } from "../../../workout/bodyLog";
import { ymd } from "../../../workout/guardrails/history";
import { DayLogList } from "../../bodyLog/DayLogList";
import { P } from "../../P";
import { Lip } from "../../ui/Lip";
import { RealButton } from "../../ui/RealButton";
import { EndsRow } from "../EndsRow";
import { DayOffToggles } from "../DayOffToggles";
import { PastLogFields, type LogTimes } from "../PastLogFields";
import { RpePicker } from "../../workout/RpePicker";
import type { DayOff } from "../../../workout/trip";
import { ColorSwatches, inputTextStyle } from "./ColorSwatches";
import { PresetTile, TILE_HEIGHT, TILE_LIP } from "./PresetTile";

interface Props {
  presets: SelectPreset[];
  date: Date;
  onChangeDay: (delta: -1 | 1) => void;
  selectedPresetId: number | null;
  onSelectPreset: (id: number) => void;
  customTitle: string;
  onChangeCustomTitle: (title: string) => void;
  customColor: string;
  onChangeCustomColor: (color: string) => void;
  /** Days a typed event lasts, from `date`; 1 is one day */
  spanDays: number;
  onChangeSpanDays: (days: number) => void;
  /** A typed event marked as a trip or busy: its days don't count as missed */
  dayOff: DayOff;
  onChangeDayOff: (dayOff: DayOff) => void;
  addLabel: string | null;
  addColor: string | null;
  onAdd: () => void;
  /** A routine picked on a day gone by: when it was done, and logging it right away */
  pastLog: {
    times: LogTimes;
    onChange: (times: LogTimes) => void;
    /** How hard it was, 1–10; optional, since it may be long forgotten */
    rpe: number | null;
    onChangeRpe: (rpe: number | null) => void;
    onLog: () => void;
    title: string;
  } | null;
  onOpenAll: () => void;
  onOpenEdit: () => void;
  /** Opens "Make a workout": a workout made from a length and the groups to train */
  onMakeWorkout: () => void;
  /** Opens the body log for pain, feels off, massage or unwell */
  onLogBody: (kind: BodyLogKind) => void;
  /** A logged body log was tapped, to edit it */
  onEditLog: (logged: LoggedBody) => void;
  /** Opens Log food for the day */
  onLogFood: () => void;
}

const BODY_TILES: { kind: BodyLogKind; icon: IconName; label: string }[] = [
  { kind: "pain", icon: "pain", label: "Pain" },
  { kind: "off", icon: "off", label: "Feels off" },
  { kind: "massage", icon: "massage", label: "Massage" },
  { kind: "unwell", icon: "unwell", label: "Unwell" },
];

/** A lipped tile: the kind's icon over its name */
const BodyTile = ({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) => (
  <Pressable accessibilityRole="button" onPress={onPress} className="flex-1">
    {({ pressed }) => (
      <Lip
        pressed={pressed}
        lip={4}
        sink={2}
        color="#2c2c2b"
        lipColor="#1a1a19"
        radius={14}
        height={84}
        faceStyle={{ alignItems: "center", justifyContent: "center", gap: 6 }}
      >
        <Icon name={icon} size={30} />
        <P className="text-[15px]" fontFamily="Rubik-Medium">
          {label}
        </P>
      </Lip>
    )}
  </Pressable>
);

// Lays tiles out two per row, padding the last row so tiles keep their width
const TileGrid = ({ children }: { children: ReactNode[] }) => {
  const rows: ReactNode[][] = [];
  for (let i = 0; i < children.length; i += 2) rows.push(children.slice(i, i + 2));

  return (
    <View className="gap-2">
      {rows.map((row, i) => (
        <View key={i} className="flex-row gap-2">
          {row}
          {row.length === 1 && <View className="flex-1" />}
        </View>
      ))}
    </View>
  );
};

export const AddView = ({
  presets,
  date,
  onChangeDay,
  selectedPresetId,
  onSelectPreset,
  customTitle,
  onChangeCustomTitle,
  customColor,
  onChangeCustomColor,
  spanDays,
  onChangeSpanDays,
  dayOff,
  onChangeDayOff,
  addLabel,
  addColor,
  onAdd,
  pastLog,
  onOpenAll,
  onOpenEdit,
  onMakeWorkout,
  onLogBody,
  onEditLog,
  onLogFood,
}: Props) => {
  const [isPickingColor, setIsPickingColor] = useState(false);
  const pinned = pinnedPresets(presets);
  const others = otherPresets(presets);

  return (
    <View className="gap-5">
      <View className="flex-row items-center gap-2">
        <RealButton
          variant="neutral"
          size="pill"
          icon="chevron-left"
          accessibilityLabel="Previous day"
          onPress={() => onChangeDay(-1)}
        />
        <View className="items-center flex-1">
          <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">Add training</P>
          <P className="text-[22px]" fontFamily="Rubik-SemiBold">
            {format(date, "EEE d MMM")}
          </P>
        </View>
        <RealButton
          variant="neutral"
          size="pill"
          icon="chevron-right"
          accessibilityLabel="Next day"
          onPress={() => onChangeDay(1)}
        />
      </View>

      <View className="gap-2">
        <View className="flex-row items-center justify-between">
          <P className="text-[15px] text-[#a1a1a6]" fontFamily="Rubik-Medium">
            Pick one
          </P>
          <RealButton size="pill" title="Edit" onPress={onOpenEdit} />
        </View>

        <TileGrid>
          {[
            ...pinned.map(preset => (
              <PresetTile
                key={preset.id}
                seed={preset.id}
                title={preset.title}
                emoji={preset.emoji}
                color={preset.color}
                selected={preset.id === selectedPresetId}
                dimmed={selectedPresetId !== null && preset.id !== selectedPresetId}
                onPress={() => onSelectPreset(preset.id)}
              />
            )),
            <View key="more" className="flex-1 rounded-[22px] p-[3px] border-2 border-transparent">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`More presets, ${others.length} more`}
                onPress={onOpenAll}
              >
                {({ pressed }) => (
                  <Lip
                    pressed={pressed}
                    lip={TILE_LIP}
                    sink={3}
                    color="#2c2c2b"
                    lipColor="#1a1a19"
                    radius={18}
                    height={TILE_HEIGHT}
                    faceClassName="px-4 pt-3 pb-3 justify-between"
                  >
                    <View className="flex-row">
                      {others.slice(0, 4).map((preset, i) => (
                        <View
                          key={preset.id}
                          className="rounded-full size-3.5 border-2 border-[#2c2c2b]"
                          style={{ backgroundColor: preset.color, marginLeft: i === 0 ? 0 : -4 }}
                        />
                      ))}
                    </View>
                    <View className="flex-row items-baseline gap-1.5">
                      <P className="text-xl" fontFamily="Rubik-SemiBold">
                        More
                      </P>
                      {others.length > 0 && (
                        <P className="text-[15px] text-[#a1a1a6]">+{others.length}</P>
                      )}
                    </View>
                  </Lip>
                )}
              </Pressable>
            </View>,
          ]}
        </TileGrid>

        {/* Next to the presets: a workout made on the spot, in the tiles' lipped look */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Make a workout"
          onPress={onMakeWorkout}
          className="px-[5px]"
        >
          {({ pressed }) => (
            <Lip
              pressed={pressed}
              lip={TILE_LIP}
              sink={3}
              color="#2c2c2b"
              lipColor="#1a1a19"
              radius={18}
              height={64}
              faceClassName="flex-row items-center gap-3 px-4"
            >
              <Icon name="make-workout" size={24} />
              <View className="flex-1">
                <P className="text-[17px]" fontFamily="Rubik-SemiBold">
                  Make a workout
                </P>
                <P className="text-[13px] text-[#a1a1a6]">Pick how long and what to train</P>
              </View>
              <Icon name="chevron-right" size={18} color="#8e8e93" />
            </Lip>
          )}
        </Pressable>
      </View>

      <View className="flex-row items-center gap-3">
        <View className="flex-1 h-px bg-[#333332]" />
        <P className="text-sm text-[#8e8e93]">or</P>
        <View className="flex-1 h-px bg-[#333332]" />
      </View>

      <View className="gap-3">
        <View className="flex-row gap-2.5">
          <TextInput
            accessibilityLabel="Custom title"
            placeholder="Type your own… e.g. Run, Trip"
            placeholderTextColor="#8e8e93"
            cursorColor="#fff"
            value={customTitle}
            onChangeText={onChangeCustomTitle}
            className="flex-1 h-[52px] rounded-[14px] px-4 text-[17px] text-white bg-[#2c2c2b]"
            style={[inputTextStyle, { fontFamily: "Rubik-Regular" }]}
          />
          <RealButton
            variant="neutral"
            accessibilityLabel="Custom colour"
            square
            onPress={() => {
              // The keyboard would cover the swatches
              Keyboard.dismiss();
              setIsPickingColor(open => !open);
            }}
          >
            <View className="rounded-full size-[26px]" style={{ backgroundColor: customColor }} />
          </RealButton>
        </View>
        {isPickingColor && (
          <ColorSwatches
            selected={customColor}
            onSelect={color => {
              onChangeCustomColor(color);
              setIsPickingColor(false);
            }}
          />
        )}
        {customTitle.trim() !== "" && (
          <EndsRow
            start={date}
            days={spanDays}
            onChange={onChangeSpanDays}
            mark={{ kind: "bar", title: customTitle.trim(), color: customColor }}
          />
        )}
        {/* Always shown, so Away and Busy are found without typing first. Turned on with an empty
            field, a toggle names the event: Add needs a title */}
        <DayOffToggles
          value={dayOff}
          days={spanDays}
          onChange={next => {
            if (next && customTitle.trim() === "") {
              onChangeCustomTitle(next === "trip" ? "Trip" : "Busy");
            }
            onChangeDayOff(next);
          }}
        />
      </View>

      {pastLog ? (
        // A day gone by: log what was done instead of planning it
        <View className="gap-2.5">
          <View className="gap-0.5">
            <P className="text-[17px]" fontFamily="Rubik-SemiBold">
              {format(date, "EEE d MMM")} has passed
            </P>
            <P className="text-[15px] text-[#a1a1a6]">When did you do {pastLog.title}?</P>
          </View>
          <PastLogFields times={pastLog.times} onChange={pastLog.onChange} />
          <View className="gap-2 mt-1">
            <View className="flex-row items-center gap-2">
              <P className="text-[15px] text-[#a1a1a6]" fontFamily="Rubik-Medium">
                How hard was it?
              </P>
              <View className="px-2 py-0.5 rounded-full bg-[#2c2c2b]">
                <P className="text-[12px] text-[#8e8e93]">Optional</P>
              </View>
              {pastLog.rpe != null && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear how hard it was"
                  hitSlop={8}
                  onPress={() => pastLog.onChangeRpe(null)}
                  className="ml-auto"
                >
                  <P className="text-[15px] text-primary" fontFamily="Rubik-Medium">
                    Clear
                  </P>
                </Pressable>
              )}
            </View>
            {/* Tapping the picked number again takes it back off */}
            <RpePicker
              value={pastLog.rpe}
              onChange={n => pastLog.onChangeRpe(n === pastLog.rpe ? null : n)}
            />
          </View>
          <RealButton
            title={`Log ${pastLog.title}`}
            color={addColor ?? undefined}
            onPress={pastLog.onLog}
          />
        </View>
      ) : (
        // "Add Push to Thu 24", in the picked training's colour
        <RealButton
          title={addLabel ?? "Pick a training"}
          color={addLabel && addColor ? addColor : undefined}
          disabled={!addLabel}
          onPress={onAdd}
        />
      )}

      <View className="flex-row items-center gap-3">
        <View className="flex-1 h-px bg-[#333332]" />
        <P className="text-sm text-[#8e8e93]">or</P>
        <View className="flex-1 h-px bg-[#333332]" />
      </View>

      <View className="gap-2">
        <P className="text-[17px]" fontFamily="Rubik-SemiBold">
          Log how your body feels
        </P>
        <TileGrid>
          {BODY_TILES.map(t => (
            <BodyTile key={t.kind} {...t} onPress={() => onLogBody(t.kind)} />
          ))}
        </TileGrid>
        <Pressable accessibilityRole="button" onPress={onLogFood}>
          {({ pressed }) => (
            <Lip
              pressed={pressed}
              lip={4}
              sink={2}
              color="#2c2c2b"
              lipColor="#1a1a19"
              radius={14}
              height={60}
              faceStyle={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingHorizontal: 16,
              }}
            >
              <Icon name="food" size={28} />
              <P className="flex-1 text-[15px]" fontFamily="Rubik-Medium">
                Log food
              </P>
              <Icon name="chevron-right" size={18} color="#8e8e93" />
            </Lip>
          )}
        </Pressable>
      </View>
      <DayLogList date={ymd(date)} onEdit={onEditLog} />
    </View>
  );
};
