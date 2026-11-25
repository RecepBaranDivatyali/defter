import React from 'react';
import { usePlannerStore } from '../state';
import type { NavigationTab } from '../state';
import { STRINGS } from '../strings';
import { weekdayOf, WEEKDAY_NAMES_TR } from '../domain';
import { useLocalNow } from '../hooks';

const MONTH_NAMES_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

interface NavigationProps {
  className?: string;
}

export const Navigation: React.FC<NavigationProps> = ({ className = '' }) => {
  const activeTab = usePlannerStore((state) => state.activeTab);
  const setActiveTab = usePlannerStore((state) => state.setActiveTab);

  const now = useLocalNow(true);
  const dayNum = parseInt(now.date.slice(8, 10), 10);
  const monthNum = parseInt(now.date.slice(5, 7), 10) - 1;
  const monthName = MONTH_NAMES_TR[monthNum];
  const weekdayIndex = weekdayOf(now.date);
  const weekdayName = WEEKDAY_NAMES_TR[weekdayIndex];

  const tabs: { key: NavigationTab; label: string }[] = [
    { key: 'today', label: STRINGS.nav.today },
    { key: 'calendar', label: STRINGS.nav.calendar },
    { key: 'tasks', label: STRINGS.nav.tasks },
    { key: 'attendance', label: STRINGS.nav.attendance },
    { key: 'courses', label: STRINGS.nav.courses },
    { key: 'data', label: STRINGS.nav.data },
  ];

  return (
    <>
      {/* Masaüstü Kenar Çubuğu (>= 768px) */}
      <aside
        className={`nav-sidebar ${className}`}
        style={{
          width: '208px',
          flex: '0 0 208px',
          borderRight: 'var(--bw) solid var(--rule-strong)',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: 'var(--paper)',
          minHeight: '100vh',
          userSelect: 'none',
        }}
      >
        {/* Tarih Yaprağı */}
        <div
          style={{
            padding: 'var(--sp-5) var(--sp-4)',
            borderBottom: 'var(--bw) solid var(--rule)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--sp-2)' }}>
            <span
              className="figure today-mark"
              style={{ fontSize: 'var(--fs-6)', lineHeight: 1 }}
            >
              {dayNum}
            </span>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontWeight: 700,
                  fontSize: 'var(--fs-3)',
                  lineHeight: 'var(--lh-tight)',
                }}
              >
                {monthName}
              </span>
              <span className="caption faint">{weekdayName}</span>
            </div>
          </div>
        </div>

        {/* Sekme Menüsü */}
        <nav
          aria-label="Ana Gezinme"
          style={{
            display: 'flex',
            flexDirection: 'column',
            padding: 'var(--sp-3) 0',
            flex: '1 1 auto',
          }}
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: 'var(--sp-3) var(--sp-4)',
                  fontSize: 'var(--fs-2)',
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? 'var(--ink)' : 'var(--ink-2)',
                  backgroundColor: isActive ? 'var(--surface)' : 'transparent',
                  borderLeft: isActive
                    ? '3px solid var(--ink)'
                    : '3px solid transparent',
                  textAlign: 'left',
                  cursor: 'pointer',
                  transition: 'background-color var(--dur-1) var(--ease)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Alt Bilgi */}
        <div
          style={{
            padding: 'var(--sp-4)',
            borderTop: 'var(--bw) solid var(--rule)',
            fontSize: 'var(--fs-0)',
            color: 'var(--ink-3)',
          }}
        >
          <span>{STRINGS.app.title}</span> — <span>{STRINGS.app.subtitle}</span>
        </div>
      </aside>

      {/* Mobil Alt Çubuk (< 768px) */}
      <nav
        className="nav-mobile-bottom"
        aria-label="Mobil Gezinme"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          height: 'calc(var(--tabbar-h) + env(safe-area-inset-bottom))',
          backgroundColor: 'var(--paper)',
          borderTop: 'var(--bw) solid var(--rule-strong)',
          display: 'none', // CSS media query ile kontrol edilecek
          zIndex: 'var(--z-nav)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        <div
          style={{
            display: 'flex',
            width: '100%',
            height: 'var(--tabbar-h)',
            alignItems: 'stretch',
          }}
        >
          {tabs
            .filter((t) => t.key !== 'data')
            .map((tab) => {
              const isActive = activeTab === tab.key;
              const mobileLabel = tab.key === 'courses' ? 'Dersler' : tab.label;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-label={tab.label}
                  onClick={() => setActiveTab(tab.key)}
                  style={{
                    flex: '1 1 0',
                    minWidth: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 'var(--fs-0)',
                    fontWeight: isActive ? 700 : 500,
                    color: isActive ? 'var(--ink)' : 'var(--ink-2)',
                    borderTop: isActive
                      ? '3px solid var(--ink)'
                      : '3px solid transparent',
                    backgroundColor: isActive ? 'var(--surface)' : 'transparent',
                    cursor: 'pointer',
                    padding: '0 4px',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {mobileLabel}
                </button>
              );
            })}
        </div>
      </nav>
    </>
  );
};
