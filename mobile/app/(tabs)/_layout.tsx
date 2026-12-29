import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import React from "react";
import { ChalkTabBar } from "../../src/components/ui/ChalkTabBar";
import { NewPrProvider, useNewPr } from "../../src/hooks/useNewPr";
import { NextNudgeProvider, useNextNudge } from "../../src/hooks/useNextNudge";
import { isOnboardingDone } from "../../src/settings/onboarding";

export default function TabsLayout() {
  // A fresh install answers the first-launch questions before the tabs. RootLayout can't redirect:
  // it renders nothing until it's initialised, so no navigator exists yet
  if (!isOnboardingDone()) return <Redirect href="/onboarding" />;
  return <TabsWithDots />;
}

const TabsWithDots = () => {
  const newPr = useNewPr();
  const nudge = useNextNudge();
  return (
    <NewPrProvider value={newPr}>
      <NextNudgeProvider value={nudge}>
        <Tabs
          screenOptions={{ headerShown: false }}
          tabBar={props => <ChalkTabBar {...props} dots={{ progress: newPr.dot || nudge.dot }} />}
        >
          <Tabs.Screen name="index" />
          <Tabs.Screen name="progress" />
          <Tabs.Screen name="coach" />
          <Tabs.Screen name="presets" />
        </Tabs>
      </NextNudgeProvider>
    </NewPrProvider>
  );
};
