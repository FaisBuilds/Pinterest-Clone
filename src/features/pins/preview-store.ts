import type { FeedPinItem } from "@/features/search/types";

const STORAGE_KEY = "pinboard:last-clicked-pin";

let memoryPreview: FeedPinItem | null = null;

/**
 * Stores a lightweight preview of the pin the user just clicked so
 * `/pin/[id]/loading.tsx` can immediately render the already-cached photo and
 * title in 0ms while the full server detail streams in.
 */
export function setClickedPinPreview(pin: FeedPinItem): void {
  memoryPreview = pin;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pin));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function getClickedPinPreview(pinId: string): FeedPinItem | null {
  if (memoryPreview && memoryPreview.id === pinId) {
    return memoryPreview;
  }
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FeedPinItem>;
    if (
      parsed &&
      parsed.id === pinId &&
      typeof parsed.imageUrl === "string" &&
      typeof parsed.title === "string"
    ) {
      memoryPreview = parsed as FeedPinItem;
      return memoryPreview;
    }
  } catch {
    return null;
  }
  return null;
}
