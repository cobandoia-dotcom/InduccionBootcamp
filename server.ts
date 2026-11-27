import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import {
  computeAnalytics,
  deleteEvaluation,
  getFichaRankingSnapshot,
  readEvaluations,
  saveEvaluation,
  syncFichaRankingBoard,
  upsertFichaRankingEntry,
} from './server/dataStore.ts';
import type {
  ActiveLivePrompt,
  AxisScore,
  CompetencyAxis,
  EvaluationRecord,
  LiveRoomState,
  RankingVisibilityMode,
  RoomParticipant,
  StoredRankingEntry,
} from './server/dataStore.ts';
import {
  DIAGNOSTIC_QUESTIONS,
  SENA_BADGES,
  gradeDiagnosticAnswers,
} from './src/data/senaContent.ts';

const PORT = 3000;

const app = express();
app.use(express.json({ limit: '1mb' }));

// ============================================================================
// Server-Side Security: Firebase Token Verification, PIN & Rate Limiter
// ============================================================================

const DATA_DIR = path.resolve(process.cwd(), 'data');
const INSTRUCTOR_PIN_FILE = path.join(DATA_DIR, 'instructor-pin.json');
const RATE_LIMITS_FILE = path.join(DATA_DIR, 'auth-rate-limits.json');
const SERVER_SECRETS_FILE = path.join(DATA_DIR, 'server-secrets.json');
const FIREBASE_CONFIG_FILE = path.resolve(process.cwd(), 'firebase-applet-config.json');

const FIREBASE_PROJECT_ID = (() => {
  try {
    const raw = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_FILE, 'utf-8')) as {
      projectId?: string;
    };
    return raw.projectId || 'vital-marking-bc62s';
  } catch {
    return 'vital-marking-bc62s';
  }
})();

const MAX_AUTH_ATTEMPTS = 5;
const MAX_PROOF_ATTEMPTS = 25;
const MAX_PROOF_GLOBAL_ATTEMPTS = 80;
const MAX_IP_ATTEMPTS = 30;
const LOCKOUT_DURATION_MS = 5 * 60 * 1000;

interface RateLimitBucket {
  failures: number;
  lockedUntil: number;
  lastAttemptAt: number;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadRateBuckets(): Map<string, RateLimitBucket> {
  const map = new Map<string, RateLimitBucket>();
  try {
    if (!fs.existsSync(RATE_LIMITS_FILE)) return map;
    const raw = JSON.parse(fs.readFileSync(RATE_LIMITS_FILE, 'utf-8')) as Record<
      string,
      RateLimitBucket
    >;
    const now = Date.now();
    for (const [k, v] of Object.entries(raw)) {
      if (!v || typeof v.failures !== 'number') continue;
      const expiredLock = v.lockedUntil > 0 && v.lockedUntil <= now;
      const stale = v.lockedUntil === 0 && now - v.lastAttemptAt >= LOCKOUT_DURATION_MS;
      if (!expiredLock && !stale) {
        map.set(k, v);
      }
    }
  } catch {
    // Start clean if file is unreadable
  }
  return map;
}

const authRateBuckets = loadRateBuckets();

function persistRateBuckets(): void {
  try {
    ensureDataDir();
    const now = Date.now();
    const serializable: Record<string, RateLimitBucket> = {};
    for (const [k, v] of authRateBuckets.entries()) {
      const expiredLock = v.lockedUntil > 0 && v.lockedUntil <= now;
      const stale = v.lockedUntil === 0 && now - v.lastAttemptAt >= LOCKOUT_DURATION_MS;
      if (!expiredLock && !stale) {
        serializable[k] = v;
      } else {
        authRateBuckets.delete(k);
      }
    }
    fs.writeFileSync(RATE_LIMITS_FILE, JSON.stringify(serializable, null, 2), 'utf-8');
  } catch {
    // Non-fatal persistence fallback
  }
}

interface ServerSecrets {
  sessionSecret: string;
  pinPepper: string;
}

let cachedFileSecrets: ServerSecrets | null = null;

function getPersistedSecrets(): ServerSecrets {
  if (cachedFileSecrets) return cachedFileSecrets;
  try {
    if (fs.existsSync(SERVER_SECRETS_FILE)) {
      const parsed = JSON.parse(
        fs.readFileSync(SERVER_SECRETS_FILE, 'utf-8')
      ) as Partial<ServerSecrets>;
      if (
        typeof parsed.sessionSecret === 'string' &&
        parsed.sessionSecret.length >= 32 &&
        typeof parsed.pinPepper === 'string' &&
        parsed.pinPepper.length >= 32
      ) {
        cachedFileSecrets = {
          sessionSecret: parsed.sessionSecret,
          pinPepper: parsed.pinPepper,
        };
        return cachedFileSecrets;
      }
    }
  } catch {
    // Regenerate below
  }

  ensureDataDir();
  const generated: ServerSecrets = {
    sessionSecret: crypto.randomBytes(32).toString('hex'),
    pinPepper: crypto.randomBytes(32).toString('hex'),
  };
  fs.writeFileSync(SERVER_SECRETS_FILE, JSON.stringify(generated, null, 2), 'utf-8');
  try {
    fs.chmodSync(SERVER_SECRETS_FILE, 0o600);
  } catch {
    // Ignore on platforms where chmod is unsupported
  }
  cachedFileSecrets = generated;
  return generated;
}

let warnedMissingSessionSecret = false;

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;
  if (!warnedMissingSessionSecret) {
    warnedMissingSessionSecret = true;
    console.warn(
      '[Cultura SENA] SESSION_SECRET no está configurado; usando secreto local en data/server-secrets.json.'
    );
  }
  return getPersistedSecrets().sessionSecret;
}

