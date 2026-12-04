import { EXERCISES } from "../data/exercises";
import { Gallery } from "./Gallery";

/** Hidden reel of every animation, used for visual QA (supports ?ids=, ?only=, ?page=, ?size=, ?freeze=). */
export function DevGallery() {
  const ids = new URLSearchParams(window.location.search).get("ids")?.split(",");
  const list = ids ? EXERCISES.filter((e) => ids.includes(e.id)) : EXERCISES;
  return <Gallery items={list.map((e) => ({ name: e.name, anim: e.anim, primary: e.primary, secondary: e.secondary }))} />;
}
