// Places zone-name labels so they never sit on top of each other.
// Used by both the 3D map and the flat map. All numbers are screen pixels.
//
// How it works: labels are placed one at a time, most important first.
// Each label tries four spots around its box (above, below, right, left).
// It takes the first spot that hits no other label and no other box.
// If no spot is free: important labels ("always") still show, other labels hide.

export type Rect = { x: number; y: number; w: number; h: number };

export type LabelItem = {
  box: Rect; // the zone's box on screen
  w: number; // label width
  h: number; // label height
  priority: number; // higher is placed first
  always: boolean; // never hide (hacked, protected, or hovered zones)
};

export type LabelSpot = { x: number; y: number; visible: boolean };

const GAP = 6;
const EDGE = 4;

const hits = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export function placeLabels(
  items: LabelItem[],
  bounds: { w: number; h: number },
): LabelSpot[] {
  const out: LabelSpot[] = items.map(() => ({ x: 0, y: 0, visible: false }));
  const placed: Rect[] = [];
  const order = items
    .map((_, i) => i)
    .sort((a, b) => items[b].priority - items[a].priority);

  const clampX = (x: number, w: number) =>
    Math.min(Math.max(x, EDGE), Math.max(EDGE, bounds.w - w - EDGE));

  for (const i of order) {
    const { box, w, h, always } = items[i];
    const cx = box.x + box.w / 2 - w / 2;
    const cy = box.y + box.h / 2 - h / 2;
    const spots: Rect[] = [
      { x: clampX(cx, w), y: box.y - GAP - h, w, h }, // above
      { x: clampX(cx, w), y: box.y + box.h + GAP, w, h }, // below
      { x: box.x + box.w + GAP, y: cy, w, h }, // right
      { x: box.x - GAP - w, y: cy, w, h }, // left
    ];
    const inside = (r: Rect) =>
      r.x >= 0 && r.y >= 0 && r.x + r.w <= bounds.w && r.y + r.h <= bounds.h;
    const freeOfLabels = (r: Rect) => !placed.some((p) => hits(p, r));
    const freeOfBoxes = (r: Rect) =>
      !items.some((it, j) => j !== i && hits(it.box, r));

    const pick =
      spots.find((r) => inside(r) && freeOfLabels(r) && freeOfBoxes(r)) ??
      spots.find((r) => inside(r) && freeOfLabels(r)) ??
      (always ? spots[0] : undefined);

    if (pick) {
      placed.push(pick);
      out[i] = { x: pick.x, y: pick.y, visible: true };
    }
  }
  return out;
}

/** Width of a mono label in px. JetBrains Mono letters are 0.6em wide. */
export function monoTextWidth(text: string, fontPx: number, trackingEm = 0.08): number {
  return text.length * fontPx * (0.6 + trackingEm);
}
