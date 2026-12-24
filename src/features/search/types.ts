import type { PinStatus } from "@/features/auth/types";

export interface FeedPinCreator {
  username: string;
  display_name: string;
}

export interface FeedPinItem {
  id: string;
  title: string;
  image_path: string;
  imageUrl: string;
  width: number;
  height: number;
  status: PinStatus;
  created_at: string;
  creator: FeedPinCreator | null;
}

export interface FeedPageResult {
  items: FeedPinItem[];
  nextCursor: string | null;
}
