"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { removePinFromBoardAction } from "@/features/boards/actions";

interface RemoveBoardPinButtonProps {
  boardId: string;
  pinId: string;
}

export function RemoveBoardPinButton({
  boardId,
  pinId,
}: RemoveBoardPinButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleRemove() {
    startTransition(async () => {
      await removePinFromBoardAction({ boardId, pinId });
      router.refresh();
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="xs"
      disabled={isPending}
      onClick={handleRemove}
      className="w-full"
    >
      {isPending ? "Removing..." : "Remove from board"}
    </Button>
  );
}
