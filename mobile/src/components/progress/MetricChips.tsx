import React, { useEffect, useRef } from "react";
import { Pressable, ScrollView, type ScrollViewInstance } from "react-native";
import { P } from "../P";
import { LivingFace } from "../ui/LivingFace";

/**
 * The exercise page's metrics as one row of rounded chips that scrolls sideways when they don't
 * fit; the picked chip fills blue and is scrolled into view.
 */
export const MetricChips = <T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) => {
  const scroll = useRef<ScrollViewInstance>(null);
  const xs = useRef(new Map<T, number>());

  useEffect(() => {
    const x = xs.current.get(value);
    if (x != null) scroll.current?.scrollTo({ x: Math.max(x - 16, 0), animated: true });
  }, [value]);

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8 }}
      accessibilityRole="tablist"
    >
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onLayout={e => xs.current.set(o.value, e.nativeEvent.layout.x)}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            className="rounded-[10px] px-3 py-2 border overflow-hidden active:opacity-70"
            style={{ backgroundColor: on ? "#0A84FF" : "transparent", borderColor: on ? "#0A84FF" : "#3a3a39" }}
          >
            {on && <LivingFace radius={9} scale={0.7} />}
            <P className="text-[14px]" fontFamily="Rubik-Medium" style={{ color: on ? "#FFFFFF" : "#c7c7cc" }}>
              {o.label}
            </P>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};
