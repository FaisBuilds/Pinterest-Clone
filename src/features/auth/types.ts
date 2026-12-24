export type UserRole = "member" | "admin";

export type PinStatus = "human_verified" | "unverified" | "ai";

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  role: UserRole;
  human_only: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProfilePinSummary {
  id: string;
  image_path: string;
  width: number;
  height: number;
  title: string;
  status: PinStatus;
  created_at: string;
}

export interface ProfileBoardSummary {
  id: string;
  name: string;
  slug: string;
  is_private: boolean;
  created_at: string;
}

export interface AuthActionState {
  error?: string;
  message?: string;
  fieldErrors?: Partial<Record<string, string[]>>;
}
