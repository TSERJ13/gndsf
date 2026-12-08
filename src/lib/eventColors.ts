// One place for calendar colours. The admin can change them at /portal/calendar.
export type EventKind = "geo" | "intl" | "congress";
export type EventColors = Record<EventKind, string>;

export const EVENT_KINDS: EventKind[] = ["geo", "intl", "congress"];
export const DEFAULT_COLORS: EventColors = { geo: "#00529b", intl: "#e56a39", congress: "#b52b35" };

export const eventKind = (e: { title: string; isIntl: boolean }): EventKind =>
  e.title.includes("კონგრეს") ? "congress" : e.isIntl ? "intl" : "geo";

export const settingKey = (kind: EventKind) => `color.${kind}`;
export const isHexColor = (v: string) => /^#[0-9a-f]{6}$/i.test(v);

export function mergeColors(rows: { key: string; value: string }[]): EventColors {
  const colors = { ...DEFAULT_COLORS };
  for (const kind of EVENT_KINDS) {
    const saved = rows.find((r) => r.key === settingKey(kind))?.value;
    if (saved && isHexColor(saved)) colors[kind] = saved;
  }
  return colors;
}
