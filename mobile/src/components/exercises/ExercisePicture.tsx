import React, { useMemo, useState } from "react";
import { Image, Linking, Pressable, StyleSheet, View } from "react-native";
import Animated, { makeMutable, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { exerciseImageUri } from "../../db/exerciseImages";
import { useLibraryPhotos } from "../../db/libraryPhotos";
import { licenseName, licenseUrl, type LibraryPhoto } from "../../db/seed/library";
import type { Pattern, SelectExercise } from "../../db/types";
import { PATTERN_COLOR } from "../../workout/labels";
import { P } from "../P";
import { Sheet } from "../ui/Sheet";

const LINK = "#64D2FF";

const CreditLink = ({ label, url }: { label: string; url: string }) => (
  <P
    className="text-[15px]"
    fontFamily="Rubik-Medium"
    style={{ color: LINK }}
    accessibilityRole="link"
    onPress={() => Linking.openURL(url).catch(() => {})}
  >
    {label} ↗
  </P>
);

/** Who made each credited photo, where it's from and its licence, as CC BY-SA asks */
const PhotoCredits = ({ photos, onClose }: { photos: LibraryPhoto[]; onClose: () => void }) => (
  <Sheet visible onClose={onClose}>
    <View className="gap-1">
      <P className="text-[19px]" fontFamily="Rubik-SemiBold" accessibilityRole="header">
        Photo credits
      </P>
      <P className="text-[14px] leading-5 text-[#a1a1a6]">
        From wger.de under a Creative Commons licence, shown unchanged.
      </P>
    </View>
    {photos.map((photo, i) => {
      const license = licenseUrl(photo.license);
      return (
        <View key={photo.url} className="gap-1.5">
          <P className="text-[15px]">
            {photos.length > 1 ? `Photo ${i + 1} · ` : ""}
            {photo.author ? `by ${photo.author}` : "Author not named"}
            {photo.ai ? " · AI-generated" : ""}
          </P>
          <View className="flex-row flex-wrap gap-x-5 gap-y-1">
            <CreditLink label="wger page" url={photo.page} />
            {license && <CreditLink label={licenseName(photo.license)} url={license} />}
          </View>
        </View>
      );
    })}
  </Sheet>
);

const HOLD = 2000;
const FADE = 250;

/**
 * Counts up by one every 2 s, easing over 250 ms: photo n of a set shows while it sits at n (mod
 * the set's size). One clock for every picture, so all cards on screen change together instead of
 * flickering out of step; started by the first picture that needs it.
 */
const step = makeMutable(0);
let clockStarted = false;
const startClock = () => {
  if (clockStarted) return;
  clockStarted = true;
  setInterval(() => {
    step.value = withTiming(Math.round(step.value) + 1, { duration: FADE });
  }, HOLD + FADE);
};

const fill = StyleSheet.absoluteFill;

/**
 * Photo `i` of `count`: fully shown while the clock sits at i (mod count), crossfading with the
 * photo before and after it. Only one shows at a time, so a drawing with a see-through background
 * never shows another photo behind it.
 */
const Frame = ({ uri, i, count }: { uri: string; i: number; count: number }) => {
  const style = useAnimatedStyle(() => {
    const d = Math.abs((step.value % count) - i);
    return { opacity: Math.max(0, 1 - Math.min(d, count - d)) };
  });
  return (
    <Animated.Image
      source={{ uri }}
      resizeMode="cover"
      style={[fill, style]}
      accessibilityIgnoresInvertColors
    />
  );
};

/** The photos taking turns, 2 s each (start and end of the movement for free-exercise-db) */
const Movement = ({ uris }: { uris: string[] }) => {
  if (uris.length === 1)
    return (
      <Image
        source={{ uri: uris[0] }}
        resizeMode="cover"
        style={fill}
        accessibilityIgnoresInvertColors
      />
    );
  startClock();
  return (
    <>
      {uris.map((uri, i) => (
        <Frame key={uri} uri={uri} i={i} count={uris.length} />
      ))}
    </>
  );
};

/**
 * The picture's box: a fixed shape, so every phone crops a photo the same way. Photos are shot
 * 3:2 with the body inside the middle square, so both shapes show the whole body.
 * - square: screens about one exercise
 * - card: library cards, 4:3
 */
const ASPECT = { square: 1, card: 4 / 3 } as const;
export type PictureShape = keyof typeof ASPECT;

/**
 * The exercise's photo: the user's own if set, else the library's photos taking turns (with a
 * credit when their licence asks for one), else its pattern colour with its first letter.
 */
export const Picture = ({
  exercise,
  shape,
}: {
  exercise: Pick<SelectExercise, "id" | "name" | "pattern" | "image">;
  shape: PictureShape;
}) => {
  // A file check on disk: only when the photo name changes, not on every draw
  const uri = useMemo(() => exerciseImageUri(exercise), [exercise.image]);
  const photos = useLibraryPhotos(exercise.id);
  const [credits, setCredits] = useState(false);
  // No pattern yet while a new exercise is being filled in
  const color = PATTERN_COLOR[exercise.pattern as Pattern] ?? "#3a3a39";
  const [height, setHeight] = useState(0);
  const letterSize = height ? Math.min(44, Math.round(height * 0.55)) : 44;
  return (
    <View
      style={{ aspectRatio: ASPECT[shape], backgroundColor: `${color}99` }}
      className="items-center justify-center"
      onLayout={e => setHeight(e.nativeEvent.layout.height)}
    >
      {uri ? (
        <Image source={{ uri }} resizeMode="cover" style={fill} accessibilityIgnoresInvertColors />
      ) : photos ? (
        <>
          <Movement uris={photos.uris} />
          {photos.credit && (
            // wger's photos are CC BY-SA: the credit stays on the photo wherever it's shown, and a
            // tap opens who made it, where it's from and the licence
            // (a wrapper View positions it: NativeWind has dropped absolute positioning on Pressable)
            <View style={{ position: "absolute", bottom: 0, right: 0 }}>
              <Pressable
                onPress={() => setCredits(true)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Photo credit: ${photos.credit}`}
                accessibilityHint="Shows the photo's author, source and licence"
                className="px-1.5 py-0.5 rounded-tl-md bg-black/55"
              >
                <P className="text-[9px] text-white/80 underline" numberOfLines={1}>
                  {photos.credit}
                </P>
              </Pressable>
            </View>
          )}
          {credits && <PhotoCredits photos={photos.credited} onClose={() => setCredits(false)} />}
        </>
      ) : (
        // Sized to the tile (44px at most) with no font padding, so it stays centred and whole in
        // small thumbnails too
        <P
          className="opacity-40"
          fontFamily="Rubik-Bold"
          style={{
            color: "#fff",
            fontSize: letterSize,
            lineHeight: letterSize,
            includeFontPadding: false,
            textAlign: "center",
            textAlignVertical: "center",
          }}
          importantForAccessibility="no"
        >
          {exercise.name.charAt(0).toUpperCase() || "?"}
        </P>
      )}
    </View>
  );
};
