import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export interface ExportTextFileOptions {
  filename: string;
  content: string;
  mimeType: string;
  shareTitle: string;
}

export interface ExportTextFileResult {
  shared: boolean;
  canceled?: boolean;
}

function isShareCanceledError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const message = (err as { message?: unknown }).message;
  if (typeof message !== 'string') return false;
  return /cancel|abort|dismiss/i.test(message);
}

/**
 * Web'de <a download>, Android/iOS (Capacitor) WebView'da Cache + Share.share ile dosya dışa aktarır.
 * Kullanıcı paylaşım sayfasını kapatırsa hata olarak fırlatmaz (`canceled: true` döner).
 */
export async function exportTextFile({
  filename,
  content,
  mimeType,
  shareTitle,
}: ExportTextFileOptions): Promise<ExportTextFileResult> {
  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    try {
      await Share.share({ title: shareTitle, url: written.uri });
      return { shared: true };
    } catch (err) {
      if (isShareCanceledError(err)) {
        return { shared: false, canceled: true };
      }
      throw err;
    }
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { shared: true };
}
