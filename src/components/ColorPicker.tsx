import React from 'react';
import { COURSE_PALETTE } from '../domain';

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  className?: string;
}

export const ColorPicker: React.FC<ColorPickerProps> = ({
  value,
  onChange,
  className = '',
}) => {
  return (
    <div
      className={`cluster ${className}`}
      style={{ gap: 'var(--sp-2)' }}
      role="radiogroup"
      aria-label="Renk Seçimi"
    >
      {COURSE_PALETTE.map((p) => {
        const isSelected = value.toLowerCase() === p.hex.toLowerCase();
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={`${p.name} rengi`}
            onClick={() => onChange(p.hex)}
            style={{
              width: '1.75rem',
              height: '1.75rem',
              backgroundColor: p.hex,
              borderRadius: 'var(--radius-0)',
              border: isSelected ? '2px solid var(--ink)' : '1px solid var(--rule-strong)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              position: 'relative',
              outlineOffset: '2px',
            }}
          >
            {isSelected && (
              <span
                style={{
                  width: '0.4rem',
                  height: '0.7rem',
                  border: 'solid #FFFFFF',
                  borderWidth: '0 2px 2px 0',
                  transform: 'rotate(40deg) translate(-1px, -2px)',
                }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
};