function getPinPepper(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) {
    return crypto.createHmac('sha256', envSecret).update('cultura-sena-pin-pepper-v1').digest('hex');
  }
  return getPersistedSecrets().pinPepper;
}

function computeApprenticePinCheckHash(
  fichaCodigo: string,
  documentId: string,
  pin: string
): string {
  return crypto
    .createHmac('sha256', getPinPepper())
    .update(`pinv1:${fichaCodigo}:${documentId}:${pin}`)
    .digest('hex');
}

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function inspectBucket(key: string, maxAttempts = MAX_AUTH_ATTEMPTS) {
  const now = Date.now();
  const bucket = authRateBuckets.get(key);
  if (!bucket) {
    return { allowed: true, remainingAttempts: maxAttempts, retryAfterSeconds: 0 };
  }
  if (bucket.lockedUntil > now) {
    return {
      allowed: false,
      remainingAttempts: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.lockedUntil - now) / 1000)),
    };
  }
  if (bucket.lockedUntil > 0 && bucket.lockedUntil <= now) {
    authRateBuckets.delete(key);
    persistRateBuckets();
    return { allowed: true, remainingAttempts: maxAttempts, retryAfterSeconds: 0 };
  }
  if (now - bucket.lastAttemptAt >= LOCKOUT_DURATION_MS) {
    authRateBuckets.delete(key);
    persistRateBuckets();
    return { allowed: true, remainingAttempts: maxAttempts, retryAfterSeconds: 0 };
  }
  return {
    allowed: true,
    remainingAttempts: Math.max(0, maxAttempts - bucket.failures),
    retryAfterSeconds: 0,
  };
}

function recordBucketFailure(key: string, maxAttempts = MAX_AUTH_ATTEMPTS) {
  const now = Date.now();
  const current = authRateBuckets.get(key);
  if (current && current.lockedUntil > now) {
    return {
      allowed: false,
      remainingAttempts: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((current.lockedUntil - now) / 1000)),
    };
  }
  const nextFailures =
    current && now - current.lastAttemptAt < LOCKOUT_DURATION_MS ? current.failures + 1 : 1;
  const lockedUntil = nextFailures >= maxAttempts ? now + LOCKOUT_DURATION_MS : 0;
  authRateBuckets.set(key, {
    failures: nextFailures,
    lockedUntil,
    lastAttemptAt: now,
  });
  persistRateBuckets();
  return {
    allowed: lockedUntil === 0,
    remainingAttempts: Math.max(0, maxAttempts - nextFailures),
    retryAfterSeconds: lockedUntil > 0 ? Math.ceil(LOCKOUT_DURATION_MS / 1000) : 0,
  };
}

function resetBucket(key: string): void {
  if (authRateBuckets.delete(key)) {
    persistRateBuckets();
  }
}

// ----------------------------------------------------------------------------
// Zero-IAM Firebase ID Token Verifier (Google public x509 certs)
// ----------------------------------------------------------------------------
const SECURETOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: { certs: Record<string, string>; expiresAt: number } = {
  certs: {},
  expiresAt: 0,
};

