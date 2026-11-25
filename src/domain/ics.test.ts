import { describe, expect, it } from 'vitest';
import { escapeIcsText, exportToIcs } from './ics';
import type { AppData } from './types';

const sampleData = (): AppData => ({
  schemaVersion: 1,
  categories: [
    { id: 'cat-work', name: 'İş, Proje', color: '#1F6F85' },
  ],
  courses: [
    { id: 'c-math', name: 'Matematik 101', code: 'MAT101', color: '#B5452F' },
  ],
  slots: [
    {
      id: 's-fri',
      courseId: 'c-math',
      kind: 'lecture',
      weekday: 4, // Cuma (validFrom 2025-02-03 Pazartesi -> ilk Cuma 2025-02-07)
      start: '09:00',
      end: '10:50',
      location: 'Amfi 1, B Blok; Kat 2',
      validFrom: '2025-02-03',
      validTo: '2025-05-30',
    },
  ],
  attendances: [
    { slotId: 's-fri', date: '2025-02-14', status: 'cancelled', note: 'Kar tatili' },
    { slotId: 's-fri', date: '2025-02-07', status: 'absent' },
  ],
  events: [
    {
      id: 'e-allday',
      title: 'Bahar Şenliği',
      start: '2025-05-10',
      end: '2025-05-12',
      allDay: true,
    },
    {
      id: 'e-timed',
      title: 'Proje Toplantısı; Grup 3',
      start: '2025-03-10T14:30',
      end: '2025-03-10T15:30',
      allDay: false,
      notes: 'Gündem:\n1. Mimari\n2. Testler',
      recurrence: { freq: 'weekly', interval: 2, until: '2025-04-30' },
    },
  ],
  tasks: [
    {
      id: 't-due-date',
      title: 'Ödev 1 Teslimi',
      priority: 'high',
      due: '2025-03-15',
      done: false,
      courseId: 'c-math',
      notes: 'PDF olarak yükle',
    },
    {
      id: 't-due-time',
      title: 'Quiz Hazırlığı',
      priority: 'urgent',
      due: '2025-03-20T18:00',
      done: false,
    },
    {
      id: 't-done',
      title: 'Tamamlanmış Görev',
      priority: 'low',
      due: '2025-03-10',
      done: true,
    },
    {
      id: 't-nodue',
      title: 'Tarihsiz Görev',
      priority: 'medium',
      done: false,
    },
  ],
});

describe('escapeIcsText', () => {
  it('RFC 5545 özel karakterlerini (\\, ;, ,, \\n) escape eder', () => {
    expect(escapeIcsText('A\\B;C,D\nE\r\nF')).toBe('A\\\\B\\;C\\,D\\nE\\nF');
  });
});

