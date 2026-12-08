import { db } from "@/lib/db";
import { DEFAULT_COLORS, mergeColors, type EventColors } from "@/lib/eventColors";

// Falls back to the default colours if the settings cannot be read, so pages never break over a colour.
export async function getEventColors(): Promise<EventColors> {
  try {
    return mergeColors(await db.siteSetting.findMany({ where: { key: { startsWith: "color." } } }));
  } catch (e) {
    console.error("event colours not read:", e);
    return DEFAULT_COLORS;
  }
}
