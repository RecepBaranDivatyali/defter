import {
  localNow,
  addDays,
  startOfWeek,
  COURSE_PALETTE,
} from '../domain';
import type {
  AppData,
  Course,
  Slot,
  Attendance,
  CalEvent,
  Task,
  Category,
  Exam,
  ISODate,
} from '../domain';

export function createSampleData(referenceDate?: ISODate): AppData {
  const today = referenceDate ?? localNow().date;
  const weekStart = startOfWeek(today);

  // Dönem: 4 hafta önceki Pazartesi başladı, 10 hafta sonra bitiyor
  const validFrom = addDays(weekStart, -28);
  const validTo = addDays(today, 70);

  // Ders 1: Matematik (Kiremit pigmenti)
  const mathId = 'sample-course-math';
  const mathColor = COURSE_PALETTE[0].hex; // #B5452F (Kiremit)

  // Ders 2: Fizik (Petrol pigmenti)
  const physId = 'sample-course-phys';
  const physColor = COURSE_PALETTE[4].hex; // #1F6F85 (Petrol)

  // Ders 3: Beden Eğitimi (Zeytin pigmenti, takipsiz ders)
  const peId = 'sample-course-pe';
  const peColor = COURSE_PALETTE[2].hex; // #667626 (Zeytin)

  // Ders 4: Programlama (Hardal pigmenti)
  const progId = 'sample-course-prog';
  const progColor = COURSE_PALETTE[1].hex; // #B97708 (Hardal)

  const courses: Course[] = [
    {
      id: mathId,
      name: 'Matematik',
      code: 'MATH 101',
      color: mathColor,
      absenceLimit: 6,
    },
    {
      id: physId,
      name: 'Fizik',
      code: 'PHYS 101',
      color: physColor,
      absenceLimit: 80,
      absenceLimitMode: 'percent',
      kindLimits: {
        lecture: { limit: 80, mode: 'percent' },
        lab: { limit: 80, mode: 'percent' },
      },
    },
    {
      id: peId,
      name: 'Beden Eğitimi',
      code: 'PE 101',
      color: peColor,
      trackAttendance: false,
    },
    {
      id: progId,
      name: 'Programlama',
      code: 'CS 101',
      color: progColor,
      absenceLimit: 4,
    },
  ];

  // Hayat Odaklı Planlayıcı Kategorileri: İş, Spor, Kişisel
  const workCatId = 'sample-cat-work';
  const sportCatId = 'sample-cat-sport';
  const personalCatId = 'sample-cat-personal';

  const categories: Category[] = [
    {
      id: workCatId,
      name: 'İş',
      color: COURSE_PALETTE[8].hex, // Kurşun
    },
    {
      id: sportCatId,
      name: 'Spor',
      color: COURSE_PALETTE[3].hex, // Çam
    },
    {
      id: personalCatId,
      name: 'Kişisel',
      color: COURSE_PALETTE[6].hex, // Erik
    },
  ];

  // Matematik Slotları:
  // Pzt (0) Ders 09:00-11:00, Çar (2) Ders 09:00-11:00, Cum (4) Ders 09:00-11:00
  // Sal (1) Recitation 13:00-15:00, Per (3) Lab 15:00-17:00
  // Fizik Slotları:
  // Pzt (0) Ders 11:30-13:30, Per (3) Ders 10:00-12:00, Cum (4) Lab 14:00-16:00
  const slots: Slot[] = [
    {
      id: 'slot-math-mon',
      courseId: mathId,
      kind: 'lecture',
      weekday: 0,
      start: '09:00',
      end: '11:00',
      location: 'Amfi A',
      validFrom,
      validTo,
      lessonCount: 2,
    },
    {
      id: 'slot-math-tue-rec',
      courseId: mathId,
      kind: 'recitation',
      weekday: 1,
      start: '13:00',
      end: '15:00',
      location: 'Derslik 204',
      validFrom,
      validTo,
    },
    {
      id: 'slot-math-wed',
      courseId: mathId,
      kind: 'lecture',
      weekday: 2,
      start: '09:00',
      end: '11:00',
      location: 'Amfi A',
      validFrom,
      validTo,
    },
    {
      id: 'slot-math-thu-lab',
      courseId: mathId,
      kind: 'lab',
      weekday: 3,
      start: '15:00',
      end: '17:00',
      location: 'Bilgisayar Lab 3',
      validFrom,
      validTo,
    },
    {
      id: 'slot-math-fri',
      courseId: mathId,
      kind: 'lecture',
      weekday: 4,
      start: '09:00',
      end: '11:00',
      location: 'Amfi A',
      validFrom,
      validTo,
    },
    {
      id: 'slot-phys-mon',
      courseId: physId,
      kind: 'lecture',
      weekday: 0,
      start: '11:30',
      end: '13:30',
      location: 'Fizik Amfisi',
      validFrom,
      validTo,
    },
    {
      id: 'slot-phys-thu',
      courseId: physId,
      kind: 'lecture',
      weekday: 3,
      start: '10:00',
      end: '12:00',
      location: 'Fizik Amfisi',
      validFrom,
      validTo,
    },
    {
      id: 'slot-phys-fri-lab',
      courseId: physId,
      kind: 'lab',
      weekday: 4,
      start: '14:00',
      end: '16:00',
      location: 'Optik Labı',
      validFrom,
      validTo,
    },
    {
      id: 'slot-pe-tue',
      courseId: peId,
      kind: 'lecture',
      weekday: 1,
      start: '10:00',
      end: '12:00',
      location: 'Spor Salonu',
      validFrom,
      validTo,
    },
  ];

  // Devamsızlık kayıtları (Geçmiş 3 haftadan, hafta başlangıcına göre hizalı):
  // Matematik: 3 devamsızlık (2 mazeretli)
  //   - 3 hafta önce Pzt: absent (Ders)
  //   - 3 hafta önce Salı: excused (Recitation)
  //   - 2 hafta önce Pzt: absent (Ders)
  //   - 2 hafta önce Perşembe: absent (Lab)
  //   - 1 hafta önce Pzt: attended (Ders)
  //   - 1 hafta önce Salı: excused (Recitation)
  //   - 1 hafta önce Çar: attended (Ders)
  // Fizik: 1 devamsızlık
  //   - 2 hafta önce Pzt: absent (Ders)
  //   - 1 hafta önce Pzt: attended (Ders)
  const rawAttendances: Attendance[] = [
    {
      slotId: 'slot-math-mon',
      date: addDays(weekStart, -21),
      status: 'absent',
      note: 'Hastalık',
    },
    {
      slotId: 'slot-math-tue-rec',
      date: addDays(weekStart, -20),
      status: 'excused',
      note: 'Raporlu',
    },
    {
      slotId: 'slot-math-mon',
      date: addDays(weekStart, -14),
      status: 'absent',
    },
    {
      slotId: 'slot-math-thu-lab',
      date: addDays(weekStart, -11),
      status: 'absent',
    },
    {
      slotId: 'slot-math-mon',
      date: addDays(weekStart, -7),
      status: 'attended',
    },
    {
      slotId: 'slot-math-tue-rec',
      date: addDays(weekStart, -6),
      status: 'excused',
      note: 'Dekanlık izni',
    },
    {
      slotId: 'slot-math-wed',
      date: addDays(weekStart, -5),
      status: 'attended',
    },
    {
      slotId: 'slot-phys-mon',
      date: addDays(weekStart, -14),
      status: 'absent',
    },
    {
      slotId: 'slot-phys-mon',
      date: addDays(weekStart, -7),
      status: 'attended',
    },
  ];
  const attendances: Attendance[] = rawAttendances.filter((a) => a.date <= today);

  // Görevler (Acil, Yüksek, Orta, Düşük; gecikmiş, bugün, bu hafta, sonra, tarihsiz, tamamlanan)
  const tasks: Task[] = [
    {
      id: 'task-overdue-1',
      title: 'Fizik Deney Föyü Hazırlığı',
      notes: 'Laboratuvar öncesi föydeki ön soruları çöz ve çıktısını al.',
      priority: 'urgent',
      due: `${addDays(today, -2)}T23:59`,
      done: false,
      courseId: physId,
    },
    {
      id: 'task-today-1',
      title: 'Matematik Ödevi #3 Teslimi',
      notes: 'Analiz problemlerinin çözümleri el yazısıyla teslim edilecek.',
      priority: 'high',
      due: `${today}T17:00`,
      done: false,
      courseId: mathId,
    },
    {
      id: 'task-today-2',
      title: 'Kütüphaneden kitap iadesi',
      priority: 'low',
      due: today,
      done: false,
    },
    {
      id: 'task-thisweek-1',
      title: 'Fizik Ara Sınav Çalışma Grubu',
      notes: 'Kütüphane grup çalışma odasında 2024 soruları çözülecek.',
      priority: 'medium',
      due: `${addDays(today, 2)}T14:00`,
      done: false,
      courseId: physId,
    },
    {
      id: 'task-later-1',
      title: 'Dönem Projesi Konu Seçimi ve Onayı',
      notes: 'Danışman hocaya e-posta ile bildirilmesi gerekiyor.',
      priority: 'high',
      due: addDays(today, 10),
      done: false,
      courseId: mathId,
    },
    {
      id: 'task-work-1',
      title: 'Haftalık Proje İlerleme Raporu',
      notes: 'Ekip koordinatörüne e-posta ile gönderilecek.',
      priority: 'high',
      due: `${today}T18:00`,
      done: false,
      categoryId: workCatId,
    },
    {
      id: 'task-personal-1',
      title: 'Diş Hekimi Kontrol Randevusu Al',
      priority: 'medium',
      due: addDays(today, 3),
      done: false,
      categoryId: personalCatId,
    },
    {
      id: 'task-undated-1',
      title: 'İngilizce makale okuma listesi oluştur',
      priority: 'low',
      done: false,
    },
    {
      id: 'task-done-1',
      title: 'Ders kayıt formu danışman onayı',
      priority: 'urgent',
      due: addDays(today, -10),
      done: true,
      doneAt: `${addDays(today, -11)}T11:00`,
    },
  ];

  // Etkinlikler
  const events: CalEvent[] = [
    {
      id: 'event-weekly-gym',
      title: 'Fitness / Spor Salonu',
      start: `${validFrom}T18:30`,
      end: `${validFrom}T20:00`,
      allDay: false,
      categoryId: sportCatId,
      notes: 'Pazartesi, Çarşamba ve Cuma akşam antrenmanı',
      recurrence: {
        freq: 'weekly',
        interval: 1,
        weekdays: [0, 2, 4], // Pzt, Çar, Cum
        until: validTo,
      },
    },
    {
      id: 'event-weekly-seminar',
      title: 'Bölüm Semineri',
      start: `${addDays(weekStart, -12)}T14:30`,
      end: `${addDays(weekStart, -12)}T16:00`,
      allDay: false,
      color: COURSE_PALETTE[5].hex, // Lacivert
      notes: 'Her hafta Çarşamba 14:30 Amfi C',
      recurrence: {
        freq: 'weekly',
        interval: 1,
        until: validTo,
      },
    },
    {
      id: 'event-today',
      title: 'Öğrenci Temsilciliği Toplantısı',
      start: `${today}T18:00`,
      end: `${today}T19:30`,
      allDay: false,
      color: COURSE_PALETTE[1].hex, // Hardal
      notes: 'Öğrenci merkezinde genel kurul',
    },
    {
      id: 'event-all-day',
      title: 'Cumhuriyet Bayramı Tatili',
      start: `${addDays(today, 5)}T00:00`,
      end: `${addDays(today, 5)}T23:59`,
      allDay: true,
      color: COURSE_PALETTE[0].hex,
    },
  ];

  // Sınavlar (Vize, Final vb.)
  const exams: Exam[] = [
    {
      id: 'exam-math-midterm',
      courseId: mathId,
      title: 'Matematik 1. Vize',
      type: 'midterm',
      date: addDays(today, 12), // Kasım ortası
      start: '10:00',
      end: '12:00',
      location: 'YP-A1',
      notes: 'İlk 4 bölüm dahil, hesap makinesi yasaktır.',
      status: 'upcoming',
    },
    {
      id: 'exam-prog-midterm',
      courseId: progId,
      title: 'Programlama Vize',
      type: 'midterm',
      date: addDays(today, -8), // Kasım başı geçmiş bir tarih
      start: '13:40',
      end: '15:30',
      location: 'U1',
      notes: 'Laboratuvarda uygulamalı vize sınavı.',
      status: 'attended',
    },
  ];

  return {
    schemaVersion: 1,
    categories,
    courses,
    slots,
    attendances,
    events,
    tasks,
    exams,
  };
}