async function getFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedCerts.expiresAt > now && Object.keys(cachedCerts.certs).length > 0) {
    return cachedCerts.certs;
  }
  try {
    const resp = await fetch(SECURETOKEN_CERTS_URL);
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} al consultar certificados públicos de Firebase.`);
    }
    const cacheControl = resp.headers.get('cache-control') || '';
    const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
    const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
    const certs = (await resp.json()) as Record<string, string>;
    cachedCerts = { certs, expiresAt: now + Math.max(60_000, maxAgeMs) };
    return certs;
  } catch (err) {
    if (Object.keys(cachedCerts.certs).length > 0) {
      console.warn(
        '[Cultura SENA] No se pudieron renovar certificados de Firebase; usando caché temporal:',
        err instanceof Error ? err.message : String(err)
      );
      return cachedCerts.certs;
    }
    throw err;
  }
}

export interface VerifiedFirebaseUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
  isAnonymous: boolean;
}

class FirebaseCertUnavailableError extends Error {}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseUser | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
    firebase?: { sign_in_provider?: string };
  };

  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf-8'));
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    typeof payload.sub !== 'string' ||
    payload.sub.length < 1 ||
    payload.sub.length > 128 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec - 60 ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300
  ) {
    return null;
  }

  let certs: Record<string, string>;
  try {
    certs = await getFirebasePublicCerts(false);
    if (!certs[header.kid]) {
      certs = await getFirebasePublicCerts(true);
    }
  } catch (err) {
    throw new FirebaseCertUnavailableError(
      err instanceof Error ? err.message : 'Certificados Firebase no disponibles'
    );
  }

  const certPem = certs[header.kid];
  if (!certPem) return null;

  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const sigBuf = Buffer.from(sigB64, 'base64url');
    if (!verifier.verify(certPem, sigBuf)) {
      return null;
    }
  } catch {
    return null;
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : undefined,
    emailVerified: payload.email_verified === true,
    isAnonymous: payload.firebase?.sign_in_provider === 'anonymous',
  };
}

function extractBearerToken(req: express.Request): string {
  const authHeader = req.headers.authorization || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

async function requireFirebaseUser(
  req: express.Request,
  res: express.Response,
  options?: { requireVerifiedEmail?: boolean }
): Promise<VerifiedFirebaseUser | null> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Token de sesión Firebase requerido.' });
    return null;
  }
  let verified: VerifiedFirebaseUser | null = null;
  try {
    verified = await verifyFirebaseIdToken(token);
  } catch (err) {
    console.error('[Cultura SENA] Error verificando token Firebase:', err);
    res.status(503).json({
      error:
        'El servicio de verificación está temporalmente ocupado. Intenta nuevamente en unos segundos.',
    });
    return null;
  }
  if (!verified) {
    res.status(401).json({ error: 'Sesión Firebase inválida o expirada.' });
    return null;
  }
  if (options?.requireVerifiedEmail && (!verified.emailVerified || !verified.email)) {
    res.status(403).json({
      error: 'Se requiere una cuenta Google con correo verificado para esta operación.',
    });
    return null;
  }
  return verified;
}

interface StoredPinRecord {
  salt: string;
  hash: string;
  configuredByEmail?: string;
  createdAt: string;
}

function readStoredPinRecord(): StoredPinRecord | null {
  try {
    if (!fs.existsSync(INSTRUCTOR_PIN_FILE)) return null;
    const raw = fs.readFileSync(INSTRUCTOR_PIN_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoredPinRecord>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        configuredByEmail: parsed.configuredByEmail,
        createdAt: parsed.createdAt || new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function getInstructorPinMode(): 'env' | 'claimed' | 'unclaimed' {
  const envPin = process.env.INSTRUCTOR_PIN?.trim() || '';
  if (envPin.length > 0) return 'env';
  if (readStoredPinRecord()) return 'claimed';
  return 'unclaimed';
}

function issueInstructorSessionToken(uid: string, email: string): string {
  const payload = {
    uid,
    email: email.toLowerCase(),
    role: 'instructor',
    exp: Date.now() + 8 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyInstructorSessionToken(token: string): {
  uid: string;
  email: string;
  role: string;
  exp: number;
} | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      uid: string;
      email: string;
      role: string;
      exp: number;
    };
    if (!parsed.uid || !parsed.exp || parsed.exp <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function requireInstructorSession(
  req: express.Request,
  res: express.Response
): { uid: string; email: string; role: string; exp: number } | null {
  const headerToken =
    typeof req.headers['x-instructor-session'] === 'string'
      ? req.headers['x-instructor-session'].trim()
      : '';
  const bearer = extractBearerToken(req);
  const token = headerToken || bearer;
  const payload = token ? verifyInstructorSessionToken(token) : null;
  if (!payload) {
    res.status(401).json({ error: 'Sesión verificada de instructor requerida.' });
    return null;
  }
  return payload;
}

app.get('/api/auth/instructor-pin-status', (_req, res) => {
  const mode = getInstructorPinMode();
  res.json({
    configured: mode !== 'unclaimed',
    mode,
  });
});

app.post('/api/auth/setup-instructor-pin', async (req, res) => {
  const verifiedUser = await requireFirebaseUser(req, res, { requireVerifiedEmail: true });
  if (!verifiedUser || !verifiedUser.email) return;

  const mode = getInstructorPinMode();
  if (mode !== 'unclaimed') {
    res.status(409).json({
      error: 'El PIN institucional de instructor ya fue configurado previamente.',
      mode,
    });
    return;
  }

  const body = req.body as { pin?: string };
  const uid = verifiedUser.uid;
  const email = verifiedUser.email;
  const pin = typeof body.pin === 'string' ? body.pin.trim() : '';

  if (pin.length < 4 || pin.length > 24) {
    res.status(400).json({
      error: 'El PIN institucional debe tener entre 4 y 24 caracteres.',
    });
    return;
  }

  ensureDataDir();
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pin, salt, 64).toString('hex');
  const record: StoredPinRecord = {
    salt,
    hash,
    configuredByEmail: email,
    createdAt: new Date().toISOString(),
  };
  fs.writeFileSync(INSTRUCTOR_PIN_FILE, JSON.stringify(record, null, 2), 'utf-8');

  const sessionToken = issueInstructorSessionToken(uid, email);
  res.status(201).json({
    ok: true,
    mode: 'claimed',
    sessionToken,
  });
});

app.post('/api/auth/verify-instructor-pin', async (req, res) => {
  const verifiedUser = await requireFirebaseUser(req, res, { requireVerifiedEmail: true });
  if (!verifiedUser || !verifiedUser.email) return;

  const body = req.body as { pin?: string };
  const uid = verifiedUser.uid;
  const email = verifiedUser.email;
  const pin = typeof body.pin === 'string' ? body.pin.trim() : '';

  const rateKey = `instructor:${email}:${getClientIp(req)}`;
  const status = inspectBucket(rateKey, MAX_AUTH_ATTEMPTS);
  if (!status.allowed) {
    res.status(429).json({
      error: `Bloqueo temporal por demasiados intentos fallidos. Espera ${status.retryAfterSeconds} segundos.`,
      remainingAttempts: 0,
      retryAfterSeconds: status.retryAfterSeconds,
    });
    return;
  }

  const mode = getInstructorPinMode();
  if (mode === 'unclaimed') {
    res.status(409).json({
      error: 'Aún no se ha configurado el PIN institucional de instructor.',
      needsSetup: true,
    });
    return;
  }

  if (!pin) {
    res.status(400).json({ error: 'Ingresa el PIN institucional de instructor.' });
    return;
  }

  let valid = false;
  if (mode === 'env') {
    const envPin = (process.env.INSTRUCTOR_PIN || '').trim();
    const submittedDigest = crypto.createHash('sha256').update(pin).digest();
    const expectedDigest = crypto.createHash('sha256').update(envPin).digest();
    valid = crypto.timingSafeEqual(submittedDigest, expectedDigest);
  } else {
    const stored = readStoredPinRecord();
    if (stored) {
      const derived = crypto.scryptSync(pin, stored.salt, 64);
      const storedBuf = Buffer.from(stored.hash, 'hex');
      valid = derived.length === storedBuf.length && crypto.timingSafeEqual(derived, storedBuf);
    }
  }

  if (!valid) {
    const failState = recordBucketFailure(rateKey, MAX_AUTH_ATTEMPTS);
    res.status(failState.allowed ? 401 : 429).json({
      error: failState.allowed
        ? `PIN de instructor incorrecto. Te quedan ${failState.remainingAttempts} intentos.`
        : `PIN incorrecto. Acceso bloqueado durante ${failState.retryAfterSeconds} segundos.`,
      remainingAttempts: failState.remainingAttempts,
      retryAfterSeconds: failState.retryAfterSeconds,
    });
    return;
  }

  resetBucket(rateKey);
  const sessionToken = issueInstructorSessionToken(uid, email);
  res.json({
    ok: true,
    mode,
    sessionToken,
  });
});

app.post('/api/auth/verify-instructor-session', (req, res) => {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ valid: false });
    return;
  }
  const payload = verifyInstructorSessionToken(token);
  if (!payload) {
    res.status(401).json({ valid: false });
    return;
  }
  res.json({ valid: true, payload });
});

app.post('/api/auth/apprentice-attempt', async (req, res) => {
  const verifiedUser = await requireFirebaseUser(req, res);
  if (!verifiedUser) return;

  const body = req.body as {
    action?: 'check' | 'failure' | 'success';
    fichaCodigo?: string;
    documentId?: string;
  };
  const action = body.action || 'check';
  const cleanFicha = String(body.fichaCodigo || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 24);
  const cleanDoc = String(body.documentId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 30);

  if (cleanFicha.length < 3 || cleanDoc.length < 3) {
    res.status(400).json({ error: 'Ficha y documento requeridos.' });
    return;
  }

  const ip = getClientIp(req);
  const docKey = `apprentice:${cleanFicha}:${cleanDoc}:${ip}`;
  const ipKey = `apprentice-ip:${ip}`;

  if (action === 'success') {
    resetBucket(docKey);
    res.json({
      allowed: true,
      remainingAttempts: MAX_AUTH_ATTEMPTS,
      retryAfterSeconds: 0,
    });
    return;
  }

  if (action === 'failure') {
    const docFail = recordBucketFailure(docKey, MAX_AUTH_ATTEMPTS);
    const ipFail = recordBucketFailure(ipKey, MAX_IP_ATTEMPTS);
    const allowed = docFail.allowed && ipFail.allowed;
    const retryAfterSeconds = Math.max(docFail.retryAfterSeconds, ipFail.retryAfterSeconds);
    res.status(allowed ? 200 : 429).json({
      allowed,
      remainingAttempts: Math.min(docFail.remainingAttempts, ipFail.remainingAttempts),
      retryAfterSeconds,
      error: allowed
        ? undefined
        : `Demasiados intentos fallidos para esta ficha/documento. Espera ${retryAfterSeconds} segundos.`,
    });
    return;
  }

  const docCheck = inspectBucket(docKey, MAX_AUTH_ATTEMPTS);
  const ipCheck = inspectBucket(ipKey, MAX_IP_ATTEMPTS);
  const allowed = docCheck.allowed && ipCheck.allowed;
  const retryAfterSeconds = Math.max(docCheck.retryAfterSeconds, ipCheck.retryAfterSeconds);
  res.status(allowed ? 200 : 429).json({
    allowed,
    remainingAttempts: Math.min(docCheck.remainingAttempts, ipCheck.remainingAttempts),
    retryAfterSeconds,
    error: allowed
      ? undefined
      : `Demasiados intentos fallidos. Espera ${retryAfterSeconds} segundos antes de volver a intentar.`,
  });
});

app.post('/api/auth/apprentice-pin-proof', async (req, res) => {
  const verifiedUser = await requireFirebaseUser(req, res);
  if (!verifiedUser) return;

  const body = req.body as {
    fichaCodigo?: string;
    documentId?: string;
    pin?: string;
  };

  const cleanFicha = String(body.fichaCodigo || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 24);
  const cleanDoc = String(body.documentId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 30);
  const cleanPin = String(body.pin || '').trim();

  if (cleanFicha.length < 3 || cleanDoc.length < 3) {
    res.status(400).json({ error: 'Ficha y documento requeridos.' });
    return;
  }
  if (!/^\d{4}$/.test(cleanPin)) {
    res.status(400).json({ error: 'El PIN personal debe tener exactamente 4 dígitos numéricos.' });
    return;
  }

  const ip = getClientIp(req);
  const docFailKey = `apprentice:${cleanFicha}:${cleanDoc}:${ip}`;
  const ipKey = `apprentice-ip:${ip}`;
  const proofKey = `proof:${cleanFicha}:${cleanDoc}:${ip}`;
  const proofGlobalKey = `proof-global:${cleanFicha}:${cleanDoc}`;

  const checks = [
    inspectBucket(docFailKey, MAX_AUTH_ATTEMPTS),
    inspectBucket(ipKey, MAX_IP_ATTEMPTS),
    inspectBucket(proofKey, MAX_PROOF_ATTEMPTS),
    inspectBucket(proofGlobalKey, MAX_PROOF_GLOBAL_ATTEMPTS),
  ];

  const blocked = checks.find((c) => !c.allowed);
  if (blocked) {
    res.status(429).json({
      error: `Demasiados intentos de verificación para esta ficha y documento. Espera ${blocked.retryAfterSeconds} segundos.`,
      retryAfterSeconds: blocked.retryAfterSeconds,
    });
    return;
  }

  recordBucketFailure(proofKey, MAX_PROOF_ATTEMPTS);
  recordBucketFailure(proofGlobalKey, MAX_PROOF_GLOBAL_ATTEMPTS);

  const pinCheckHash = computeApprenticePinCheckHash(cleanFicha, cleanDoc, cleanPin);
  res.json({ pinCheckHash });
});

// ============================================================================
// REST API: Evaluations & Cohort Induction Analytics
// ============================================================================

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/evaluations', (req, res) => {
  const instructor = requireInstructorSession(req, res);
  if (!instructor) return;

  const ficha = typeof req.query.ficha === 'string' ? req.query.ficha.trim() : '';
  const threshold =
    typeof req.query.threshold === 'string' && req.query.threshold.trim()
      ? Number(req.query.threshold)
      : 70;
  const all = readEvaluations();
  const filtered = ficha && ficha !== 'todas' ? all.filter((r) => r.ficha === ficha) : all;
  res.json({
    records: filtered,
    analytics: computeAnalytics(filtered, threshold),
  });
});

app.post('/api/evaluations', (req, res) => {
  const instructor = requireInstructorSession(req, res);
  if (!instructor) return;

  const body = req.body as Partial<EvaluationRecord>;
  if (
    !body.apprenticeName ||
    typeof body.apprenticeName !== 'string' ||
    !body.ficha ||
    typeof body.ficha !== 'string' ||
    typeof body.score !== 'number' ||
    typeof body.totalQuestions !== 'number' ||
    body.totalQuestions <= 0 ||
    !body.axisBreakdown
  ) {
    res.status(400).json({ error: 'Datos de evaluación incompletos o inválidos.' });
    return;
  }

  const cleanAxes: Record<CompetencyAxis, AxisScore> = {
    identidad: sanitizeAxis(body.axisBreakdown.identidad),
    derechos: sanitizeAxis(body.axisBreakdown.derechos),
    deberes: sanitizeAxis(body.axisBreakdown.deberes),
    debido_proceso: sanitizeAxis(body.axisBreakdown.debido_proceso),
  };

  const record: EvaluationRecord = {
    id: `eval-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    apprenticeName: body.apprenticeName.trim().slice(0, 80),
    documentId: (body.documentId || 'Sin documento').toString().trim().slice(0, 30),
    ficha: body.ficha.trim().slice(0, 20),
    program: (body.program || 'Formación Titulada SENA').toString().trim().slice(0, 90),
    score: Math.max(0, Math.min(body.score, body.totalQuestions)),
    totalQuestions: body.totalQuestions,
    percentage: Math.round(
      (Math.max(0, Math.min(body.score, body.totalQuestions)) / body.totalQuestions) * 100
    ),
    axisBreakdown: cleanAxes,
    createdAt: new Date().toISOString(),
  };

  const all = saveEvaluation(record);
  res.status(201).json({
    record,
    analytics: computeAnalytics(all),
  });
});

