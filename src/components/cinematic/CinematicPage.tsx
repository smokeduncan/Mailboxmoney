"use client";

import { Footer } from "@/components/marketing/Footer";
import { Nav } from "@/components/marketing/Nav";
import { PlatformMenu } from "@/components/marketing/PlatformMenu";
import { useState } from "react";
import { CustomCursor } from "./CustomCursor";
import { IntroLoader } from "./IntroLoader";
import { ParticleField } from "./ParticleField";
import {
  ChapterScenes,
  FinaleScene,
  HeroScene,
  ManifestoScene,
  QuotesScene,
  StatsScene,
} from "./scenes";
import { useSceneProgress } from "./useSceneProgress";
import { useSmoothScroll } from "./useSmoothScroll";
import { useTilt } from "./useTilt";

export function CinematicPage() {
  useSmoothScroll();
  useSceneProgress();
  useTilt();
  const [ready, setReady] = useState(false);

  return (
    <div className={`cine${ready ? " is-ready" : ""}`}>
      <IntroLoader onDone={() => setReady(true)} />
      <ParticleField />
      <CustomCursor />
      <Nav />
      <HeroScene />
      <ManifestoScene />
      <ChapterScenes />
      <PlatformMenu />
      <StatsScene />
      <QuotesScene />
      <FinaleScene />
      <Footer />
    </div>
  );
}
