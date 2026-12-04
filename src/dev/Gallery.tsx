import { Figure } from "../anim/Figure";
import type { AnimSpec } from "../anim/types";
import type { MuscleId } from "../data/muscles";

export interface GalleryItem {
  name: string;
  anim: AnimSpec;
  primary: string[];
  secondary: string[];
}

export function Gallery({ items, variant = "large" }: { items: GalleryItem[]; variant?: "large" | "card" | "thumb" }) {
  const q = new URLSearchParams(window.location.search);
  const size = q.get("size") ?? "230";
  const only = q.get("only");
  const v = (q.get("variant") as typeof variant) ?? variant;
  const pg = q.get("page");
  const per = Number(q.get("per") ?? 6);
  let list = only ? items.filter((i) => i.name.toLowerCase().includes(only.toLowerCase())) : items;
  if (pg !== null) list = list.slice(Number(pg) * per, Number(pg) * per + per);
  items = list;
  variant = v;
  return (
    <div className="page" style={{ maxWidth: 1900, ["--gal" as string]: `${size}px` }}>
      <h1 className="display" style={{ fontSize: 40, margin: "16px 0" }}>
        Animation gallery · {items.length}
      </h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(var(--gal, 230px), 1fr))", gap: 12 }}>
        {items.map((s) => (
          <div key={s.name} className="card" style={{ padding: 10 }}>
            <div style={{ aspectRatio: "1 / 1", background: "var(--stage)", borderRadius: 14, overflow: "hidden" }}>
              <Figure
                anim={s.anim}
                primary={s.primary as MuscleId[]}
                secondary={s.secondary as MuscleId[]}
                variant={variant}
                label={s.name}
              />
            </div>
            <div style={{ fontWeight: 700, marginTop: 8, fontSize: 13 }}>{s.name}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