describe('exportToIcs', () => {
  it('RFC 5545 başlıkları ve CRLF satır sonları ile geçerli VCALENDAR üretir', () => {
    const ics = exportToIcs(sampleData());
    expect(ics.includes('\r\n')).toBe(true);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('VERSION:2.0\r\n');
    expect(ics).toContain('PRODID:-//Defter//Planner//TR\r\n');
    expect(ics).toContain('CALSCALE:GREGORIAN\r\n');
  });

  it('ders slotlarını ilk eşleşen weekday, RRULE ve EXDATE (cancelled) ile üretir', () => {
    const ics = exportToIcs(sampleData());
    expect(ics).toContain('UID:slot-s-fri@defter.local\r\n');
    // validFrom 2025-02-03 Pazartesi, weekday=4 (Cuma) -> ilk oturum 2025-02-07
    expect(ics).toContain('DTSTART:20250207T090000\r\n');
    expect(ics).toContain('DTEND:20250207T105000\r\n');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;UNTIL=20250530T235959\r\n');
    expect(ics).toContain('SUMMARY:Matematik 101 (Ders)\r\n');
    expect(ics).toContain('LOCATION:Amfi 1\\, B Blok\\; Kat 2\r\n');
    expect(ics).toContain('EXDATE:20250214T090000\r\n');
    // absent olan 2025-02-07 EXDATE olmamalı
    expect(ics).not.toContain('EXDATE:20250207T090000');
  });

  it('tüm gün ve saatli etkinlikleri RRULE ve escape edilmiş metinlerle üretir', () => {
    const ics = exportToIcs(sampleData());
    // Tüm gün: 2025-05-10 .. 2025-05-12 (dahil) -> DTEND VALUE=DATE 20250513 (exclusive)
    expect(ics).toContain('UID:event-e-allday@defter.local\r\n');
    expect(ics).toContain('DTSTART;VALUE=DATE:20250510\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20250513\r\n');
    expect(ics).toContain('SUMMARY:Bahar Şenliği\r\n');

    // Saatli ve tekrarlı
    expect(ics).toContain('UID:event-e-timed@defter.local\r\n');
    expect(ics).toContain('DTSTART:20250310T143000\r\n');
    expect(ics).toContain('DTEND:20250310T153000\r\n');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;INTERVAL=2;UNTIL=20250430T235959\r\n');
    expect(ics).toContain('SUMMARY:Proje Toplantısı\\; Grup 3\r\n');
    expect(ics).toContain('DESCRIPTION:Gündem:\\n1. Mimari\\n2. Testler\r\n');
  });

  it('yalnızca due tarihi olan tamamlanmamış görevleri [Görev] başlığıyla ekler', () => {
    const ics = exportToIcs(sampleData());
    expect(ics).toContain('UID:task-t-due-date@defter.local\r\n');
    expect(ics).toContain('SUMMARY:[Görev] Ödev 1 Teslimi\r\n');
    expect(ics).toContain('DTSTART;VALUE=DATE:20250315\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20250316\r\n');
    expect(ics).toContain('DESCRIPTION:Ders: Matematik 101\\nPDF olarak yükle\r\n');

    expect(ics).toContain('UID:task-t-due-time@defter.local\r\n');
    expect(ics).toContain('SUMMARY:[Görev] Quiz Hazırlığı\r\n');
    expect(ics).toContain('DTSTART:20250320T180000\r\n');
    expect(ics).toContain('DTEND:20250320T180000\r\n');

    // Tamamlanmış ve tarihsiz görevler dışa aktarılmaz
    expect(ics).not.toContain('t-done');
    expect(ics).not.toContain('Tamamlanmış Görev');
    expect(ics).not.toContain('t-nodue');
  });

  it('categoryId olan etkinlikler için CATEGORIES:<ad> (RFC 5545 kaçışlı) üretir', () => {
    const data: AppData = {
      ...sampleData(),
      events: [
        {
          id: 'ev-cat',
          title: 'İş Planlama',
          start: '2025-04-01T10:00',
          end: '2025-04-01T11:00',
          allDay: false,
          categoryId: 'cat-work',
        },
      ],
      tasks: [],
      slots: [],
    };
    const ics = exportToIcs(data);
    expect(ics).toContain('UID:event-ev-cat@defter.local\r\n');
    // 'İş, Proje' -> 'İş\, Proje'
    expect(ics).toContain('CATEGORIES:İş\\, Proje\r\n');
  });

  it('weekdays tanımlı weekly etkinlikler için RRULE BYDAY üretir (0=MO, 2=WE vb.)', () => {
    const data: AppData = {
      ...sampleData(),
      events: [
        {
          id: 'ev-weekly-byday',
          title: 'Haftalık Koşu',
          start: '2025-04-02T08:00',
          end: '2025-04-02T09:00',
          allDay: false,
          recurrence: {
            freq: 'weekly',
            weekdays: [0, 2], // Pazartesi ve Çarşamba -> MO,WE
          },
        },
        {
          id: 'ev-weekly-interval-byday',
          title: 'İki Haftada Bir Pilates',
          start: '2025-04-01T08:00',
          end: '2025-04-01T09:00',
          allDay: false,
          recurrence: {
            freq: 'weekly',
            interval: 2,
            weekdays: [1, 3], // Salı ve Perşembe -> TU,TH
          },
        },
      ],
      tasks: [],
      slots: [],
    };
    const ics = exportToIcs(data);
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE\r\n');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH\r\n');
  });

  it('yetim categoryId olan etkinlikte ham id yerine CATEGORIES satırı hiç basılmaz', () => {
    const data: AppData = {
      ...sampleData(),
      categories: [
        { id: 'cat-work', name: 'İş', color: '#1F6F85' },
      ],
      events: [
        {
          id: 'ev-orphan',
          title: 'Yetim Kategorili Etkinlik',
          start: '2025-04-01T10:00',
          end: '2025-04-01T11:00',
          allDay: false,
          categoryId: 'cat-nonexistent',
        },
      ],
      tasks: [],
      slots: [],
    };
    const ics = exportToIcs(data);
    expect(ics).toContain('UID:event-ev-orphan@defter.local\r\n');
    expect(ics).not.toContain('CATEGORIES:cat-nonexistent');
    expect(ics).not.toContain('CATEGORIES:\r\n');
    const eventBlock = ics.slice(
      ics.indexOf('UID:event-ev-orphan'),
      ics.indexOf('END:VEVENT', ics.indexOf('UID:event-ev-orphan')),
    );
    expect(eventBlock).not.toContain('CATEGORIES');
  });

  it('CalEvent.location tanımlıysa LOCATION satırı RFC 5545 kaçışıyla basılır, yoksa basılmaz', () => {
    const data: AppData = {
      ...sampleData(),
      events: [
        {
          id: 'ev-loc',
          title: 'Konferans',
          start: '2025-05-15T09:00',
          end: '2025-05-15T17:00',
          allDay: false,
          location: 'Kongre Merkezi; Salon A, Kat 1',
        },
        {
          id: 'ev-no-loc',
          title: 'Evden Çalışma',
          start: '2025-05-16T09:00',
          end: '2025-05-16T17:00',
          allDay: false,
        },
      ],
      tasks: [],
      slots: [],
    };
    const ics = exportToIcs(data);
    expect(ics).toContain('UID:event-ev-loc@defter.local\r\n');
    expect(ics).toContain('LOCATION:Kongre Merkezi\\; Salon A\\, Kat 1\r\n');

    const noLocBlock = ics.slice(
      ics.indexOf('UID:event-ev-no-loc'),
      ics.indexOf('END:VEVENT', ics.indexOf('UID:event-ev-no-loc')),
    );
    expect(noLocBlock).not.toContain('LOCATION');
  });

  it('Exam kayıtlarını [SINAV] özeti, DTSTART/DTEND, LOCATION ve DESCRIPTION ile VEVENT olarak dışa aktarır', () => {
    const data: AppData = {
      ...sampleData(),
      courses: [
        { id: 'c-math', name: 'Matematik 101', code: 'MAT101', color: '#B5452F' },
        { id: 'c-phys', name: 'Fizik 101', color: '#1F6F85' },
      ],
      exams: [
        {
          id: 'ex-vize',
          courseId: 'c-math',
          title: '1. Vize',
          type: 'midterm',
          date: '2025-04-20',
          start: '10:00',
          end: '12:00',
          location: 'Amfi 1, B Blok',
          notes: 'Hesap makinesi serbesttir; formül kağıdı dağıtılacak.',
        },
        {
          id: 'ex-final',
          courseId: 'c-phys',
          title: 'Genel Final',
          type: 'final',
          date: '2025-06-10',
          start: '14:00',
          end: '16:30',
        },
        {
          id: 'ex-invalid-time',
          courseId: 'c-math',
          title: 'Geçersiz Sınav',
          type: 'quiz',
          date: '2025-04-22',
          start: '15:00',
          end: '14:00', // start > end
        },
      ],
      slots: [],
      events: [],
      tasks: [],
    };

    const ics = exportToIcs(data);

    // ex-vize
    expect(ics).toContain('UID:exam-ex-vize@defter.local\r\n');
    expect(ics).toContain('DTSTART:20250420T100000\r\n');
    expect(ics).toContain('DTEND:20250420T120000\r\n');
    // Ders adı 'Matematik 101'
    expect(ics).toContain('SUMMARY:[SINAV] Matematik 101 - 1. Vize\r\n');
    expect(ics).toContain('LOCATION:Amfi 1\\, B Blok\r\n');
    expect(ics).toContain('DESCRIPTION:Hesap makinesi serbesttir\\; formül kağıdı dağıtılacak.\r\n');

    // ex-final (kodsuz ders, locationsuz, notesuz)
    expect(ics).toContain('UID:exam-ex-final@defter.local\r\n');
    expect(ics).toContain('DTSTART:20250610T140000\r\n');
    expect(ics).toContain('DTEND:20250610T163000\r\n');
    expect(ics).toContain('SUMMARY:[SINAV] Fizik 101 - Genel Final\r\n');

    const finalBlock = ics.slice(
      ics.indexOf('UID:exam-ex-final'),
      ics.indexOf('END:VEVENT', ics.indexOf('UID:exam-ex-final')),
    );
    expect(finalBlock).not.toContain('LOCATION');
    expect(finalBlock).not.toContain('DESCRIPTION');

    // Geçersiz sınav dışa aktarılmamalı
    expect(ics).not.toContain('ex-invalid-time');
  });

  it('iptal edilen (status === cancelled) sınavları .ics çıktısından hariç tutar', () => {
    const data: AppData = {
      ...sampleData(),
      exams: [
        {
          id: 'ex-active',
          courseId: 'c-math',
          title: 'Aktif Vize',
          type: 'midterm',
          date: '2025-04-20',
          start: '10:00',
          end: '12:00',
          status: 'upcoming',
        },
        {
          id: 'ex-cancelled',
          courseId: 'c-math',
          title: 'İptal Edilen Quiz',
          type: 'quiz',
          date: '2025-04-21',
          start: '13:00',
          end: '14:00',
          status: 'cancelled',
        },
      ],
      slots: [],
      events: [],
      tasks: [],
    };

    const ics = exportToIcs(data);
    expect(ics).toContain('UID:exam-ex-active@defter.local\r\n');
    expect(ics).not.toContain('ex-cancelled');
    expect(ics).not.toContain('İptal Edilen Quiz');
  });
});
