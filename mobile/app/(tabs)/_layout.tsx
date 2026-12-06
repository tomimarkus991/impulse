import { Tabs } from "expo-router/js-tabs";
import React from "react";
import { ChalkTabBar } from "../../src/components/ui/ChalkTabBar";

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={props => <ChalkTabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="progress" />
      <Tabs.Screen name="coach" />
      <Tabs.Screen name="presets" />
    </Tabs>
  );
}
