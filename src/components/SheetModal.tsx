import React, { useEffect, useRef } from 'react';
import { STRINGS } from '../strings';

interface SheetModalProps {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  width?: string;
}

export const SheetModal: React.FC<SheetModalProps> = ({
  isOpen,
  title,
  onClose,
  children,
  width = '440px',
}) => {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
      style={{
        display: 'flex',
        justifyContent: 'flex-end',
        alignItems: 'stretch',
        zIndex: 'var(--z-sheet)',
      }}
    >
      <div
        ref={panelRef}
        className="sheet"
        style={{
          width: '100%',
          maxWidth: width,
          height: '100%',
          maxHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 0,
          borderRight: 0,
          borderTop: 0,
          borderBottom: 0,
          overflowY: 'auto',
          backgroundColor: 'var(--surface)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 'calc(var(--sp-4) + env(safe-area-inset-top)) var(--sp-5) var(--sp-4)',
            borderBottom: 'var(--bw) solid var(--rule-strong)',
            backgroundColor: 'var(--paper)',
          }}
        >
          <h2 id="sheet-title" style={{ fontSize: 'var(--fs-3)', margin: 0 }}>
            {title}
          </h2>
          <button
            type="button"
            className="btn btn--quiet btn--sm"
            onClick={onClose}
            aria-label={STRINGS.common.close}
          >
            {STRINGS.common.close}
          </button>
        </div>

        <div
          style={{
            padding: 'var(--sp-5) var(--sp-5) calc(var(--sp-5) + env(safe-area-inset-bottom))',
            flex: '1 1 auto',
            overflowY: 'auto',
            overflowX: 'hidden',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};
