import { Tabs } from "expo-router/js-tabs";
import React from "react";
import { ChalkTabBar } from "../../src/components/ui/ChalkTabBar";
import { NewPrProvider, useNewPr } from "../../src/hooks/useNewPr";

export default function TabsLayout() {
  const newPr = useNewPr();
  return (
    <NewPrProvider value={newPr}>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={props => <ChalkTabBar {...props} dots={{ progress: newPr.dot }} />}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="progress" />
        <Tabs.Screen name="coach" />
        <Tabs.Screen name="presets" />
      </Tabs>
    </NewPrProvider>
  );
}
