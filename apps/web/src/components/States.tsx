import type * as React from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Byte } from "@/components/Byte";
import { Mascot } from "@/components/Art";
import { cn } from "@/lib/utils";

export function LoadingState({
  label = "Loading…",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 py-16 text-muted-foreground",
        className,
      )}
      role="status"
    >
      <Mascot mood="smile" className="size-20" />
      <div className="flex items-center gap-2 text-[15px] font-bold">
        <Loader2 className="size-5 animate-spin text-primary" />
        {label}
      </div>
    </div>
  );
}

export function ErrorState({
  title = "That didn't load",
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-border bg-card/70 px-6 py-12 text-center",
        className,
      )}
      role="alert"
    >
      <Byte state="oops" className="size-20" />
      <div className="space-y-1">
        <p className="text-lg font-extrabold">{title}</p>
        <p className="max-w-sm text-[15px] text-muted-foreground">{message}</p>
      </div>
      {onRetry ? (
        <Button variant="outline" onClick={onRetry}>
          <RefreshCw className="size-5" />
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  message,
  action,
  className,
}: {
  title: string;
  message?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-border bg-card/70 px-6 py-12 text-center",
        className,
      )}
    >
      <Mascot mood="smile" className="size-20" />
      <p className="text-lg font-extrabold">{title}</p>
      {message ? <p className="max-w-sm text-[15px] text-muted-foreground">{message}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