app.delete('/api/evaluations/:id', (req, res) => {
  const instructor = requireInstructorSession(req, res);
  if (!instructor) return;

  const { id } = req.params;
  if (!id) {
    res.status(400).json({ error: 'ID requerido' });
    return;
  }
  const all = deleteEvaluation(id);
  res.json({
    records: all,
    analytics: computeAnalytics(all),
  });
});

function sanitizeAxis(axis?: Partial<AxisScore>): AxisScore {
  const total = typeof axis?.total === 'number' && axis.total > 0 ? axis.total : 1;
  const correct =
    typeof axis?.correct === 'number' ? Math.max(0, Math.min(axis.correct, total)) : 0;
  return {
    correct,
    total,
    percentage: Math.round((correct / total) * 100),
  };
}

// ============================================================================
// REST API: Deterministic Diagnostic Grading & PII-Free Per-Ficha Ranking
// ============================================================================

const ALLOWED_BADGE_IDS = new Set<string>(SENA_BADGES.map((b) => b.id));

function sanitizeRankingMode(raw: unknown): RankingVisibilityMode {
  if (raw === 'solo_top3' || raw === 'oculto' || raw === 'completo') return raw;
  return 'completo';
}

function sanitizeRankingEntry(raw: Partial<StoredRankingEntry>): StoredRankingEntry | null {
  const uid = String(raw.uid || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 128);
  const aliasPublico = String(raw.aliasPublico || '')
    .trim()
    .slice(0, 60);
  if (!uid || aliasPublico.length < 2) return null;
  const puntosTotales = Math.max(
    0,
    Math.min(100000, Math.round(Number(raw.puntosTotales) || 0))
  );
  const mejorRacha = Math.max(0, Math.min(100, Math.round(Number(raw.mejorRacha) || 0)));
  const insignias = Array.isArray(raw.insignias)
    ? Array.from(
        new Set(
          raw.insignias
            .map((b) => String(b))
            .filter((b) => ALLOWED_BADGE_IDS.has(b))
        )
      ).slice(0, 10)
    : [];
  return { uid, aliasPublico, puntosTotales, mejorRacha, insignias };
}

