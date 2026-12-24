import { Badge } from "@/components/ui/badge";
import type { PinStatus } from "../types";

interface PinStatusBadgeProps {
  status: PinStatus;
}

/**
 * Displays status badge per PRD Section 5.1:
 * - human_verified -> "Verified human"
 * - ai             -> "AI"
 * - unverified     -> None
 */
export function PinStatusBadge({ status }: PinStatusBadgeProps) {
  if (status === "human_verified") {
    return (
      <Badge
        data-testid="pin-status-badge"
        className="bg-emerald-600 text-white hover:bg-emerald-700"
      >
        Verified human
      </Badge>
    );
  }

  if (status === "ai") {
    return (
      <Badge
        variant="secondary"
        data-testid="pin-status-badge"
        className="bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
      >
        AI
      </Badge>
    );
  }

  return null;
}
