import {
  StatusBuildingIcon,
  StatusCanceledIcon,
  StatusErrorIcon,
  StatusReadyIcon,
} from "@/components/icons";
import {
  cn,
  formatDeploymentLabel,
  mapDeploymentCategory,
} from "@/lib/format";

interface StatusBadgeProps {
  state: string | null | undefined;
  showRaw?: boolean;
  className?: string;
}

export function StatusBadge({
  state,
  showRaw = false,
  className,
}: StatusBadgeProps) {
  const category = mapDeploymentCategory(state);
  const label = showRaw && state ? state : formatDeploymentLabel(state);

  const toneClasses = {
    success:
      "bg-[var(--success-bg)] text-[var(--success-text)] border-[var(--success)]/30",
    in_progress:
      "bg-[var(--warning-bg)] text-[var(--warning-text)] border-[var(--warning)]/35",
    failed:
      "bg-[var(--danger-bg)] text-[var(--danger-text)] border-[var(--danger)]/35",
    canceled:
      "bg-[var(--surface-muted)] text-[var(--muted)] border-[var(--border)]",
    other:
      "bg-[var(--primary-soft)] text-[var(--primary-soft-text)] border-[var(--primary)]/30",
  }[category];

  const Icon = {
    success: StatusReadyIcon,
    in_progress: StatusBuildingIcon,
    failed: StatusErrorIcon,
    canceled: StatusCanceledIcon,
    other: StatusBuildingIcon,
  }[category];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium leading-5",
        toneClasses,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