app.post('/api/evaluations/grade', async (req, res) => {
  const verifiedUser = await requireFirebaseUser(req, res);
  if (!verifiedUser) return;

  const body = req.body as {
    answers?: Record<string, unknown>;
    existingBadges?: unknown[];
  };
  if (!body.answers || typeof body.answers !== 'object') {
    res.status(400).json({ error: 'Debes enviar tus respuestas del diagnóstico.' });
    return;
  }

  const cleanAnswers: Record<string, number> = {};
  for (const q of DIAGNOSTIC_QUESTIONS) {
    const val = Number(body.answers[q.id]);
    if (!Number.isInteger(val) || val < 0 || val >= q.options.length) {
      res.status(400).json({
        error: `Respuesta inválida o faltante para la pregunta ${q.id}.`,
      });
      return;
    }
    cleanAnswers[q.id] = val;
  }

  const existingBadges = Array.isArray(body.existingBadges)
    ? body.existingBadges.map((b) => String(b)).filter((b) => ALLOWED_BADGE_IDS.has(b))
    : [];

  const graded = gradeDiagnosticAnswers(cleanAnswers, existingBadges);
  res.json(graded);
});

app.get('/api/fichas/:fichaCodigo/ranking', async (req, res) => {
  const verifiedUser = await requireFirebaseUser(req, res);
  if (!verifiedUser) return;

  const cleanFicha = String(req.params.fichaCodigo || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 24);
  if (cleanFicha.length < 3) {
    res.status(400).json({ error: 'Código de ficha inválido.' });
    return;
  }

  const requestedMode =
    typeof req.query.mode === 'string'
      ? sanitizeRankingMode(req.query.mode)
      : undefined;
  const uid =
    typeof req.query.uid === 'string'
      ? req.query.uid.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128)
      : '';
  const wantsInstructorView = req.query.instructor === 'true';
  let isInstructorView = false;
  if (wantsInstructorView) {
    const instToken =
      typeof req.headers['x-instructor-session'] === 'string'
        ? req.headers['x-instructor-session'].trim()
        : '';
    const instPayload = instToken ? verifyInstructorSessionToken(instToken) : null;
    if (!instPayload || instPayload.uid !== verifiedUser.uid) {
      res.status(403).json({ error: 'Sesión verificada de instructor requerida para esta vista.' });
      return;
    }
    isInstructorView = true;
  }

  const snapshot = getFichaRankingSnapshot(cleanFicha, requestedMode);
  const myIndex = uid ? snapshot.entries.findIndex((e) => e.uid === uid) : -1;
  const myEntry = myIndex >= 0 ? snapshot.entries[myIndex] : null;
  const myRank = myIndex >= 0 ? myIndex + 1 : null;

  let visibleEntries = snapshot.entries;
  let exposedRank: number | null = myRank;

  if (!isInstructorView) {
    if (snapshot.rankingMode === 'oculto') {
      visibleEntries = [];
      exposedRank = null;
    } else if (snapshot.rankingMode === 'solo_top3') {
      visibleEntries = snapshot.entries.slice(0, 3);
    }
  }

  res.json({
    fichaCodigo: cleanFicha,
    rankingMode: snapshot.rankingMode,
    entries: visibleEntries,
    myRank: exposedRank,
    myEntry,
    totalParticipants: snapshot.entries.length,
    updatedAt: snapshot.updatedAt,
  });
});

