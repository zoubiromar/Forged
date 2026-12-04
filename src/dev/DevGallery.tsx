import { EXERCISES } from "../data/exercises";
import { Gallery } from "./Gallery";

/** Hidden reel of every animation, used for visual QA (supports ?only=, ?page=, ?size=, ?freeze=). */
export function DevGallery() {
  return <Gallery items={EXERCISES.map((e) => ({ name: e.name, anim: e.anim, primary: e.primary, secondary: e.secondary }))} />;
}
