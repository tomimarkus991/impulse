import { Tabs } from "expo-router/js-tabs";
import React from "react";
import { AppTabBar } from "../../src/components/ui/AppTabBar";

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={props => <AppTabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="progress" />
      <Tabs.Screen name="coach" />
      <Tabs.Screen name="presets" />
    </Tabs>
  );
}
