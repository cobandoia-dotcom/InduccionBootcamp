export function normalizeFichaCode(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 24);
}

export function normalizeDocumentId(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 30);
}

export function normalizeAulaCode(raw: string): string {
  return raw.trim().toUpperCase().slice(0, 20);
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashAulaAccessCode(
  fichaCodigo: string,
  aulaCode: string
): Promise<string> {
  const cleanFicha = normalizeFichaCode(fichaCodigo);
  const cleanAula = normalizeAulaCode(aulaCode);
  return sha256Hex(`${cleanFicha}:${cleanAula}`);
}

export function generateSaltHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashApprenticePin(
  pin: string,
  saltHex: string
): Promise<string> {
  return sha256Hex(`${saltHex}:${pin.trim()}`);
}

const YOUTUBE_VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

export function isValidYouTubeVideoId(id: string | undefined | null): id is string {
  return typeof id === 'string' && YOUTUBE_VIDEO_ID_REGEX.test(id.trim());
}

export function extractYouTubeVideoId(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  if (YOUTUBE_VIDEO_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(
      'Enlace de YouTube no válido. Pega una URL de youtube.com o youtu.be, o deja el campo vacío.'
    );
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Solo se admiten enlaces HTTPS de YouTube.');
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    throw new Error(
      'Solo se permiten enlaces de YouTube (youtube.com o youtu.be).'
    );
  }

  let candidate = '';
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    candidate = segments[0] || '';
  } else if (parsed.pathname === '/watch' || parsed.pathname.startsWith('/watch/')) {
    candidate = parsed.searchParams.get('v') || '';
  } else if (
    segments.length >= 2 &&
    ['embed', 'shorts', 'live', 'v'].includes(segments[0])
  ) {
    candidate = segments[1] || '';
  }

  if (!YOUTUBE_VIDEO_ID_REGEX.test(candidate)) {
    throw new Error(
      'No se pudo identificar el video en el enlace de YouTube. Verifica la URL (ej. https://www.youtube.com/watch?v=...).'
    );
  }

  return candidate;
}

export function buildYouTubeWatchUrl(videoId: string): string {
  if (!isValidYouTubeVideoId(videoId)) return '';
  return `https://www.youtube.com/watch?v=${videoId.trim()}`;
}

export function buildYouTubeEmbedUrl(videoId: string): string {
  if (!isValidYouTubeVideoId(videoId)) return '';
  return `https://www.youtube-nocookie.com/embed/${videoId.trim()}?rel=0`;
}

const INSTITUTIONAL_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export function isValidInstitutionalImageDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length >= 30 &&
    value.length <= 700000 &&
    INSTITUTIONAL_DATA_URL_REGEX.test(value)
  );
}

const GOOGLE_DRIVE_RESOURCE_REGEX =
  /^https:\/\/drive\.google\.com\/(file\/d\/[a-zA-Z0-9_-]{10,120}(\/[a-zA-Z0-9_-]*)?(\?[a-zA-Z0-9_\-=&%.]+)?|(open|uc)\?[a-zA-Z0-9_\-=&%.]*id=[a-zA-Z0-9_-]{10,120}[a-zA-Z0-9_\-=&%.]*|drive\/(u\/[0-9]+\/)?folders\/[a-zA-Z0-9_-]{10,120}(\?[a-zA-Z0-9_\-=&%.]+)?)$/;

export function isValidGoogleDriveUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length < 24 || trimmed.length > 512) return false;
  if (!GOOGLE_DRIVE_RESOURCE_REGEX.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === 'drive.google.com' &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

export function validateGoogleDriveResourceUrl(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error(
      'Ingresa el enlace de Google Drive del manual audiovisual del aprendiz.'
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(
      'El enlace ingresado no es una URL válida. Debe iniciar por https://drive.google.com/...'
    );
  }

  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    throw new Error(
      'Solo se permiten enlaces seguros HTTPS de Google Drive (https://drive.google.com/...).'
    );
  }

  if (parsed.hostname.toLowerCase() !== 'drive.google.com') {
    throw new Error(
      'El enlace debe corresponder a Google Drive (drive.google.com).'
    );
  }

  if (!isValidGoogleDriveUrl(trimmed)) {
    throw new Error(
      'Formato de enlace de Google Drive no admitido. Usa un enlace compartido de archivo o carpeta (ej. https://drive.google.com/file/d/.../view).'
    );
  }

  return trimmed;
}

