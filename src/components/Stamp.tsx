import React from 'react';
import type { SlotKind } from '../domain';
import { STRINGS } from '../strings';

interface StampProps {
  kind?: SlotKind | 'exam';
  isDue?: boolean;
  isExam?: boolean;
  label?: string;
  className?: string;
}

export const Stamp: React.FC<StampProps> = ({
  kind,
  isDue,
  isExam,
  label,
  className = '',
}) => {
  if (isExam || kind === 'exam') {
    return (
      <span
        className={`tag tag--lecture ${className}`}
        style={{
          backgroundColor: 'var(--ink)',
          color: 'var(--paper)',
          borderColor: 'var(--ink)',
          fontWeight: 700,
        }}
        aria-label="Sınav"
      >
        {label || STRINGS.stamps.exam}
      </span>
    );
  }

  if (isDue) {
    return (
      <span className={`tag tag--due ${className}`} aria-label="Son Tarih">
        {STRINGS.stamps.due}
      </span>
    );
  }

  switch (kind) {
    case 'lecture':
      return (
        <span className={`tag tag--lecture ${className}`}>
          {STRINGS.stamps.lecture}
        </span>
      );
    case 'recitation':
      return (
        <span className={`tag tag--recitation ${className}`}>
          {STRINGS.stamps.recitation}
        </span>
      );
    case 'lab':
      return (
        <span className={`tag tag--lab ${className}`}>
          {STRINGS.stamps.lab}
        </span>
      );
    case 'other':
    default:
      return (
        <span
          className={`tag tag--other ${className}`}
          title={label || STRINGS.stamps.other}
        >
          {label ? label.slice(0, 6) : STRINGS.stamps.other}
        </span>
      );
  }
};
