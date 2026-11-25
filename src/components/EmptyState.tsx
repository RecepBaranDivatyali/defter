import React from 'react';

interface EmptyStateProps {
  title: string;
  text?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  text,
  actionLabel,
  onAction,
  className = '',
}) => {
  return (
    <div className={`empty ${className}`}>
      <h3 className="empty__title">{title}</h3>
      {text && <p className="empty__text">{text}</p>}
      {actionLabel && onAction && (
        <button
          type="button"
          className="btn btn--quiet btn--sm"
          onClick={onAction}
          style={{ marginTop: 'var(--sp-2)' }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
