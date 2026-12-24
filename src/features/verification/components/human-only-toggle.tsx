"use client";

import { ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { setHumanOnlyModeAction } from "@/features/verification/actions";
import { HUMAN_ONLY_LIMITATION_TEXT } from "@/lib/validation/verification";

interface HumanOnlyToggleProps {
  initialEnabled: boolean;
  showHelpText?: boolean;
}

export function HumanOnlyToggle({
  initialEnabled,
  showHelpText = false,
}: HumanOnlyToggleProps) {
  const router = useRouter();
  const [enabled, setOptimisticEnabled] = useOptimistic(initialEnabled);
  const [isPending, startTransition] = useTransition();

  function handleToggle() {
    const nextValue = !enabled;
    startTransition(async () => {
      setOptimisticEnabled(nextValue);
      await setHumanOnlyModeAction(nextValue);
      router.refresh();
    });
  }

  return (
    <div className={showHelpText ? "space-y-2" : "inline-flex items-center"}>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label="Human-Only Mode"
        title={HUMAN_ONLY_LIMITATION_TEXT}
        disabled={isPending}
        onClick={handleToggle}
        data-testid="human-only-toggle"
        className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60 ${
          enabled
            ? "bg-emerald-600 text-white hover:bg-emerald-700"
            : "bg-secondary text-foreground hover:bg-[#dcdcdc] dark:hover:bg-secondary/80"
        }`}
      >
        <ShieldCheck aria-hidden="true" className="size-3.5" />
        <span>Human-Only</span>
        <span
          aria-hidden="true"
          className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
            enabled ? "bg-white/30" : "bg-foreground/15"
          }`}
        >
          <span
            className={`size-3 rounded-full bg-current transition-transform ${
              enabled ? "translate-x-3" : "translate-x-0"
            }`}
          />
        </span>
      </button>

      {showHelpText ? (
        <p className="text-xs text-muted-foreground">
          {HUMAN_ONLY_LIMITATION_TEXT}
        </p>
      ) : null}
    </div>
  );
}
