"use client";

import React, { useState } from "react";
import { AppShell, type TabKey } from "@/components/AppShell";
import { DietaChefView } from "@/components/DietaChefView";
import { OggiView } from "@/components/OggiView";
import { PalestraView } from "@/components/PalestraView";
import { ProgressiView } from "@/components/ProgressiView";
import { useAppStore } from "@/lib/store";

export default function HomePage() {
  const { state, startWorkout } = useAppStore();
  const [activeTab, setActiveTab] = useState<TabKey>("oggi");

  const handleStartNextWorkout = (
    microcycleId: string,
    sessionId: string
  ) => {
    const mc = state.microcycles.find((m) => m.id === microcycleId);
    const sess = mc?.sessions.find((s) => s.id === sessionId);
    if (mc && sess) {
      startWorkout(mc.id, sess);
      setActiveTab("palestra");
    }
  };

  const inFocusedPlayer =
    activeTab === "palestra" && Boolean(state.activeDraft);

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      hasActiveWorkout={Boolean(state.activeDraft)}
      hideChrome={inFocusedPlayer}
      onResumeWorkout={() => setActiveTab("palestra")}
    >
      {activeTab === "oggi" && (
        <OggiView
          onNavigateTab={setActiveTab}
          onStartNextWorkout={handleStartNextWorkout}
        />
      )}
      {activeTab === "palestra" && (
        <PalestraView onMinimizePlayer={() => setActiveTab("oggi")} />
      )}
      {activeTab === "dieta" && <DietaChefView />}
      {activeTab === "progressi" && <ProgressiView />}
    </AppShell>
  );
}
