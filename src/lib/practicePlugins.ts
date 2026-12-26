import { useApp } from "../store";
import { exercise, type Exercise } from "./exercises";

export function usePracticePlugin<K extends Exercise["kind"]>(kind: K) {
  return useApp((s) => exercise(s.plugins, kind));
}
