export type ItemDownloadPhase =
  | 'idle'
  | 'preparing'
  | 'downloading'
  | 'completed'
  | 'error'
  | 'cancelled';

export interface ActiveDownloadState {
  phase: ItemDownloadPhase;
  percent: number;
  receivedBytes: number;
  totalBytes: number;
  speedBytesPerSec: number;
  error?: string;
}

export interface DeviceDownloadRecord {
  key: string;
  orderId: string;
  productId: string;
  fileName: string;
  sizeBytes: number;
  completedAt: string;
  downloadCount: number;
}

const STORAGE_PREFIX = 'indranewspaper_device_downloads_v1_';

function getStorageKey(uid: string): string {
  return `${STORAGE_PREFIX}${uid}`;
}

export function loadDeviceDownloads(uid: string): Record<string, DeviceDownloadRecord> {
  if (typeof window === 'undefined' || !uid) return {};
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, DeviceDownloadRecord>;
  } catch {
    return {};
  }
}

export function saveDeviceDownloads(
  uid: string,
  records: Record<string, DeviceDownloadRecord>
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(records));
  } catch {
    // Abaikan jika penyimpanan browser penuh atau dibatasi
  }
}

export function clearDeviceDownloads(uid: string): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.removeItem(getStorageKey(uid));
  } catch {
    // Abaikan
  }
}

export function formatTransferSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '—';
  if (bytesPerSec < 1024) return `${Math.round(bytesPerSec)} B/d`;
  if (bytesPerSec < 1024 * 1024) return `${(bytesPerSec / 1024).toFixed(1)} KB/d`;
  return `${(bytesPerSec / (1024 * 1024)).toFixed(2)} MB/d`;
}

function triggerBrowserSave(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
}

function triggerDirectLinkFallback(downloadUrl: string, fileName: string): void {
  const anchor = document.createElement('a');
  anchor.href = downloadUrl;
  anchor.download = fileName;
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export async function streamDownloadToDevice(params: {
  downloadUrl: string;
  fileName: string;
  expectedSizeBytes?: number;
  signal?: AbortSignal;
  onProgress: (progress: {
    percent: number;
    receivedBytes: number;
    totalBytes: number;
    speedBytesPerSec: number;
  }) => void;
}): Promise<{ finalBytes: number; mode: 'stream' | 'direct_fallback' }> {
  const { downloadUrl, fileName, expectedSizeBytes = 0, signal, onProgress } = params;

  const isSameOrigin =
    downloadUrl.startsWith('/') ||
    (typeof window !== 'undefined' && downloadUrl.startsWith(window.location.origin));

  let response: Response;
  try {
    response = await fetch(downloadUrl, {
      method: 'GET',
      credentials: isSameOrigin ? 'same-origin' : 'omit',
      signal,
    });
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }
    // Jika URL penyimpanan eksternal (mis. signed URL GCS) memblokir CORS fetch, gunakan unduhan langsung browser
    if (!isSameOrigin) {
      onProgress({
        percent: 100,
        receivedBytes: expectedSizeBytes,
        totalBytes: expectedSizeBytes,
        speedBytesPerSec: 0,
      });
      triggerDirectLinkFallback(downloadUrl, fileName);
      return { finalBytes: expectedSizeBytes, mode: 'direct_fallback' };
    }
    throw new Error('Koneksi terputus saat mengunduh berkas. Silakan coba lagi.');
  }

  if (!response.ok) {
    let errorMsg = `Gagal mengunduh berkas (HTTP ${response.status}).`;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        const json = (await response.json()) as { error?: string };
        if (json?.error) errorMsg = json.error;
      } catch {
        // Gunakan pesan bawaan
      }
    }
    throw new Error(errorMsg);
  }

  const contentLengthHeader = response.headers.get('content-length');
  const parsedContentLength = contentLengthHeader ? Number(contentLengthHeader) : 0;
  const totalBytes =
    Number.isFinite(parsedContentLength) && parsedContentLength > 0
      ? parsedContentLength
      : expectedSizeBytes;

  const mimeType = response.headers.get('content-type') || 'application/octet-stream';

  if (!response.body) {
    const blob = await response.blob();
    const finalBytes = blob.size || totalBytes;
    onProgress({
      percent: 100,
      receivedBytes: finalBytes,
      totalBytes: finalBytes,
      speedBytesPerSec: 0,
    });
    triggerBrowserSave(blob, fileName);
    return { finalBytes, mode: 'stream' };
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let receivedBytes = 0;
  const startedAt = performance.now();
  let lastEmitAt = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      const copy = new Uint8Array(value.byteLength);
      copy.set(value);
      chunks.push(copy);
      receivedBytes += value.byteLength;

      const now = performance.now();
      if (now - lastEmitAt >= 60 || (totalBytes > 0 && receivedBytes >= totalBytes)) {
        lastEmitAt = now;
        const elapsedSec = Math.max((now - startedAt) / 1000, 0.05);
        const speedBytesPerSec = receivedBytes / elapsedSec;
        const percent =
          totalBytes > 0
            ? Math.min(99, Math.round((receivedBytes / totalBytes) * 100))
            : Math.min(95, Math.round(100 - 100 / (1 + receivedBytes / 262144)));
        onProgress({
          percent,
          receivedBytes,
          totalBytes: Math.max(totalBytes, receivedBytes),
          speedBytesPerSec,
        });
      }
    }
  }

  const elapsedSec = Math.max((performance.now() - startedAt) / 1000, 0.05);
  const blob = new Blob(chunks, { type: mimeType });
  const finalBytes = blob.size || receivedBytes || totalBytes;

  onProgress({
    percent: 100,
    receivedBytes: finalBytes,
    totalBytes: finalBytes,
    speedBytesPerSec: finalBytes / elapsedSec,
  });

  triggerBrowserSave(blob, fileName);
  return { finalBytes, mode: 'stream' };
}
