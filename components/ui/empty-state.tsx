import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function EmptyState({ icon, title, body, action, className }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border px-6 py-16 text-center", className)}>
      {icon && <div className="mb-1 flex size-12 items-center justify-center rounded-full bg-surface-2 text-muted">{icon}</div>}
      <h3 className="font-display text-lg font-medium text-fg">{title}</h3>
      {body && <p className="max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ title, body, onRetry, retryLabel }: { title: string; body?: string; onRetry?: () => void; retryLabel?: string }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-lg border border-danger/30 bg-danger-soft/40 px-6 py-12 text-center">
      <h3 className="font-display text-lg font-medium text-fg">{title}</h3>
      {body && <p className="max-w-sm text-sm text-muted">{body}</p>}
      {onRetry && (
        <button onClick={onRetry} className="mt-1 text-sm font-medium text-fg underline underline-offset-4">
          {retryLabel}
        </button>
      )}
    </div>
  );
}
