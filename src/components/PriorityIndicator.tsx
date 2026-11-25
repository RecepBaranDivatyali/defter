import React from 'react';
import { priorityLevel } from '../domain';
import type { TaskPriority } from '../domain';
import { STRINGS } from '../strings';

interface PriorityIndicatorProps {
  priority: TaskPriority;
  showLabel?: boolean;
  className?: string;
}

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: STRINGS.tasks.priorityLow,
  medium: STRINGS.tasks.priorityMedium,
  high: STRINGS.tasks.priorityHigh,
  urgent: STRINGS.tasks.priorityUrgent,
};

export const PriorityIndicator: React.FC<PriorityIndicatorProps> = ({
  priority,
  showLabel = false,
  className = '',
}) => {
  const level = priorityLevel(priority);
  const label = PRIORITY_LABELS[priority];

  return (
    <span className={`cluster ${className}`} style={{ gap: 'var(--sp-2)' }}>
      <span
        className="prio"
        data-priority={priority}
        data-level={level}
        role="img"
        aria-label={`Önem: ${label}`}
      >
        <i />
        <i />
        <i />
        <i />
      </span>
      {showLabel && (
        <span className="caption faint" style={{ fontSize: 'var(--fs-1)' }}>
          {label}
        </span>
      )}
    </span>
  );
};
