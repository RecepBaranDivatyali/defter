import { useEffect } from 'react';
import { usePlannerStore } from './state';
import { Navigation } from './components';
import {
  TodayScreen,
  CalendarScreen,
  TasksScreen,
  AttendanceScreen,
  CoursesScreen,
  DataScreen,
} from './screens';
import { STRINGS } from './strings';
import { useLocalNow } from './hooks';
import { syncWidgetNow } from './native/widgetBridge';

export function App() {
  const isInitialized = usePlannerStore((state) => state.isInitialized);
  const init = usePlannerStore((state) => state.init);
  const activeTab = usePlannerStore((state) => state.activeTab);
  const setActiveTab = usePlannerStore((state) => state.setActiveTab);
  const loadError = usePlannerStore((state) => state.loadError);

  useEffect(() => {
    init();
  }, [init]);

  useEffect(() => {
    if (isInitialized) {
      syncWidgetNow();
    }
  }, [isInitialized]);

  const now = useLocalNow(true);

  if (!isInitialized) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--paper)',
          color: 'var(--ink-2)',
          fontFamily: 'var(--font-serif)',
          fontSize: 'var(--fs-4)',
        }}
      >
        Yükleniyor…
      </div>
    );
  }

  return (
    <div className="app-shell" style={{ display: 'flex', minHeight: '100vh' }}>
      {/* Responsive Stiller */}
      <style>{`
        @media (max-width: 767px) {
          .nav-sidebar {
            display: none !important;
          }
          .nav-mobile-bottom {
            display: flex !important;
          }
          .mobile-header {
            display: flex !important;
          }
          .main-content {
            padding-bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom) + var(--sp-5)) !important;
          }
        }
        @media (min-width: 768px) {
          .mobile-header {
            display: none !important;
          }
        }
      `}</style>

      {/* Navigasyon (Masaüstü Sol Bar + Mobil Alt Bar) */}
      <Navigation />

      {/* Ana İçerik Alanı */}
      <div
        className="main-content"
        style={{
          flex: '1 1 auto',
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: 'var(--paper)',
        }}
      >
        {/* Yükleme Hatası Koruma Uyarısı */}
        {loadError && (
          <div
            style={{
              backgroundColor: 'var(--amber-tint)',
              borderBottom: '2px solid var(--amber)',
              padding: 'var(--sp-2) var(--sp-4)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 'var(--sp-2)',
            }}
          >
            <span className="t-warn" style={{ fontSize: 'var(--fs-1)', fontWeight: 600 }}>
              Kayıtlı verilerinizde bir uyumsuzluk tespit edildi ve koruma altına alındı.
            </span>
            <button
              type="button"
              className="btn btn--quiet btn--sm"
              onClick={() => setActiveTab('data')}
            >
              Yedek ve Veri Yönetimi
            </button>
          </div>
        )}

        {/* Mobil Üst Çubuk (< 768px) */}
        <header
          className="mobile-header"
          style={{
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 'calc(var(--sp-3) + env(safe-area-inset-top)) var(--sp-4) var(--sp-3)',
            borderBottom: 'var(--bw) solid var(--rule)',
            backgroundColor: 'var(--paper)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--sp-2)' }}>
            <span
              style={{
                fontFamily: 'var(--font-serif)',
                fontWeight: 700,
                fontSize: 'var(--fs-3)',
              }}
            >
              {STRINGS.app.title}
            </span>
            <span className="mono faint" style={{ fontSize: 'var(--fs-0)' }}>
              {now.date}
            </span>
          </div>

          <button
            type="button"
            className="btn btn--text btn--sm"
            onClick={() => setActiveTab('data')}
            style={{ fontSize: 'var(--fs-1)', textDecoration: 'none' }}
          >
            {STRINGS.nav.data}
          </button>
        </header>

        {/* Aktif Ekran */}
        <main style={{ flex: '1 1 auto' }}>
          {activeTab === 'today' && <TodayScreen />}
          {activeTab === 'calendar' && <CalendarScreen />}
          {activeTab === 'tasks' && <TasksScreen />}
          {activeTab === 'attendance' && <AttendanceScreen />}
          {activeTab === 'courses' && <CoursesScreen />}
          {activeTab === 'data' && <DataScreen />}
        </main>
      </div>
    </div>
  );
}

export default App;
