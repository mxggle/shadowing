import { lazy, Suspense } from "react";
import { usePracticePlugin } from "../lib/practicePlugins";

const Phrases = lazy(() => import("./PhraseListening").then((m) => ({ default: m.PhraseButton })));
const Scenes = lazy(() => import("./Scenes").then((m) => ({ default: m.SceneButton })));

export function PhraseButton() {
  return usePracticePlugin("phrases") ? <Suspense fallback={null}><Phrases /></Suspense> : null;
}

export function SceneButton({ welcome }: { welcome?: boolean }) {
  return usePracticePlugin("scenes") ? <Suspense fallback={null}><Scenes welcome={welcome} /></Suspense> : null;
}
