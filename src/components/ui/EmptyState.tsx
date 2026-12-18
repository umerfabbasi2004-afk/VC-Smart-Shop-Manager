interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'px-4 py-8' : 'px-6 py-14'
      }`}
    >
      <p className="font-display text-base font-semibold text-ink">{title}</p>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-secondary">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="ui-btn-primary mt-5 min-h-[40px] px-5 py-2 text-sm"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
