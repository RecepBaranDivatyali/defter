import { useEffect, useState } from 'react';
import { localNow } from '../domain';
import type { LocalNow } from '../domain';

/**
 * Yerel tarih/saat bilgisini reaktif olarak tutar:
 * 60 sn aralıkla ve pencere odak / görünürlük / uygulama devam ('defter:app-resume')
 * olaylarında anında güncellenir.
 */
export function useLocalNow(dateOnly = false): LocalNow {
  const [now, setNow] = useState<LocalNow>(() => localNow());

  useEffect(() => {
    const refresh = () => {
      const next = localNow();
      setNow((prev) => {
        if (dateOnly) {
          return prev.date === next.date ? prev : next;
        }
        return prev.date === next.date && prev.time === next.time ? prev : next;
      });
    };

    const timer = window.setInterval(refresh, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refresh();
      }
    };

    window.addEventListener('focus', refresh);
    window.addEventListener('defter:app-resume', refresh);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('defter:app-resume', refresh);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [dateOnly]);

  return now;
}
