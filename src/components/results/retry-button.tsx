"use client";

import * as React from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { retryStageEvaluation } from "@/actions/evaluation";
import { Button } from "@/components/ui/button";

export function RetryButton({ stageResponseId }: { stageResponseId: string }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const r = await retryStageEvaluation(stageResponseId);
          if (r.error) toast.error(r.error);
          if (r.success) {
            toast.success(r.success);
            router.refresh();
          }
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
      Reintentar evaluación
    </Button>
  );
}
