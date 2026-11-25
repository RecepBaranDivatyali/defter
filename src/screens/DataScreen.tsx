import React, { useRef, useState } from 'react';
import { usePlannerStore } from '../state';
import { STRINGS } from '../strings';
import { localNow, exportToIcs } from '../domain';
import { exportTextFile } from '../native/fileExport';

export const DataScreen: React.FC = () => {
  const exportDataJson = usePlannerStore((state) => state.exportDataJson);
  const importDataJson = usePlannerStore((state) => state.importDataJson);
  const loadSample = usePlannerStore((state) => state.loadSample);
  const clearAll = usePlannerStore((state) => state.clearAll);
  const courses = usePlannerStore((state) => state.courses);
  const categories = usePlannerStore((state) => state.categories);
  const slots = usePlannerStore((state) => state.slots);
  const tasks = usePlannerStore((state) => state.tasks);
  const events = usePlannerStore((state) => state.events);
  const attendances = usePlannerStore((state) => state.attendances);
  const exams = usePlannerStore((state) => state.exams);

  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  // JSON Dışa Aktarma
  const handleExport = async () => {
    try {
      const json = exportDataJson();
      const now = localNow();
      const res = await exportTextFile({
        filename: `planner-yedek-${now.date}.json`,
        content: json,
        mimeType: 'application/json',
        shareTitle: 'Defter yedeği',
      });
      if (!res.canceled) {
        setMessage({ type: 'ok', text: STRINGS.data.exportSuccess });
      }
    } catch (e) {
      setMessage({
        type: 'error',
        text: STRINGS.data.exportError((e as Error).message),
      });
    }
  };

  // iCalendar (.ics) Dışa Aktarma
  const handleExportIcs = async () => {
    try {
      const ics = exportToIcs({
        schemaVersion: 1,
        courses,
        categories,
        slots,
        attendances,
        events,
        tasks,
        exams,
      });
      const res = await exportTextFile({
        filename: 'defter-takvim.ics',
        content: ics,
        mimeType: 'text/calendar;charset=utf-8',
        shareTitle: 'Defter takvimi',
      });
      if (!res.canceled) {
        setMessage({ type: 'ok', text: STRINGS.data.exportIcsSuccess });
      }
    } catch (e) {
      setMessage({
        type: 'error',
        text: STRINGS.data.exportIcsError((e as Error).message),
      });
    }
  };

  // JSON İçe Aktarma
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        const res = importDataJson(content);
        if (res.ok) {
          setMessage({
            type: 'ok',
            text: `${STRINGS.data.importSuccess}${STRINGS.data.importCountBadge(res.count)}`,
          });
        } else {
          setMessage({
            type: 'error',
            text: `${STRINGS.data.importError}${res.error}`,
          });
        }
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    reader.onerror = () => {
      setMessage({
        type: 'error',
        text: STRINGS.data.fileReadError,
      });
    };
    reader.readAsText(file);
  };

  // Örnek Veri Yükleme
  const handleLoadSample = async () => {
    await loadSample();
    setMessage({ type: 'ok', text: STRINGS.data.sampleLoaded });
  };

  // Verileri Temizleme
  const handleClearAll = async () => {
    if (window.confirm(STRINGS.data.clearAllConfirm)) {
      await clearAll();
      setMessage({ type: 'ok', text: STRINGS.data.allCleared });
    }
  };

  return (
    <div className="container reading" style={{ paddingBlock: 'var(--sp-6)' }}>
      {/* Başlık */}
      <header style={{ marginBottom: 'var(--sp-6)' }}>
        <h1 style={{ margin: 0 }}>{STRINGS.data.title}</h1>
        <p className="caption faint" style={{ marginTop: 'var(--sp-1)' }}>
          {STRINGS.data.description}
        </p>
      </header>

      {/* Bildirim Mesajı */}
      {message && (
        <div
          style={{
            marginBottom: 'var(--sp-5)',
            padding: 'var(--sp-3) var(--sp-4)',
            backgroundColor:
              message.type === 'ok' ? 'var(--green-tint)' : 'var(--red-tint)',
            borderLeft: `4px solid ${
              message.type === 'ok' ? 'var(--green)' : 'var(--red)'
            }`,
            borderRadius: 'var(--radius-1)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 'var(--sp-3)',
          }}
        >
          <span
            style={{
              color: message.type === 'ok' ? 'var(--green)' : 'var(--red)',
              fontWeight: 600,
            }}
          >
            {message.text}
          </span>
          <button
            type="button"
            className="btn btn--quiet btn--sm"
            onClick={() => setMessage(null)}
          >
            {STRINGS.common.close}
          </button>
        </div>
      )}

      {/* Mevcut Durum Özeti */}
      <section
        style={{
          border: 'var(--bw) solid var(--rule-strong)',
          backgroundColor: 'var(--surface)',
          padding: 'var(--sp-5)',
          borderRadius: 'var(--radius-1)',
          marginBottom: 'var(--sp-6)',
        }}
      >
        <h2 style={{ fontSize: 'var(--fs-3)', marginBottom: 'var(--sp-3)' }}>
          {STRINGS.data.statusHeading}
        </h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
            gap: 'var(--sp-3)',
          }}
        >
          <div>
            <div className="figure">{courses.length}</div>
            <div className="caption faint">{STRINGS.data.coursesCount}</div>
          </div>
          <div>
            <div className="figure">{categories.length}</div>
            <div className="caption faint">{STRINGS.data.categoriesCount}</div>
          </div>
          <div>
            <div className="figure">{slots.length}</div>
            <div className="caption faint">{STRINGS.data.slotsCount}</div>
          </div>
          <div>
            <div className="figure">{attendances.length}</div>
            <div className="caption faint">{STRINGS.data.attendancesCount}</div>
          </div>
          <div>
            <div className="figure">{tasks.length}</div>
            <div className="caption faint">{STRINGS.data.tasksCount}</div>
          </div>
          <div>
            <div className="figure">{events.length}</div>
            <div className="caption faint">{STRINGS.data.eventsCount}</div>
          </div>
          <div>
            <div className="figure">{exams.length}</div>
            <div className="caption faint">{STRINGS.data.examsCount}</div>
          </div>
        </div>
      </section>

      {/* Aksiyonlar */}
      <div className="stack" style={{ gap: 'var(--sp-5)' }}>
        {/* Takvimi İndir (.ics) */}
        <div
          style={{
            border: 'var(--bw) solid var(--rule)',
            backgroundColor: 'var(--surface)',
            padding: 'var(--sp-4)',
            borderRadius: 'var(--radius-1)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--sp-3)',
          }}
        >
          <div>
            <strong style={{ display: 'block', fontSize: 'var(--fs-2)' }}>
              {STRINGS.data.exportIcsBtn}
            </strong>
            <span className="caption faint">{STRINGS.data.exportIcsHint}</span>
          </div>
          <button
            type="button"
            className="btn btn--sm"
            onClick={handleExportIcs}
          >
            {STRINGS.data.exportIcsBtn}
          </button>
        </div>

        {/* JSON Dışa Aktar */}
        <div
          style={{
            border: 'var(--bw) solid var(--rule)',
            backgroundColor: 'var(--surface)',
            padding: 'var(--sp-4)',
            borderRadius: 'var(--radius-1)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--sp-3)',
          }}
        >
          <div>
            <strong style={{ display: 'block', fontSize: 'var(--fs-2)' }}>
              {STRINGS.data.exportBtn}
            </strong>
            <span className="caption faint">{STRINGS.data.exportHint}</span>
          </div>
          <button
            type="button"
            className="btn btn--sm"
            onClick={handleExport}
          >
            {STRINGS.data.exportBtn}
          </button>
        </div>

        {/* İçe Aktar */}
        <div
          style={{
            border: 'var(--bw) solid var(--rule)',
            backgroundColor: 'var(--surface)',
            padding: 'var(--sp-4)',
            borderRadius: 'var(--radius-1)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--sp-3)',
          }}
        >
          <div>
            <strong style={{ display: 'block', fontSize: 'var(--fs-2)' }}>
              {STRINGS.data.importBtn}
            </strong>
            <span className="caption faint">{STRINGS.data.importHint}</span>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,text/plain,.json"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
            <button
              type="button"
              className="btn btn--quiet btn--sm"
              onClick={() => fileInputRef.current?.click()}
            >
              {STRINGS.data.selectAndUploadBtn}
            </button>
          </div>
        </div>

        {/* Örnek Veri Yükle */}
        <div
          style={{
            border: 'var(--bw) solid var(--rule)',
            backgroundColor: 'var(--surface)',
            padding: 'var(--sp-4)',
            borderRadius: 'var(--radius-1)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--sp-3)',
          }}
        >
          <div>
            <strong style={{ display: 'block', fontSize: 'var(--fs-2)' }}>
              {STRINGS.data.loadSampleBtn}
            </strong>
            <span className="caption faint">{STRINGS.data.loadSampleHint}</span>
          </div>
          <button
            type="button"
            className="btn btn--quiet btn--sm"
            onClick={handleLoadSample}
          >
            {STRINGS.data.loadSampleBtn}
          </button>
        </div>

        {/* Tümünü Temizle */}
        <div
          style={{
            border: 'var(--bw) solid var(--rule)',
            backgroundColor: 'var(--surface)',
            padding: 'var(--sp-4)',
            borderRadius: 'var(--radius-1)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--sp-3)',
          }}
        >
          <div>
            <strong className="t-danger" style={{ display: 'block', fontSize: 'var(--fs-2)' }}>
              {STRINGS.data.clearAllBtn}
            </strong>
            <span className="caption faint">
              {STRINGS.data.clearAllHint}
            </span>
          </div>
          <button
            type="button"
            className="btn btn--danger btn--sm"
            onClick={handleClearAll}
          >
            {STRINGS.data.clearAllBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
