import type { FeedPinItem } from "@/features/search/types";

export interface BoardOwner {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

export interface BoardDetail {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  is_private: boolean;
  created_at: string;
  owner: BoardOwner;
  pins: FeedPinItem[];
}

export interface UserBoardOption {
  id: string;
  name: string;
  slug: string;
  is_private: boolean;
  containsPin: boolean;
}

export interface BoardActionState {
  error?: string;
  message?: string;
  fieldErrors?: Partial<Record<string, string[]>>;
}
