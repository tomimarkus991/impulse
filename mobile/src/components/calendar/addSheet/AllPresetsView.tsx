import { Icon } from "../../ui/Icon";
import { format } from "date-fns";
import React, { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Sortable from "react-native-sortables";
import { colors } from "../../../config";
import { SelectPreset } from "../../../db/types";
import {
  filterPresets,
  isRestPreset,
  MAX_PINNED,
  OTHERS,
  otherPresets,
  pinnedPresets,
  textColorOn,
} from "../../../utils/presets";
import { P } from "../../P";
import { HeroBackdrop } from "../../presets/PresetHero";
import { PresetEditForm } from "../../presets/PresetEditForm";
import { EmojiBox, PresetName } from "../../presets/PresetEmoji";
import { RealButton, cardLift } from "../../ui/RealButton";
import { Lip } from "../../ui/Lip";
import { TILE_HEIGHT as LIPPED_HEIGHT, TILE_LIP } from "./PresetTile";
import { SheetScrollView } from "../../ui/Sheet";
import { ColorSwatches, inputTextStyle } from "./ColorSwatches";

type Order = (number | typeof OTHERS)[];

interface Props {
  presets: SelectPreset[];
  date: Date;
  startCreating?: boolean;
  onBack: () => void;
  onSelect: (id: number) => void;
  onCreate: (title: string, color: string, emoji: string | null) => void;
  /** Ids in their new order with the OTHERS divider among them (see pinUpdates) */
  onReorder: (order: Order) => void;
  /** True while a tile is being dragged, so the sheet doesn't also take the drag */
  onDragging: (dragging: boolean) => void;
  /** ⋯ on a tile: the sheet shows that preset's menu over itself */
  onMenu: (id: number) => void;
}

const GAP = 8;
const TILE_HEIGHT = LIPPED_HEIGHT;

/** A preset tile: tap picks it, ⋯ opens its menu, hold and drag moves it (the whole tile is the handle). */
const Tile = ({
  preset,
  width,
  onPick,
  onMenu,
}: {
  preset: SelectPreset;
  width: number;
  onPick: () => void;
  onMenu: () => void;
}) => {
  const text = textColorOn(preset.color);
  const [pressed, setPressed] = useState(false);
  return (
    <Sortable.Handle>
      <Sortable.Touchable
        onTap={onPick}
        onTouchesDown={() => setPressed(true)}
        onTouchesUp={() => setPressed(false)}
      >
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={`${preset.title}, hold and drag to move`}
        >
          {/* Pressed like a RealButton: the tile sinks onto its darker lip */}
          <Lip
            pressed={pressed}
            lip={TILE_LIP}
            sink={3}
            color={preset.color}
            lipColor="rgba(0,0,0,0.35)"
            radius={18}
            height={TILE_HEIGHT}
            width={width}
            faceClassName="justify-end px-4 pb-3 overflow-hidden"
          >
            <HeroBackdrop seed={preset.id} bubbles={4} />
            <PresetName
              title={preset.title}
              emoji={preset.emoji}
              className="pr-8 text-xl"
              fontFamily="Rubik-SemiBold"
              numberOfLines={1}
              style={{ color: text }}
            />
          </Lip>
        </View>
      </Sortable.Touchable>
      <View className="absolute top-1.5 right-1.5">
        <Sortable.Touchable onTap={onMenu}>
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={`More for ${preset.title}`}
            className="items-center justify-center rounded-[10px] size-8 bg-black/25"
          >
            <Icon name="more" size={18} color={text} />
          </View>
        </Sortable.Touchable>
      </View>
    </Sortable.Handle>
  );
};

/** The divider between pinned tiles and the rest. It can't be dragged; tiles move around it. */
const OthersDivider = ({ width, empty }: { width: number; empty: boolean }) => (
  <View style={{ width }} className="gap-1 pt-3">
    <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">Others</P>
    {empty && <P className="text-sm text-[#6b6b6e]">Drag a tile here to unpin it</P>}
  </View>
);

const SUGGESTIONS = [
  "Push",
  "Pull",
  "Legs",
  "Upper body",
  "Lower body",
  "Full body",
  "Core",
  "Mobility",
];

/** The new preset as the tile it will become: the name is typed straight onto it. */
export const NewPresetForm = ({
  initialTitle,
  onCancel,
  onCreate,
}: {
  initialTitle: string;
  onCancel: () => void;
  onCreate: (title: string, color: string, emoji: string | null) => void;
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [color, setColor] = useState(colors.events.kollane);
  const [emoji, setEmoji] = useState<string | null>(null);
  const trimmed = title.trim();
  const text = textColorOn(color);

  return (
    <View className="gap-4">
      <View
        className="justify-end px-5 pb-4 overflow-hidden rounded-[22px]"
        style={[{ height: 150, backgroundColor: color }, cardLift]}
      >
        <HeroBackdrop seed={7} bubbles={4} />
        <View className="absolute flex-row items-center justify-between top-3 left-5 right-3">
          <P
            className="text-[13px] uppercase tracking-wider"
            fontFamily="Rubik-Bold"
            style={{ color: text, opacity: 0.75 }}
          >
            New preset
          </P>
          <Pressable
            accessibilityLabel="Cancel"
            onPress={onCancel}
            hitSlop={8}
            className="items-center justify-center rounded-[10px] size-8 bg-black/25"
          >
            <Icon name="close" size={18} color={text} />
          </Pressable>
        </View>
        <View className="flex-row items-center gap-3">
          <EmojiBox emoji={emoji} onChange={setEmoji} />
          <TextInput
            accessibilityLabel="New preset name"
            placeholder="Name it"
            placeholderTextColor={
              text === "#FFFFFF" ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.45)"
            }
            cursorColor={text}
            autoFocus
            value={title}
            onChangeText={setTitle}
            onSubmitEditing={() => trimmed && onCreate(trimmed, color, emoji)}
            className="flex-1 h-[48px] text-[30px]"
            style={[inputTextStyle, { color: text, fontFamily: "Rubik-Bold" }]}
          />
        </View>
      </View>
      <View className="flex-row flex-wrap gap-1.5">
        {SUGGESTIONS.map(s => {
          const picked = s === trimmed;
          return (
            <Pressable
              key={s}
              accessibilityRole="button"
              accessibilityLabel={`Name it ${s}`}
              accessibilityState={{ selected: picked }}
              onPress={() => setTitle(s)}
              hitSlop={4}
              className="px-2.5 py-1 rounded-full"
              style={{ backgroundColor: picked ? color : "#2c2c2b" }}
            >
              <P
                className="text-[13px]"
                fontFamily="Rubik-Medium"
                style={{ color: picked ? text : "#d1d1d6" }}
              >
                {s}
              </P>
            </Pressable>
          );
        })}
      </View>
      <ColorSwatches selected={color} onSelect={setColor} size={36} />
      <RealButton
        title={trimmed ? `Create ${trimmed}` : "Name it first"}
        color={trimmed ? color : undefined}
        disabled={!trimmed}
        onPress={() => onCreate(trimmed, color, emoji)}
      />
    </View>
  );
};

/** One preset's actions, over the page: edit, exercises, pin or unpin, archive. */
export const PresetMenu = ({
  preset,
  canPinMore,
  onClose,
  onEdit,
  onOpenTemplate,
  onTogglePin,
  onDelete,
}: {
  preset: SelectPreset;
  canPinMore: boolean;
  onClose: () => void;
  onEdit: (title: string, color: string, emoji: string | null) => void;
  onOpenTemplate: () => void;
  onTogglePin: () => void;
  onDelete: () => void;
}) => {
  const [editing, setEditing] = useState(false);
  const insets = useSafeAreaInsets();
  return (
    <View className="justify-end flex-1 px-3" style={{ paddingBottom: insets.bottom + 12 }}>
      <Pressable
        accessibilityLabel="Close menu"
        onPress={onClose}
        className="absolute inset-0 bg-black/60"
      />
      <View className="gap-2.5 p-4 rounded-[22px] bg-[#2c2c2b]" style={cardLift}>
        {editing ? (
          <PresetEditForm
            title={preset.title}
            emoji={preset.emoji}
            color={preset.color}
            onSave={onEdit}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <>
            <View className="flex-row items-center gap-2.5 pb-1">
              <View className="rounded-full size-4" style={{ backgroundColor: preset.color }} />
              <PresetName
                title={preset.title}
                emoji={preset.emoji}
                inline
                className="flex-1 text-xl"
                fontFamily="Rubik-SemiBold"
                numberOfLines={1}
              />
            </View>
            <RealButton
              variant="neutral"
              icon="palette"
              title={isRestPreset(preset) ? "Edit colour" : "Edit name and colour"}
              onPress={() => setEditing(true)}
            />
            <RealButton
              variant="neutral"
              icon="barbell"
              title="Exercises"
              onPress={onOpenTemplate}
            />
            <RealButton
              variant="neutral"
              icon={preset.pinned ? "pin" : "pin"}
              title={
                preset.pinned
                  ? "Unpin from Add training"
                  : canPinMore
                    ? "Pin to Add training"
                    : `Pin (unpin one first, max ${MAX_PINNED})`
              }
              disabled={!preset.pinned && !canPinMore}
              onPress={onTogglePin}
            />
            {!isRestPreset(preset) && (
              <RealButton variant="danger" icon="archive" title="Archive" onPress={onDelete} />
            )}
          </>
        )}
      </View>
    </View>
  );
};

export const AllPresetsView = ({
  presets,
  date,
  startCreating = false,
  onBack,
  onSelect,
  onCreate,
  onReorder,
  onDragging,
  onMenu,
}: Props) => {
  const [query, setQuery] = useState("");
  const [isCreating, setIsCreating] = useState(startCreating);
  const [width, setWidth] = useState(0);
  const { matches, exactMatch } = filterPresets(presets, query);
  const trimmed = query.trim();

  const pinned = pinnedPresets(presets);
  const others = otherPresets(presets);
  const order: Order = [...pinned.map(p => p.id), OTHERS, ...others.map(p => p.id)];
  const tileWidth = (width - GAP) / 2;

  const tile = (preset: SelectPreset) => (
    <Tile
      key={preset.id}
      preset={preset}
      width={tileWidth}
      onPick={() => onSelect(preset.id)}
      onMenu={() => onMenu(preset.id)}
    />
  );

  return (
    <View className="flex-1 gap-4">
      <View className="flex-row items-center">
        <Pressable
          accessibilityLabel="Back"
          onPress={onBack}
          className="items-center justify-center rounded-full size-11 bg-[#2c2c2b]"
        >
          <Icon name="chevron-down" size={20} color="#E5E5E7" />
        </Pressable>
        <View className="items-center flex-1">
          <P className="text-[13px] text-[#a1a1a6]">{format(date, "EEE d MMM")}</P>
          <P className="text-lg" fontFamily="Rubik-SemiBold">
            All presets
          </P>
        </View>
        <RealButton
          size="pill"
          icon="add"
          title="New"
          accessibilityLabel="New preset"
          onPress={() => setIsCreating(true)}
        />
      </View>

      {isCreating ? (
        <NewPresetForm
          initialTitle={trimmed}
          onCancel={() => setIsCreating(false)}
          onCreate={onCreate}
        />
      ) : (
        <View className="justify-center">
          <TextInput
            accessibilityLabel="Search presets"
            placeholder="Search presets"
            placeholderTextColor="#8e8e93"
            cursorColor="#fff"
            value={query}
            onChangeText={setQuery}
            className="h-12 rounded-[14px] pl-[42px] pr-11 text-base text-white bg-[#2c2c2b]"
            style={[inputTextStyle, { fontFamily: "Rubik-Regular" }]}
          />
          <View className="absolute left-3.5" pointerEvents="none">
            <Icon name="search" size={18} color="#8e8e93" />
          </View>
          {query.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => setQuery("")}
              hitSlop={8}
              className="absolute right-1.5 w-9 h-9 items-center justify-center"
            >
              <Icon name="clear" size={20} color="#8e8e93" />
            </Pressable>
          )}
        </View>
      )}

      {/* Scrolls with the sheet: a pull down at the top of the list closes it */}
      <SheetScrollView className="flex-1" keyboardShouldPersistTaps="handled">
        <View onLayout={e => setWidth(e.nativeEvent.layout.width)} className="pb-4">
          {trimmed && !isCreating ? (
            // Searching: matching presets as plain rows, no dragging
            <>
              {!exactMatch && (
                <Pressable
                  onPress={() => setIsCreating(true)}
                  className="flex-row items-center h-[52px] gap-3.5 border-b border-[#2f2f2e]"
                >
                  <Icon name="add" size={20} color="#0A84FF" />
                  <P className="text-[17px] text-primary" numberOfLines={1}>
                    Create “{trimmed}”
                  </P>
                </Pressable>
              )}
              {matches.map(preset => (
                <Pressable
                  key={preset.id}
                  onPress={() => onSelect(preset.id)}
                  className="flex-row items-center h-[52px] gap-3.5 border-b border-[#2f2f2e]"
                >
                  <View
                    className="rounded-full size-3.5"
                    style={{ backgroundColor: preset.color }}
                  />
                  <PresetName
                    title={preset.title}
                    emoji={preset.emoji}
                    inline
                    className="flex-1 text-[17px]"
                    numberOfLines={1}
                  />
                </Pressable>
              ))}
            </>
          ) : width > 0 ? (
            <>
              <View className="gap-0.5 pb-2">
                <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">
                  Pinned · on Add training
                </P>
                <P className="text-sm text-[#6b6b6e]">Hold a tile and drag it to move or pin it</P>
              </View>
              <Sortable.Flex
                customHandle
                flexDirection="row"
                flexWrap="wrap"
                gap={GAP}
                onDragStart={() => onDragging(true)}
                onDragEnd={({ order: reorder }) => {
                  onDragging(false);
                  onReorder(reorder(order));
                }}
              >
                {pinned.map(tile)}
                <OthersDivider key={OTHERS} width={width} empty={others.length === 0} />
                {others.map(tile)}
              </Sortable.Flex>
            </>
          ) : null}
        </View>
      </SheetScrollView>
    </View>
  );
};
