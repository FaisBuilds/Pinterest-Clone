export type VerificationState = "pending" | "approved" | "rejected";

export interface PinVerificationRequest {
  id: string;
  pin_id: string;
  proof_path: string;
  note: string;
  state: VerificationState;
  reviewer_id: string | null;
  reason: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export interface AdminPendingVerificationItem {
  id: string;
  pin_id: string;
  proof_path: string;
  proofSignedUrl: string | null;
  note: string;
  created_at: string;
  pin: {
    id: string;
    title: string;
    imageUrl: string;
    width: number;
    height: number;
    owner_id: string;
  };
  creator: {
    username: string;
    display_name: string;
  };
}

export interface VerificationActionState {
  error?: string;
  message?: string;
  fieldErrors?: Partial<Record<string, string[]>>;
}