app.post('/api/fichas/:fichaCodigo/ranking/entry', async (req, res) => {
  const verifiedUser = await requireFirebaseUser(req, res);
  if (!verifiedUser) return;

  const cleanFicha = String(req.params.fichaCodigo || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 24);
  if (cleanFicha.length < 3) {
    res.status(400).json({ error: 'Código de ficha inválido.' });
    return;
  }
  const body = req.body as Partial<StoredRankingEntry> & { rankingMode?: unknown };
  const cleanEntry = sanitizeRankingEntry(body);
  if (!cleanEntry) {
    res.status(400).json({ error: 'Datos de participante inválidos.' });
    return;
  }
  if (cleanEntry.uid !== verifiedUser.uid) {
    const instToken =
      typeof req.headers['x-instructor-session'] === 'string'
        ? req.headers['x-instructor-session'].trim()
        : '';
    const instPayload = instToken ? verifyInstructorSessionToken(instToken) : null;
    if (!instPayload) {
      res.status(403).json({ error: 'No puedes registrar puntajes a nombre de otro usuario.' });
      return;
    }
  }
  const mode =
    body.rankingMode !== undefined ? sanitizeRankingMode(body.rankingMode) : undefined;
  const updated = upsertFichaRankingEntry(cleanFicha, cleanEntry, mode);
  res.json({ ok: true, updatedAt: updated.updatedAt });
});

