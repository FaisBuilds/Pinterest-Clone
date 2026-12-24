import type { PinStatus } from "@/features/auth/types";
import type { PinDeclaration } from "@/lib/validation/pins";

export type { PinDeclaration, PinStatus };

export interface PinCreator {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

export interface PinTag {
  id: string;
  name: string;
}

export interface PinDetail {
  id: string;
  owner_id: string;
  image_path: string;
  imageUrl: string;
  width: number;
  height: number;
  title: string;
  description: string;
  source_url: string | null;
  declaration: PinDeclaration;
  status: PinStatus;
  created_at: string;
  creator: PinCreator;
  tags: PinTag[];
}

export interface RelatedPin {
  id: string;
  image_path: string;
  imageUrl: string;
  width: number;
  height: number;
  title: string;
  status: PinStatus;
}

export interface PinActionState {
  error?: string;
  message?: string;
  fieldErrors?: Partial<Record<string, string[]>>;
}

export interface SignedUploadUrlResult {
  error?: string;
  path?: string;
  token?: string;
}