app.put('/api/fichas/:fichaCodigo/ranking/sync', (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const payload = token ? verifyInstructorSessionToken(token) : null;
  if (!payload) {
    res.status(401).json({ error: 'Sesión de instructor requerida para sincronizar tablero.' });
    return;
  }

  const cleanFicha = String(req.params.fichaCodigo || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 24);
  if (cleanFicha.length < 3) {
    res.status(400).json({ error: 'Código de ficha inválido.' });
    return;
  }

  const body = req.body as {
    rankingMode?: unknown;
    entries?: Partial<StoredRankingEntry>[];
  };
  const rankingMode = sanitizeRankingMode(body.rankingMode);
  const rawList = Array.isArray(body.entries) ? body.entries : [];
  const entries = rawList
    .map((item) => sanitizeRankingEntry(item))
    .filter((item): item is StoredRankingEntry => Boolean(item));

  const updated = syncFichaRankingBoard(cleanFicha, rankingMode, entries);
  res.json(updated);
});

// ============================================================================
// WebSocket Server: Real-Time Sensibilización Rooms
// ============================================================================

const rooms = new Map<string, LiveRoomState>();

function getOrCreateRoom(roomCode: string, ficha = '2894512'): LiveRoomState {
  const normalized = roomCode.trim().toUpperCase() || 'SENA-2026';
  let room = rooms.get(normalized);
  if (!room) {
    room = {
      roomCode: normalized,
      ficha,
      instructorName: 'Instructor SENA',
      status: 'waiting',
      roundNumber: 0,
      activePrompt: null,
      participants: [],
      votes: {},
      reflections: [],
      updatedAt: new Date().toISOString(),
    };
    rooms.set(normalized, room);
  }
  return room;
}

// Pre-initialize default room so instructors can start immediately
getOrCreateRoom('SENA-2026', '2894512');

app.get('/api/rooms', (_req, res) => {
  const summary = Array.from(rooms.values()).map((room) => ({
    roomCode: room.roomCode,
    ficha: room.ficha,
    status: room.status,
    participantCount: room.participants.length,
    roundNumber: room.roundNumber,
  }));
  res.json({ rooms: summary });
});

interface ClientMeta {
  ws: WebSocket;
  roomCode: string | null;
  participantId: string | null;
}

const clientConnections = new Map<WebSocket, ClientMeta>();

function broadcastRoomState(roomCode: string): void {
  const room = rooms.get(roomCode);
  if (!room) return;
  const payload = JSON.stringify({ type: 'room:state', payload: room });
  for (const meta of clientConnections.values()) {
    if (meta.roomCode === roomCode && meta.ws.readyState === WebSocket.OPEN) {
      meta.ws.send(payload);
    }
  }
}

async function startServer(): Promise<void> {
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    clientConnections.set(ws, {
      ws,
      roomCode: null,
      participantId: null,
    });

    ws.on('message', (rawData) => {
      let msg: { type: string; payload?: Record<string, unknown> };
      try {
        msg = JSON.parse(rawData.toString());
      } catch {
        return;
      }

      const meta = clientConnections.get(ws);
      if (!meta) return;

      if (msg.type === 'room:join' && msg.payload) {
        const rawCode = String(msg.payload.roomCode || 'SENA-2026').toUpperCase().trim();
        const participantId = String(
          msg.payload.participantId || `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        );
        const name = String(msg.payload.name || 'Participante').trim().slice(0, 60);
        const role = msg.payload.role === 'instructor' ? 'instructor' : 'aprendiz';
        const ficha = String(msg.payload.ficha || '2894512').trim().slice(0, 20);

        // Leave previous room if switching
        if (meta.roomCode && meta.roomCode !== rawCode && meta.participantId) {
          const prevRoom = rooms.get(meta.roomCode);
          if (prevRoom) {
            prevRoom.participants = prevRoom.participants.filter(
              (p) => p.id !== meta.participantId
            );
            broadcastRoomState(meta.roomCode);
          }
        }

        const room = getOrCreateRoom(rawCode, ficha);
        if (role === 'instructor') {
          room.instructorName = name;
          if (ficha) room.ficha = ficha;
        }

        const existingIndex = room.participants.findIndex((p) => p.id === participantId);
        const participant: RoomParticipant = {
          id: participantId,
          name,
          role,
          ficha,
          joinedAt: new Date().toISOString(),
        };

        if (existingIndex >= 0) {
          room.participants[existingIndex] = participant;
        } else {
          room.participants.push(participant);
        }

        room.updatedAt = new Date().toISOString();
        meta.roomCode = room.roomCode;
        meta.participantId = participantId;

        broadcastRoomState(room.roomCode);
        return;
      }

      if (!meta.roomCode) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;

      if (msg.type === 'room:launch_prompt' && msg.payload) {
        const prompt = msg.payload.prompt as ActiveLivePrompt | undefined;
        if (!prompt || !prompt.title || !Array.isArray(prompt.options)) return;

        room.activePrompt = prompt;
        room.status = 'voting';
        room.roundNumber += 1;
        room.votes = {};
        room.reflections = [];
        room.updatedAt = new Date().toISOString();
        broadcastRoomState(room.roomCode);
        return;
      }

      if (msg.type === 'room:submit_response' && msg.payload && meta.participantId) {
        if (room.status !== 'voting' || !room.activePrompt) return;

        const optionIndex = Number(msg.payload.optionIndex);
        if (
          Number.isInteger(optionIndex) &&
          optionIndex >= 0 &&
          optionIndex < room.activePrompt.options.length
        ) {
          room.votes[meta.participantId] = optionIndex;
        }

        const reflectionText =
          typeof msg.payload.reflectionText === 'string'
            ? msg.payload.reflectionText.trim().slice(0, 240)
            : '';
        if (reflectionText) {
          const participant = room.participants.find((p) => p.id === meta.participantId);
          // Idempotent update per participant per round
          const existingRefIdx = room.reflections.findIndex(
            (r) => r.participantId === meta.participantId
          );
          const entry = {
            id: `ref-${room.roundNumber}-${meta.participantId}`,
            participantId: meta.participantId,
            participantName: participant?.name || 'Aprendiz',
            ficha: participant?.ficha || room.ficha,
            text: reflectionText,
            createdAt: new Date().toISOString(),
          };
          if (existingRefIdx >= 0) {
            room.reflections[existingRefIdx] = entry;
          } else {
            room.reflections.unshift(entry);
          }
        }

        room.updatedAt = new Date().toISOString();
        broadcastRoomState(room.roomCode);
        return;
      }

      if (msg.type === 'room:reveal_reflection') {
        if (!room.activePrompt) return;
        room.status = 'revealed';
        room.updatedAt = new Date().toISOString();
        broadcastRoomState(room.roomCode);
        return;
      }

      if (msg.type === 'room:reset_round') {
        room.status = 'waiting';
        room.activePrompt = null;
        room.votes = {};
        room.reflections = [];
        room.updatedAt = new Date().toISOString();
        broadcastRoomState(room.roomCode);
        return;
      }
    });

    ws.on('close', () => {
      const meta = clientConnections.get(ws);
      if (meta && meta.roomCode && meta.participantId) {
        const room = rooms.get(meta.roomCode);
        if (room) {
          // Only remove if no other open socket holds the same participantId
          const stillConnected = Array.from(clientConnections.values()).some(
            (other) =>
              other.ws !== ws &&
              other.roomCode === meta.roomCode &&
              other.participantId === meta.participantId &&
              other.ws.readyState === WebSocket.OPEN
          );
          if (!stillConnected) {
            room.participants = room.participants.filter(
              (p) => p.id !== meta.participantId
            );
            room.updatedAt = new Date().toISOString();
            broadcastRoomState(meta.roomCode);
          }
        }
      }
      clientConnections.delete(ws);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Cultura SENA server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
