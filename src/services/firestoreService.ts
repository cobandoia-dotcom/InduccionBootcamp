import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocsFromServer,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_APPROPRIATION_THRESHOLD,
  SENA_BADGES,
  type CompetencyAxis,
} from '../data/senaContent';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  extractYouTubeVideoId,
  generateSaltHex,
  hashApprenticePin,
  hashAulaAccessCode,
  isValidGoogleDriveUrl,
  isValidInstitutionalImageDataUrl,
  normalizeAulaCode,
  normalizeDocumentId,
  normalizeFichaCode,
  validateGoogleDriveResourceUrl,
} from '../lib/security';
import type {
  ApprenticeManualConfigRecord,
  ApprenticeMemberRecord,
  ApprenticeSession,
  AuthorizedInstructorRecord,
  AxisScore,
  CohortAnalytics,
  DiagnosticGradeResult,
  EvaluationRecord,
  FichaRecord,
  InstitutionalAssetRecord,
  InstitutionalSymbolId,
  RankingBoardState,
  RankingEntry,
  SenaBadgeId,
  TraceabilityEventRecord,
  TraceabilityEventType,
} from '../types/app';

const ALLOWED_BADGE_SET = new Set<string>(SENA_BADGES.map((b) => b.id));
const ALLOWED_MODULE_SET = new Set<string>(['identidad', 'reglamento', 'evaluacion', 'sala']);

export function formatPublicAlias(fullName: string): string {
  const clean = fullName.trim().replace(/\s+/g, ' ');
  if (!clean) return 'Aprendiz SENA';
  if (clean.toLowerCase().startsWith('aprendiz ficticio')) {
    return clean.slice(0, 48);
  }
  const parts = clean.split(' ');
  if (parts.length === 1) return parts[0].slice(0, 40);
  return `${parts[0]} ${parts[1][0].toUpperCase()}.`.slice(0, 48);
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'cobando.ia@gmail.com';

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function checkInstructorAuthorization(user: User): Promise<{
  authorized: boolean;
  isAdmin: boolean;
  displayName: string;
}> {
  const email = (user.email || '').trim().toLowerCase();
  if (!email || !user.emailVerified) {
    return { authorized: false, isAdmin: false, displayName: '' };
  }

  if (email === BOOTSTRAPPED_ADMIN_EMAIL) {
    return {
      authorized: true,
      isAdmin: true,
      displayName: user.displayName || 'Administrador SENA',
    };
  }

  const path = `instructores_autorizados/${email}`;
  try {
    const snap = await getDocFromServer(doc(db, 'instructores_autorizados', email));
    if (!snap.exists()) {
      return { authorized: false, isAdmin: false, displayName: '' };
    }
    const data = snap.data();
    if (data.active !== true) {
      return { authorized: false, isAdmin: false, displayName: '' };
    }
    return {
      authorized: true,
      isAdmin: false,
      displayName: String(data.displayName || user.displayName || 'Instructor SENA'),
    };
  } catch {
    // Permission denied or missing allowlist doc means user is not an authorized instructor
    return { authorized: false, isAdmin: false, displayName: '' };
  }
}

export async function listAuthorizedInstructors(): Promise<AuthorizedInstructorRecord[]> {
  const path = 'instructores_autorizados';
  try {
    const snap = await getDocsFromServer(collection(db, path));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          email: String(data.email || d.id),
          displayName: String(data.displayName || 'Instructor SENA'),
          active: Boolean(data.active),
          addedByUid: String(data.addedByUid || ''),
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      })
      .sort((a, b) => a.email.localeCompare(b.email));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAuthorizedInstructor(
  adminUser: User,
  email: string,
  displayName: string
): Promise<void> {
  const emailLower = email.trim().toLowerCase();
  const cleanName = displayName.trim().slice(0, 100);
  if (!/^[^/\s]+@[^/\s]+\.[^/\s]+$/.test(emailLower)) {
    throw new Error('Ingresa un correo electrónico válido.');
  }
  if (cleanName.length < 2) {
    throw new Error('El nombre del instructor debe tener al menos 2 caracteres.');
  }

  const path = `instructores_autorizados/${emailLower}`;
  const ref = doc(db, 'instructores_autorizados', emailLower);
  try {
    const existing = await getDocFromServer(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        email: emailLower,
        displayName: cleanName,
        active: true,
        addedByUid: adminUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: cleanName,
        active: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleAuthorizedInstructor(
  emailLower: string,
  active: boolean
): Promise<void> {
  const cleanEmail = emailLower.trim().toLowerCase();
  const path = `instructores_autorizados/${cleanEmail}`;
  try {
    await updateDoc(doc(db, 'instructores_autorizados', cleanEmail), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function ensureInstructorProfile(user: User): Promise<void> {
  const path = `instructores/${user.uid}`;
  const ref = doc(db, 'instructores', user.uid);
  try {
    const snap = await getDocFromServer(ref);
    const role =
      user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && user.emailVerified
        ? 'admin'
        : 'instructor';
    const nextDisplayName = (user.displayName || 'Instructor SENA').slice(0, 100);

    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: (user.email || 'instructor@sena.edu.co').slice(0, 160),
        displayName: nextDisplayName,
        role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data()?.displayName !== nextDisplayName) {
      await updateDoc(ref, {
        displayName: nextDisplayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function normalizeThreshold(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 70;
  return Math.max(50, Math.min(95, Math.round(num)));
}

function normalizeDateInput(val?: string): string {
  const clean = String(val || '').trim();
  if (!clean) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    throw new Error('Las fechas deben tener el formato AAAA-MM-DD.');
  }
  return clean;
}

function validateDateRange(fechaInicio: string, fechaFin: string): void {
  if (fechaInicio && fechaFin && fechaFin < fechaInicio) {
    throw new Error('La fecha de finalización no puede ser anterior a la fecha de inicio.');
  }
}

async function ensureFichaAuxiliaryDocs(
  ficha: {
    codigoFicha: string;
    nombrePrograma: string;
    centroFormacion: string;
    regional?: string;
    modalidad?: FichaRecord['modalidad'];
    jornada: FichaRecord['jornada'];
    fechaInicio?: string;
    fechaFin?: string;
    estado: 'activa' | 'cerrada';
    instructorUid: string;
    instructorName: string;
    rankingMode: 'completo' | 'solo_top3' | 'oculto';
    videoPresentacionId?: string;
    videoHimnoId?: string;
    evaluacionAbierta: boolean;
    umbralApropiacion?: number;
  },
  fallbackAulaCode: string
): Promise<string> {
  const aulaRef = doc(db, 'fichas', ficha.codigoFicha, 'credenciales', 'aula');
  const verifRef = doc(db, 'fichas', ficha.codigoFicha, 'credenciales', 'verificacion');
  const dirRef = doc(db, 'fichas_directorio', ficha.codigoFicha);

  const [aulaSnap, verifSnap, dirSnap] = await Promise.all([
    getDocFromServer(aulaRef),
    getDocFromServer(verifRef),
    getDocFromServer(dirRef),
  ]);

  const resolvedAulaCode = aulaSnap.exists()
    ? String(aulaSnap.data().aulaAccessCode || fallbackAulaCode)
    : normalizeAulaCode(fallbackAulaCode || `AULA-${ficha.codigoFicha.slice(0, 4)}`);

  const batch = writeBatch(db);
  let hasWrites = false;

  if (!aulaSnap.exists()) {
    batch.set(aulaRef, {
      codigoFicha: ficha.codigoFicha,
      instructorUid: ficha.instructorUid,
      aulaAccessCode: resolvedAulaCode,
      updatedAt: serverTimestamp(),
    });
    hasWrites = true;
  }

  if (!verifSnap.exists()) {
    const aulaHash = await hashAulaAccessCode(ficha.codigoFicha, resolvedAulaCode);
    batch.set(verifRef, {
      codigoFicha: ficha.codigoFicha,
      instructorUid: ficha.instructorUid,
      aulaAccessHash: aulaHash,
      updatedAt: serverTimestamp(),
    });
    hasWrites = true;
  }

  const nextPres = String(ficha.videoPresentacionId || '').slice(0, 20);
  const nextHimno = String(ficha.videoHimnoId || '').slice(0, 20);
  const nextModalidad: FichaRecord['modalidad'] = ficha.modalidad || 'Presencial';
  const nextRegional = String(ficha.regional || '').slice(0, 120);
  const nextInicio = String(ficha.fechaInicio || '').slice(0, 20);
  const nextFin = String(ficha.fechaFin || '').slice(0, 20);
  const nextUmbral = normalizeThreshold(ficha.umbralApropiacion);

  if (!dirSnap.exists()) {
    batch.set(dirRef, {
      codigoFicha: ficha.codigoFicha,
      nombrePrograma: ficha.nombrePrograma,
      centroFormacion: ficha.centroFormacion,
      regional: nextRegional,
      modalidad: nextModalidad,
      jornada: ficha.jornada,
      fechaInicio: nextInicio,
      fechaFin: nextFin,
      estado: ficha.estado,
      instructorUid: ficha.instructorUid,
      instructorName: ficha.instructorName,
      rankingMode: ficha.rankingMode,
      videoPresentacionId: nextPres,
      videoHimnoId: nextHimno,
      evaluacionAbierta: ficha.evaluacionAbierta,
      umbralApropiacion: nextUmbral,
      updatedAt: serverTimestamp(),
    });
    hasWrites = true;
  } else {
    const dirData = dirSnap.data();
    const needsSync =
      dirData.videoPresentacionId === undefined ||
      dirData.videoHimnoId === undefined ||
      String(dirData.videoPresentacionId || '') !== nextPres ||
      String(dirData.videoHimnoId || '') !== nextHimno ||
      String(dirData.nombrePrograma || '') !== ficha.nombrePrograma ||
      String(dirData.centroFormacion || '') !== ficha.centroFormacion ||
      String(dirData.regional || '') !== nextRegional ||
      String(dirData.modalidad || 'Presencial') !== nextModalidad ||
      String(dirData.jornada || '') !== ficha.jornada ||
      String(dirData.fechaInicio || '') !== nextInicio ||
      String(dirData.fechaFin || '') !== nextFin ||
      String(dirData.estado || '') !== ficha.estado ||
      String(dirData.rankingMode || '') !== ficha.rankingMode ||
      Boolean(dirData.evaluacionAbierta) !== Boolean(ficha.evaluacionAbierta) ||
      Number(dirData.umbralApropiacion ?? 70) !== nextUmbral;

    if (needsSync) {
      batch.update(dirRef, {
        nombrePrograma: ficha.nombrePrograma,
        centroFormacion: ficha.centroFormacion,
        regional: nextRegional,
        modalidad: nextModalidad,
        jornada: ficha.jornada,
        fechaInicio: nextInicio,
        fechaFin: nextFin,
        estado: ficha.estado,
        rankingMode: ficha.rankingMode,
        videoPresentacionId: nextPres,
        videoHimnoId: nextHimno,
        evaluacionAbierta: ficha.evaluacionAbierta,
        umbralApropiacion: nextUmbral,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }
  }

  if (hasWrites) {
    await batch.commit();
  }

  return resolvedAulaCode;
}

export async function seedDummyDataIfEmpty(
  user: User,
  forceSeedEvaluations = false
): Promise<boolean> {
  const fichasPath = 'fichas';
  try {
    const existingFichas = await getDocsFromServer(
      query(collection(db, fichasPath), where('instructorUid', '==', user.uid))
    );
    if (!existingFichas.empty && !forceSeedEvaluations) {
      return false;
    }

    const instructorName = (user.displayName || 'Instructor SENA').slice(0, 100);

    const dummyFichas: {
      codigoFicha: string;
      nombrePrograma: string;
      centroFormacion: string;
      jornada: 'Diurna' | 'Nocturna' | 'Mixta' | 'Fines de Semana';
      estado: 'activa' | 'cerrada';
      aulaAccessCode: string;
      rankingMode: 'completo' | 'solo_top3' | 'oculto';
      evaluacionAbierta: boolean;
    }[] = [
      {
        codigoFicha: '2894512',
        nombrePrograma: 'Análisis y Desarrollo de Software',
        centroFormacion: 'Centro de Servicios y Gestión Empresarial',
        jornada: 'Diurna',
        estado: 'activa',
        aulaAccessCode: 'AULA-2894',
        rankingMode: 'completo',
        evaluacionAbierta: true,
      },
      {
        codigoFicha: '2901844',
        nombrePrograma: 'Gestión Administrativa',
        centroFormacion: 'Centro de Comercio y Servicios',
        jornada: 'Nocturna',
        estado: 'activa',
        aulaAccessCode: 'AULA-2901',
        rankingMode: 'completo',
        evaluacionAbierta: true,
      },
    ];

    const existingFichaIds = new Set(existingFichas.docs.map((d) => d.id));
    const missingFichas = dummyFichas.filter((f) => !existingFichaIds.has(f.codigoFicha));

    if (missingFichas.length > 0) {
      const batchFichas = writeBatch(db);
      for (const f of missingFichas) {
        batchFichas.set(doc(db, 'fichas', f.codigoFicha), {
          codigoFicha: f.codigoFicha,
          nombrePrograma: f.nombrePrograma,
          centroFormacion: f.centroFormacion,
          jornada: f.jornada,
          estado: f.estado,
          instructorUid: user.uid,
          instructorName,
          rankingMode: f.rankingMode,
          videoPresentacionId: '',
          videoHimnoId: '',
          evaluacionAbierta: f.evaluacionAbierta,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batchFichas.commit();

      for (const f of missingFichas) {
        await ensureFichaAuxiliaryDocs(
          {
            ...f,
            instructorUid: user.uid,
            instructorName,
          },
          f.aulaAccessCode
        );
      }
    }

    const existingEvalIdsByFicha = new Map<string, Set<string>>();
    for (const fichaCode of ['2894512', '2901844']) {
      const snap = await getDocsFromServer(
        query(
          collection(db, 'fichas', fichaCode, 'evaluaciones'),
          where('instructorUid', '==', user.uid)
        )
      );
      existingEvalIdsByFicha.set(fichaCode, new Set(snap.docs.map((d) => d.id)));
    }

    const dummyEvaluations = [
      {
        id: 'eval-fict-1',
        fichaCodigo: '2894512',
        apprenticeName: 'Aprendiz Ficticio 01 (Sofía Vargas)',
        documentId: '900100101',
        program: 'Análisis y Desarrollo de Software',
        score: 9,
        totalQuestions: 10,
        percentage: 90,
        rachaMaxima: 7,
        bonoRacha: 175,
        puntosGamificados: 1125,
        insignias: ['primer_diagnostico', 'embajador_identidad', 'racha_x5', 'apropiacion_total'],
        axisBreakdown: {
          identidad: { correct: 3, total: 3, percentage: 100 },
          derechos: { correct: 2, total: 2, percentage: 100 },
          deberes: { correct: 2, total: 3, percentage: 67 },
          debido_proceso: { correct: 2, total: 2, percentage: 100 },
        },
      },
      {
        id: 'eval-fict-2',
        fichaCodigo: '2894512',
        apprenticeName: 'Aprendiz Ficticio 02 (Mateo Quiroz)',
        documentId: '900100102',
        program: 'Análisis y Desarrollo de Software',
        score: 6,
        totalQuestions: 10,
        percentage: 60,
        rachaMaxima: 3,
        bonoRacha: 75,
        puntosGamificados: 725,
        insignias: ['primer_diagnostico'],
        axisBreakdown: {
          identidad: { correct: 2, total: 3, percentage: 67 },
          derechos: { correct: 2, total: 2, percentage: 100 },
          deberes: { correct: 1, total: 3, percentage: 33 },
          debido_proceso: { correct: 1, total: 2, percentage: 50 },
        },
      },
      {
        id: 'eval-fict-3',
        fichaCodigo: '2894512',
        apprenticeName: 'Aprendiz Ficticio 03 (Daniela León)',
        documentId: '900100103',
        program: 'Análisis y Desarrollo de Software',
        score: 8,
        totalQuestions: 10,
        percentage: 80,
        rachaMaxima: 4,
        bonoRacha: 100,
        puntosGamificados: 950,
        insignias: ['primer_diagnostico', 'embajador_identidad'],
        axisBreakdown: {
          identidad: { correct: 3, total: 3, percentage: 100 },
          derechos: { correct: 2, total: 2, percentage: 100 },
          deberes: { correct: 2, total: 3, percentage: 67 },
          debido_proceso: { correct: 1, total: 2, percentage: 50 },
        },
      },
      {
        id: 'eval-fict-4',
        fichaCodigo: '2901844',
        apprenticeName: 'Aprendiz Ficticio 04 (Carlos Prado)',
        documentId: '900200101',
        program: 'Gestión Administrativa',
        score: 9,
        totalQuestions: 10,
        percentage: 90,
        rachaMaxima: 6,
        bonoRacha: 150,
        puntosGamificados: 1100,
        insignias: ['primer_diagnostico', 'embajador_identidad', 'racha_x5', 'apropiacion_total'],
        axisBreakdown: {
          identidad: { correct: 3, total: 3, percentage: 100 },
          derechos: { correct: 2, total: 2, percentage: 100 },
          deberes: { correct: 3, total: 3, percentage: 100 },
          debido_proceso: { correct: 1, total: 2, percentage: 50 },
        },
      },
    ];

    const pendingEvals = dummyEvaluations.filter(
      (ev) => !existingEvalIdsByFicha.get(ev.fichaCodigo)?.has(ev.id)
    );

    if (pendingEvals.length === 0) {
      return false;
    }

    const batchEvals = writeBatch(db);
    for (const ev of pendingEvals) {
      batchEvals.set(doc(db, 'fichas', ev.fichaCodigo, 'evaluaciones', ev.id), {
        fichaCodigo: ev.fichaCodigo,
        instructorUid: user.uid,
        apprenticeUid: user.uid,
        apprenticeName: ev.apprenticeName,
        documentId: ev.documentId,
        program: ev.program,
        score: ev.score,
        totalQuestions: ev.totalQuestions,
        percentage: ev.percentage,
        rachaMaxima: ev.rachaMaxima,
        puntosGamificados: ev.puntosGamificados,
        bonoRacha: ev.bonoRacha,
        insignias: ev.insignias,
        axisBreakdown: ev.axisBreakdown,
        createdAt: serverTimestamp(),
      });
    }

    await batchEvals.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, fichasPath);
  }
}

export async function fetchInstructorFichasAndEvaluations(
  user: User,
  fichaFilter: string
): Promise<{
  fichas: FichaRecord[];
  records: EvaluationRecord[];
  analytics: CohortAnalytics;
}> {
  try {
    const fichasSnap = await getDocsFromServer(
      query(collection(db, 'fichas'), where('instructorUid', '==', user.uid))
    );

    const fichas: FichaRecord[] = [];

    for (const d of fichasSnap.docs) {
      const data = d.data();
      const baseFicha = {
        codigoFicha: String(data.codigoFicha || d.id),
        nombrePrograma: String(data.nombrePrograma || 'Formación SENA'),
        centroFormacion: String(data.centroFormacion || 'Centro SENA'),
        regional: String(data.regional || ''),
        modalidad: (data.modalidad || 'Presencial') as FichaRecord['modalidad'],
        jornada: (data.jornada || 'Diurna') as FichaRecord['jornada'],
        fechaInicio: String(data.fechaInicio || ''),
        fechaFin: String(data.fechaFin || ''),
        estado: (data.estado || 'activa') as FichaRecord['estado'],
        instructorUid: String(data.instructorUid),
        instructorName: String(data.instructorName || 'Instructor SENA'),
        rankingMode: (data.rankingMode || 'completo') as FichaRecord['rankingMode'],
        videoPresentacionId: String(data.videoPresentacionId || ''),
        videoHimnoId: String(data.videoHimnoId || ''),
        evaluacionAbierta: Boolean(data.evaluacionAbierta ?? true),
        umbralApropiacion: normalizeThreshold(data.umbralApropiacion),
      };

      const fallbackCode = String(
        data.aulaAccessCode || `AULA-${baseFicha.codigoFicha.slice(0, 4)}`
      );
      const aulaAccessCode = await ensureFichaAuxiliaryDocs(baseFicha, fallbackCode);

      let aprendicesCount = 0;
      try {
        const appSnap = await getDocsFromServer(
          query(
            collection(db, 'fichas', baseFicha.codigoFicha, 'aprendices'),
            where('instructorUid', '==', user.uid)
          )
        );
        aprendicesCount = appSnap.size;
      } catch {
        aprendicesCount = 0;
      }

      fichas.push({
        ...baseFicha,
        aulaAccessCode,
        aprendicesCount,
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      });
    }

    fichas.sort((a, b) => a.codigoFicha.localeCompare(b.codigoFicha));

    const allRecords: EvaluationRecord[] = [];
    for (const f of fichas) {
      const evalPath = `fichas/${f.codigoFicha}/evaluaciones`;
      try {
        const evalSnap = await getDocsFromServer(
          query(
            collection(db, 'fichas', f.codigoFicha, 'evaluaciones'),
            where('instructorUid', '==', user.uid)
          )
        );
        for (const docItem of evalSnap.docs) {
          const data = docItem.data();
          allRecords.push({
            id: docItem.id,
            apprenticeName: String(data.apprenticeName || ''),
            documentId: String(data.documentId || ''),
            ficha: String(data.fichaCodigo || f.codigoFicha),
            program: String(data.program || f.nombrePrograma),
            score: Number(data.score || 0),
            totalQuestions: Number(data.totalQuestions || 10),
            percentage: Number(data.percentage || 0),
            rachaMaxima: Number(data.rachaMaxima || 0),
            puntosGamificados: Number(data.puntosGamificados || 0),
            bonoRacha: Number(data.bonoRacha || 0),
            insignias: Array.isArray(data.insignias) ? data.insignias.map(String) : [],
            axisBreakdown: data.axisBreakdown as Record<CompetencyAxis, AxisScore>,
            createdAt: timestampToIso(data.createdAt),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, evalPath);
      }
    }

    allRecords.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const filteredRecords =
      fichaFilter && fichaFilter !== 'todas'
        ? allRecords.filter((r) => r.ficha === fichaFilter)
        : allRecords;

    const fichaCodes = fichas.map((f) => f.codigoFicha).sort();
    const thresholdByFicha = Object.fromEntries(
      fichas.map((f) => [f.codigoFicha, normalizeThreshold(f.umbralApropiacion)])
    );
    const activeThresholdOrMap =
      fichaFilter && fichaFilter !== 'todas'
        ? (thresholdByFicha[fichaFilter] ?? DEFAULT_APPROPRIATION_THRESHOLD)
        : thresholdByFicha;
    const analytics = computeAnalyticsFromRecords(
      filteredRecords,
      fichaCodes,
      activeThresholdOrMap
    );

    return { fichas, records: filteredRecords, analytics };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'fichas');
  }
}

export async function createFicha(
  user: User,
  input: {
    codigoFicha: string;
    nombrePrograma: string;
    centroFormacion: string;
    regional?: string;
    modalidad?: FichaRecord['modalidad'];
    jornada: FichaRecord['jornada'];
    fechaInicio?: string;
    fechaFin?: string;
    aulaAccessCode: string;
    rankingMode: FichaRecord['rankingMode'];
    videoPresentacionUrl?: string;
    videoHimnoUrl?: string;
    evaluacionAbierta: boolean;
    umbralApropiacion?: number;
  }
): Promise<FichaRecord> {
  const cleanFicha = normalizeFichaCode(input.codigoFicha);
  const cleanProgram = input.nombrePrograma.trim().slice(0, 120);
  const cleanCentro = input.centroFormacion.trim().slice(0, 120);
  const cleanRegional = (input.regional || '').trim().slice(0, 120);
  const cleanModalidad: FichaRecord['modalidad'] = input.modalidad || 'Presencial';
  const cleanFechaInicio = normalizeDateInput(input.fechaInicio);
  const cleanFechaFin = normalizeDateInput(input.fechaFin);
  validateDateRange(cleanFechaInicio, cleanFechaFin);
  const cleanUmbral = normalizeThreshold(input.umbralApropiacion);
  const cleanAula = normalizeAulaCode(input.aulaAccessCode);
  const instructorName = (user.displayName || 'Instructor SENA').trim().slice(0, 100);
  const videoPresentacionId = extractYouTubeVideoId(input.videoPresentacionUrl || '');
  const videoHimnoId = extractYouTubeVideoId(input.videoHimnoUrl || '');

  if (cleanFicha.length < 3) {
    throw new Error('El código de ficha debe tener entre 3 y 24 caracteres alfanuméricos.');
  }
  if (cleanProgram.length < 2) {
    throw new Error('Ingresa el nombre del programa de formación.');
  }
  if (cleanCentro.length < 2) {
    throw new Error('Ingresa el nombre del centro de formación.');
  }
  if (cleanAula.length < 4) {
    throw new Error('El código de aula debe tener entre 4 y 20 caracteres.');
  }

  try {
    const dirSnap = await getDocFromServer(doc(db, 'fichas_directorio', cleanFicha));
    if (dirSnap.exists()) {
      throw new Error(`La ficha ${cleanFicha} ya se encuentra registrada.`);
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('ya se encuentra registrada')) {
      throw error;
    }
  }

  const fichaRef = doc(db, 'fichas', cleanFicha);
  try {
    await setDoc(fichaRef, {
      codigoFicha: cleanFicha,
      nombrePrograma: cleanProgram,
      centroFormacion: cleanCentro,
      regional: cleanRegional,
      modalidad: cleanModalidad,
      jornada: input.jornada,
      fechaInicio: cleanFechaInicio,
      fechaFin: cleanFechaFin,
      estado: 'activa',
      instructorUid: user.uid,
      instructorName,
      rankingMode: input.rankingMode,
      videoPresentacionId,
      videoHimnoId,
      evaluacionAbierta: input.evaluacionAbierta,
      umbralApropiacion: cleanUmbral,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await ensureFichaAuxiliaryDocs(
      {
        codigoFicha: cleanFicha,
        nombrePrograma: cleanProgram,
        centroFormacion: cleanCentro,
        regional: cleanRegional,
        modalidad: cleanModalidad,
        jornada: input.jornada,
        fechaInicio: cleanFechaInicio,
        fechaFin: cleanFechaFin,
        estado: 'activa',
        instructorUid: user.uid,
        instructorName,
        rankingMode: input.rankingMode,
        videoPresentacionId,
        videoHimnoId,
        evaluacionAbierta: input.evaluacionAbierta,
        umbralApropiacion: cleanUmbral,
      },
      cleanAula
    );

    return {
      codigoFicha: cleanFicha,
      nombrePrograma: cleanProgram,
      centroFormacion: cleanCentro,
      regional: cleanRegional,
      modalidad: cleanModalidad,
      jornada: input.jornada,
      fechaInicio: cleanFechaInicio,
      fechaFin: cleanFechaFin,
      estado: 'activa',
      instructorUid: user.uid,
      instructorName,
      aulaAccessCode: cleanAula,
      rankingMode: input.rankingMode,
      videoPresentacionId,
      videoHimnoId,
      evaluacionAbierta: input.evaluacionAbierta,
      umbralApropiacion: cleanUmbral,
      aprendicesCount: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `fichas/${cleanFicha}`);
  }
}

export async function updateFichaConfig(
  ficha: FichaRecord,
  updates: {
    estado?: 'activa' | 'cerrada';
    evaluacionAbierta?: boolean;
    rankingMode?: FichaRecord['rankingMode'];
    aulaAccessCode?: string;
    nombrePrograma?: string;
    centroFormacion?: string;
    regional?: string;
    modalidad?: FichaRecord['modalidad'];
    jornada?: FichaRecord['jornada'];
    fechaInicio?: string;
    fechaFin?: string;
    umbralApropiacion?: number;
    videoPresentacionUrl?: string;
    videoHimnoUrl?: string;
  }
): Promise<void> {
  const path = `fichas/${ficha.codigoFicha}`;
  const nextEstado = updates.estado ?? ficha.estado;
  const nextEvalOpen = updates.evaluacionAbierta ?? ficha.evaluacionAbierta;
  const nextRanking = updates.rankingMode ?? ficha.rankingMode;
  const nextProgram = (updates.nombrePrograma ?? ficha.nombrePrograma).trim().slice(0, 120);
  const nextCentro = (updates.centroFormacion ?? ficha.centroFormacion).trim().slice(0, 120);
  const nextRegional = (updates.regional ?? ficha.regional ?? '').trim().slice(0, 120);
  const nextModalidad: FichaRecord['modalidad'] =
    updates.modalidad ?? ficha.modalidad ?? 'Presencial';
  const nextJornada = updates.jornada ?? ficha.jornada;
  const nextFechaInicio = normalizeDateInput(
    updates.fechaInicio !== undefined ? updates.fechaInicio : ficha.fechaInicio
  );
  const nextFechaFin = normalizeDateInput(
    updates.fechaFin !== undefined ? updates.fechaFin : ficha.fechaFin
  );
  validateDateRange(nextFechaInicio, nextFechaFin);
  const nextUmbral = normalizeThreshold(
    updates.umbralApropiacion !== undefined
      ? updates.umbralApropiacion
      : ficha.umbralApropiacion
  );
  const nextVideoPresentacionId =
    updates.videoPresentacionUrl !== undefined
      ? extractYouTubeVideoId(updates.videoPresentacionUrl)
      : String(ficha.videoPresentacionId || '');
  const nextVideoHimnoId =
    updates.videoHimnoUrl !== undefined
      ? extractYouTubeVideoId(updates.videoHimnoUrl)
      : String(ficha.videoHimnoId || '');

  if (nextProgram.length < 2) {
    throw new Error('Ingresa el nombre del programa de formación.');
  }
  if (nextCentro.length < 2) {
    throw new Error('Ingresa el nombre del centro de formación.');
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'fichas', ficha.codigoFicha), {
      nombrePrograma: nextProgram,
      centroFormacion: nextCentro,
      regional: nextRegional,
      modalidad: nextModalidad,
      jornada: nextJornada,
      fechaInicio: nextFechaInicio,
      fechaFin: nextFechaFin,
      estado: nextEstado,
      rankingMode: nextRanking,
      videoPresentacionId: nextVideoPresentacionId,
      videoHimnoId: nextVideoHimnoId,
      evaluacionAbierta: nextEvalOpen,
      umbralApropiacion: nextUmbral,
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'fichas_directorio', ficha.codigoFicha),
      {
        codigoFicha: ficha.codigoFicha,
        nombrePrograma: nextProgram,
        centroFormacion: nextCentro,
        regional: nextRegional,
        modalidad: nextModalidad,
        jornada: nextJornada,
        fechaInicio: nextFechaInicio,
        fechaFin: nextFechaFin,
        estado: nextEstado,
        instructorUid: ficha.instructorUid,
        instructorName: ficha.instructorName,
        rankingMode: nextRanking,
        videoPresentacionId: nextVideoPresentacionId,
        videoHimnoId: nextVideoHimnoId,
        evaluacionAbierta: nextEvalOpen,
        umbralApropiacion: nextUmbral,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    if (updates.aulaAccessCode !== undefined) {
      const cleanAula = normalizeAulaCode(updates.aulaAccessCode);
      if (cleanAula.length < 4) {
        throw new Error('El código de aula debe tener entre 4 y 20 caracteres.');
      }
      const nextHash = await hashAulaAccessCode(ficha.codigoFicha, cleanAula);
      batch.set(doc(db, 'fichas', ficha.codigoFicha, 'credenciales', 'aula'), {
        codigoFicha: ficha.codigoFicha,
        instructorUid: ficha.instructorUid,
        aulaAccessCode: cleanAula,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'fichas', ficha.codigoFicha, 'credenciales', 'verificacion'), {
        codigoFicha: ficha.codigoFicha,
        instructorUid: ficha.instructorUid,
        aulaAccessHash: nextHash,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchFichaApprentices(
  user: User,
  fichaCodigo: string
): Promise<ApprenticeMemberRecord[]> {
  const path = `fichas/${fichaCodigo}/aprendices`;
  try {
    const [apprenticesSnap, docsSnap] = await Promise.all([
      getDocsFromServer(
        query(
          collection(db, 'fichas', fichaCodigo, 'aprendices'),
          where('instructorUid', '==', user.uid)
        )
      ),
      getDocsFromServer(
        query(
          collection(db, 'fichas', fichaCodigo, 'documentos'),
          where('instructorUid', '==', user.uid)
        )
      ),
    ]);

    const lockResetMap = new Map<string, boolean>();
    for (const d of docsSnap.docs) {
      lockResetMap.set(d.id, Boolean(d.data().pinResetRequired));
    }

    return apprenticesSnap.docs
      .map((d) => {
        const data = d.data();
        const docKey = String(data.docKey || `doc_${data.documentId}`);
        return {
          uid: String(data.uid || d.id),
          fichaCodigo: String(data.fichaCodigo || fichaCodigo),
          docKey,
          documentId: String(data.documentId || ''),
          nombreCompleto: String(data.nombreCompleto || ''),
          puntosTotales: Number(data.puntosTotales || 0),
          mejorRacha: Number(data.mejorRacha || 0),
          insignias: Array.isArray(data.insignias) ? data.insignias.map(String) : [],
          modulosCompletados: Array.isArray(data.modulosCompletados)
            ? data.modulosCompletados.map(String)
            : [],
          lastEvalId: typeof data.lastEvalId === 'string' ? data.lastEvalId : undefined,
          pinResetRequired: lockResetMap.get(docKey) ?? false,
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      })
      .sort((a, b) => a.nombreCompleto.localeCompare(b.nombreCompleto));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function resetApprenticePin(
  fichaCodigo: string,
  docKey: string
): Promise<void> {
  const path = `fichas/${fichaCodigo}/documentos/${docKey}`;
  try {
    await updateDoc(doc(db, 'fichas', fichaCodigo, 'documentos', docKey), {
      pinResetRequired: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function getErrorMessageLower(error: unknown): string {
  return (error instanceof Error ? error.message : String(error || '')).toLowerCase();
}

function getFirebaseErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    return String((error as { code?: unknown }).code || '').toLowerCase();
  }
  return '';
}

function isFirestorePermissionError(error: unknown): boolean {
  const code = getFirebaseErrorCode(error);
  const msg = getErrorMessageLower(error);
  return (
    code === 'permission-denied' ||
    code.endsWith('/permission-denied') ||
    msg.includes('permission-denied') ||
    msg.includes('missing or insufficient permissions') ||
    msg.includes('insufficient permissions')
  );
}

function isTransientNetworkOrUnavailableError(error: unknown): boolean {
  const code = getFirebaseErrorCode(error);
  const msg = getErrorMessageLower(error);
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('the client is offline') ||
    msg.includes('timeout') ||
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'aborted' ||
    code === 'auth/network-request-failed'
  );
}

export function translateApprenticeFacingError(
  error: unknown,
  fallbackMessage = 'No pudimos completar la verificación en este momento. Intenta nuevamente.'
): string {
  if (error instanceof Error && error.message === 'ANONYMOUS_AUTH_DISABLED') {
    return 'ANONYMOUS_AUTH_DISABLED';
  }
  const code = getFirebaseErrorCode(error);
  const msg = getErrorMessageLower(error);

  if (isTransientNetworkOrUnavailableError(error)) {
    return 'No pudimos conectarnos con el servicio de verificación en este momento. Verifica tu conexión a internet e intenta nuevamente en unos segundos.';
  }
  if (code === 'unauthenticated' || code.endsWith('/unauthenticated') || msg.includes('user-token-expired')) {
    return 'Tu sesión temporal se actualizó. Presiona nuevamente el botón para continuar.';
  }
  if (isFirestorePermissionError(error)) {
    return 'No fue posible validar los permisos de acceso en este momento. Intenta nuevamente o verifica los datos con tu instructor.';
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    // Avoid exposing raw English Firebase SDK strings or JSON blobs
    if (
      msg.startsWith('firebaseerror:') ||
      msg.includes('failed to get document') ||
      msg.includes('unexpected token')
    ) {
      return fallbackMessage;
    }
    return error.message;
  }
  return fallbackMessage;
}

class AuthServerHttpError extends Error {
  status: number;
  retryAfterSeconds?: number;
  constructor(message: string, status: number, retryAfterSeconds?: number) {
    super(message);
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

async function postAuthJsonWithRetry<T>(
  user: User,
  endpoint: string,
  payload: Record<string, unknown>
): Promise<{ status: number; ok: boolean; data: T }> {
  const maxAttempts = 2;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const idToken = await user.getIdToken(attempt > 0);
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });

      const rawText = await response.text();
      let parsed: T = {} as T;
      if (rawText) {
        try {
          parsed = JSON.parse(rawText) as T;
        } catch {
          if (response.status >= 502 && attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, 350));
            continue;
          }
          throw new AuthServerHttpError(
            'El servidor devolvió una respuesta inesperada. Intenta nuevamente en unos segundos.',
            response.status
          );
        }
      }

      if ((response.status === 401 || response.status >= 502) && attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }

      return { status: response.status, ok: response.ok, data: parsed };
    } catch (err) {
      lastError = err;
      if (err instanceof AuthServerHttpError) {
        throw err;
      }
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
    }
  }

  console.error(`[Cultura SENA] Fallo de red llamando ${endpoint}:`, lastError);
  throw new Error(
    'No pudimos comunicarnos con el servidor de verificación en este momento. Verifica tu conexión e intenta nuevamente.'
  );
}

async function callApprenticeAttemptGuard(
  user: User,
  action: 'check' | 'failure' | 'success',
  fichaCodigo: string,
  documentId: string
): Promise<{
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
  error?: string;
}> {
  try {
    const { status, data } = await postAuthJsonWithRetry<{
      allowed?: boolean;
      remainingAttempts?: number;
      retryAfterSeconds?: number;
      error?: string;
    }>(user, '/api/auth/apprentice-attempt', { action, fichaCodigo, documentId });

    if (status === 429 || data.allowed === false) {
      return {
        allowed: false,
        remainingAttempts: Number(data.remainingAttempts ?? 0),
        retryAfterSeconds: Number(data.retryAfterSeconds ?? 60),
        error:
          data.error ||
          `Demasiados intentos para esta ficha y documento. Espera ${Number(data.retryAfterSeconds ?? 60)} segundos.`,
      };
    }

    return {
      allowed: true,
      remainingAttempts: Number(data.remainingAttempts ?? 5),
      retryAfterSeconds: Number(data.retryAfterSeconds ?? 0),
      error: data.error,
    };
  } catch (err) {
    if (action === 'success' || action === 'failure') {
      console.warn(
        `[Cultura SENA] No se pudo actualizar el registro de intentos (${action}):`,
        err
      );
      return {
        allowed: true,
        remainingAttempts: action === 'success' ? 5 : 4,
        retryAfterSeconds: 0,
      };
    }
    console.error('[Cultura SENA] Error verificando guard de intentos:', err);
    throw new Error(
      translateApprenticeFacingError(
        err,
        'No pudimos validar el estado de acceso con el servidor. Intenta nuevamente en unos segundos.'
      )
    );
  }
}

async function requestPinProofFromServer(
  user: User,
  fichaCodigo: string,
  documentId: string,
  pin: string
): Promise<string> {
  const { ok, data } = await postAuthJsonWithRetry<{
    pinCheckHash?: string;
    error?: string;
  }>(user, '/api/auth/apprentice-pin-proof', { fichaCodigo, documentId, pin });

  if (!ok || !data.pinCheckHash) {
    throw new Error(
      data.error || 'No se pudo validar tu PIN personal con el servidor. Intenta nuevamente.'
    );
  }
  return data.pinCheckHash;
}

export async function logTraceabilityEvent(params: {
  uid: string;
  instructorUid: string;
  fichaCodigo: string;
  documentId: string;
  nombreAprendiz: string;
  tipoEvento: TraceabilityEventType;
  detalle: string;
}): Promise<void> {
  const eventId = `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'fichas', params.fichaCodigo, 'trazabilidad', eventId), {
      uid: params.uid,
      instructorUid: params.instructorUid,
      fichaCodigo: params.fichaCodigo,
      documentId: params.documentId.slice(0, 30),
      nombreAprendiz: params.nombreAprendiz.slice(0, 100),
      tipoEvento: params.tipoEvento,
      detalle: params.detalle.slice(0, 240),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('No se pudo registrar evento de trazabilidad:', err);
  }
}

export async function fetchFichaTraceability(
  user: User,
  fichaCodigo: string
): Promise<TraceabilityEventRecord[]> {
  const path = `fichas/${fichaCodigo}/trazabilidad`;
  try {
    const snap = await getDocsFromServer(
      query(
        collection(db, 'fichas', fichaCodigo, 'trazabilidad'),
        where('instructorUid', '==', user.uid)
      )
    );
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          uid: String(data.uid || ''),
          instructorUid: String(data.instructorUid || user.uid),
          fichaCodigo: String(data.fichaCodigo || fichaCodigo),
          documentId: String(data.documentId || ''),
          nombreAprendiz: String(data.nombreAprendiz || 'Aprendiz SENA'),
          tipoEvento: (data.tipoEvento || 'ingreso_plataforma') as TraceabilityEventType,
          detalle: String(data.detalle || ''),
          createdAt: timestampToIso(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchApprenticeOwnTraceability(
  user: User,
  fichaCodigo: string
): Promise<TraceabilityEventRecord[]> {
  const path = `fichas/${fichaCodigo}/trazabilidad`;
  try {
    const snap = await getDocsFromServer(
      query(
        collection(db, 'fichas', fichaCodigo, 'trazabilidad'),
        where('uid', '==', user.uid)
      )
    );
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          uid: String(data.uid || user.uid),
          instructorUid: String(data.instructorUid || ''),
          fichaCodigo: String(data.fichaCodigo || fichaCodigo),
          documentId: String(data.documentId || ''),
          nombreAprendiz: String(data.nombreAprendiz || 'Aprendiz SENA'),
          tipoEvento: (data.tipoEvento || 'ingreso_plataforma') as TraceabilityEventType,
          detalle: String(data.detalle || ''),
          createdAt: timestampToIso(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchFichaEvaluations(
  user: User,
  fichaCodigo: string
): Promise<EvaluationRecord[]> {
  const path = `fichas/${fichaCodigo}/evaluaciones`;
  try {
    const snap = await getDocsFromServer(
      query(
        collection(db, 'fichas', fichaCodigo, 'evaluaciones'),
        where('instructorUid', '==', user.uid)
      )
    );
    return snap.docs
      .map((docItem) => {
        const data = docItem.data();
        return {
          id: docItem.id,
          apprenticeName: String(data.apprenticeName || ''),
          documentId: String(data.documentId || ''),
          ficha: String(data.fichaCodigo || fichaCodigo),
          program: String(data.program || ''),
          score: Number(data.score || 0),
          totalQuestions: Number(data.totalQuestions || 10),
          percentage: Number(data.percentage || 0),
          rachaMaxima: Number(data.rachaMaxima || 0),
          puntosGamificados: Number(data.puntosGamificados || 0),
          bonoRacha: Number(data.bonoRacha || 0),
          insignias: Array.isArray(data.insignias) ? data.insignias.map(String) : [],
          axisBreakdown: data.axisBreakdown as Record<CompetencyAxis, AxisScore>,
          createdAt: timestampToIso(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function seedDummyTraceabilityForFicha(
  user: User,
  fichaCodigo: string
): Promise<number> {
  const cleanFicha = normalizeFichaCode(fichaCodigo);
  const path = `fichas/${cleanFicha}/trazabilidad`;
  try {
    const existingSnap = await getDocsFromServer(
      query(
        collection(db, 'fichas', cleanFicha, 'trazabilidad'),
        where('instructorUid', '==', user.uid)
      )
    );
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));

    const sampleEvents: {
      id: string;
      documentId: string;
      nombreAprendiz: string;
      tipoEvento: TraceabilityEventType;
      detalle: string;
    }[] = [
      {
        id: `evt-fict-${cleanFicha}-1`,
        documentId: '900100101',
        nombreAprendiz: 'Aprendiz Ficticio 01 (Sofía Vargas)',
        tipoEvento: 'ingreso_plataforma',
        detalle: `Registro inicial ficticio verificado en ficha ${cleanFicha}.`,
      },
      {
        id: `evt-fict-${cleanFicha}-2`,
        documentId: '900100101',
        nombreAprendiz: 'Aprendiz Ficticio 01 (Sofía Vargas)',
        tipoEvento: 'modulo_identidad',
        detalle: 'Exploró símbolo institucional: Escudo SENA · Tres sectores económicos.',
      },
      {
        id: `evt-fict-${cleanFicha}-3`,
        documentId: '900100101',
        nombreAprendiz: 'Aprendiz Ficticio 01 (Sofía Vargas)',
        tipoEvento: 'caso_reglamento',
        detalle: 'Analizó caso de Reglamento: Uso obligatorio de EPP (decisión recomendada).',
      },
      {
        id: `evt-fict-${cleanFicha}-4`,
        documentId: '900100101',
        nombreAprendiz: 'Aprendiz Ficticio 01 (Sofía Vargas)',
        tipoEvento: 'evaluacion_completada',
        detalle: 'Evaluación diagnóstica enviada: 9/10 (90%).',
      },
      {
        id: `evt-fict-${cleanFicha}-5`,
        documentId: '900100101',
        nombreAprendiz: 'Aprendiz Ficticio 01 (Sofía Vargas)',
        tipoEvento: 'participacion_sala',
        detalle: 'Envió voto y compromiso formativo en Sala de Sensibilización en Vivo.',
      },
      {
        id: `evt-fict-${cleanFicha}-6`,
        documentId: '900100102',
        nombreAprendiz: 'Aprendiz Ficticio 02 (Mateo Quiroz)',
        tipoEvento: 'ingreso_plataforma',
        detalle: `Ingreso ficticio verificado en ficha ${cleanFicha}.`,
      },
      {
        id: `evt-fict-${cleanFicha}-7`,
        documentId: '900100102',
        nombreAprendiz: 'Aprendiz Ficticio 02 (Mateo Quiroz)',
        tipoEvento: 'modulo_identidad',
        detalle: 'Leyó bloque del Himno del SENA: Coro institucional.',
      },
      {
        id: `evt-fict-${cleanFicha}-8`,
        documentId: '900100103',
        nombreAprendiz: 'Aprendiz Ficticio 03 (Daniela León)',
        tipoEvento: 'ingreso_plataforma',
        detalle: `Ingreso ficticio verificado en ficha ${cleanFicha}.`,
      },
    ];

    const pending = sampleEvents.filter((item) => !existingIds.has(item.id));
    if (pending.length === 0) {
      return 0;
    }

    const batch = writeBatch(db);
    for (const evt of pending) {
      batch.set(doc(db, 'fichas', cleanFicha, 'trazabilidad', evt.id), {
        uid: user.uid,
        instructorUid: user.uid,
        fichaCodigo: cleanFicha,
        documentId: evt.documentId,
        nombreAprendiz: evt.nombreAprendiz,
        tipoEvento: evt.tipoEvento,
        detalle: evt.detalle.slice(0, 240),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return pending.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getSessionBoundDocumentInFicha(
  user: User,
  fichaCodigo: string
): Promise<string | null> {
  const cleanFicha = normalizeFichaCode(fichaCodigo);
  if (cleanFicha.length < 3) return null;
  try {
    const snap = await getDocFromServer(doc(db, 'fichas', cleanFicha, 'aprendices', user.uid));
    if (!snap.exists()) return null;
    return String(snap.data().documentId || '') || null;
  } catch {
    return null;
  }
}

export async function isAnonymousUidReusableForApprentice(
  user: User,
  fichaCodigo: string,
  documentId: string
): Promise<boolean> {
  const cleanFicha = normalizeFichaCode(fichaCodigo);
  const cleanDoc = normalizeDocumentId(documentId);
  if (cleanFicha.length < 3 || cleanDoc.length < 3) return true;

  const boundDoc = await getSessionBoundDocumentInFicha(user, cleanFicha);
  if (!boundDoc) return true;
  if (boundDoc !== cleanDoc) return false;

  // Same doc in aprendices/{uid}, but check if another device/session now owns documentos/doc_{cleanDoc}
  try {
    await getDocFromServer(doc(db, 'fichas', cleanFicha, 'documentos', `doc_${cleanDoc}`));
    return true;
  } catch (err) {
    if (isFirestorePermissionError(err)) {
      return false;
    }
    return true;
  }
}

export type ApprenticeAccessStatus =
  | 'new_registration'
  | 'pin_login'
  | 'pin_reset'
  | 'cross_session_pin';

export async function inspectApprenticeAccessStatus(
  user: User,
  fichaCodigo: string,
  documentId: string
): Promise<{
  status: ApprenticeAccessStatus;
  fichaCodigo: string;
  documentId: string;
  nombrePrograma: string;
  centroFormacion: string;
  existingName?: string;
}> {
  const cleanFicha = normalizeFichaCode(fichaCodigo);
  const cleanDoc = normalizeDocumentId(documentId);

  if (cleanFicha.length < 3) {
    throw new Error('Ingresa un número de ficha válido (mínimo 3 caracteres).');
  }
  if (cleanDoc.length < 3) {
    throw new Error('Ingresa un documento ficticio válido (mínimo 3 caracteres).');
  }

  try {
    await user.getIdToken();
  } catch (tokenErr) {
    console.error('[Cultura SENA] No se pudo obtener token Firebase en inspección:', tokenErr);
    throw new Error(
      'No pudimos iniciar tu sesión temporal de verificación. Presiona nuevamente el botón para continuar.'
    );
  }

  const guardCheck = await callApprenticeAttemptGuard(user, 'check', cleanFicha, cleanDoc);
  if (!guardCheck.allowed) {
    throw new Error(
      guardCheck.error ||
        `Acceso bloqueado temporalmente. Espera ${guardCheck.retryAfterSeconds} segundos.`
    );
  }

  let dirSnap;
  try {
    dirSnap = await getDocFromServer(doc(db, 'fichas_directorio', cleanFicha));
  } catch (dirError) {
    console.error('[Cultura SENA] Error consultando fichas_directorio:', dirError);
    throw new Error(
      translateApprenticeFacingError(
        dirError,
        `No pudimos verificar la ficha ${cleanFicha} en el servidor. Intenta nuevamente en unos segundos.`
      )
    );
  }

  if (dirSnap.metadata?.fromCache) {
    throw new Error(
      'No pudimos confirmar en línea el estado de la ficha. Verifica tu conexión e intenta nuevamente.'
    );
  }

  if (!dirSnap.exists()) {
    throw new Error(
      `La ficha ${cleanFicha} no existe o aún no ha sido habilitada por el instructor.`
    );
  }

  const dirData = dirSnap.data();
  const estadoFicha = (dirData.estado || 'activa') as 'activa' | 'cerrada';
  if (estadoFicha !== 'activa') {
    throw new Error(
      `La ficha ${cleanFicha} se encuentra cerrada por el instructor y no admite nuevos ingresos.`
    );
  }

  const nombrePrograma = String(dirData.nombrePrograma || 'Formación SENA');
  const centroFormacion = String(dirData.centroFormacion || 'Centro SENA');
  const docKey = `doc_${cleanDoc}`;
  const docLockRef = doc(db, 'fichas', cleanFicha, 'documentos', docKey);

  try {
    const docLockSnap = await getDocFromServer(docLockRef);
    if (docLockSnap.metadata?.fromCache) {
      throw new Error(
        'No fue posible confirmar en línea si el documento ya se encuentra registrado. Intenta nuevamente.'
      );
    }

    if (!docLockSnap.exists()) {
      return {
        status: 'new_registration',
        fichaCodigo: cleanFicha,
        documentId: cleanDoc,
        nombrePrograma,
        centroFormacion,
      };
    }

    let existingName: string | undefined;
    try {
      const appSnap = await getDocFromServer(
        doc(db, 'fichas', cleanFicha, 'aprendices', user.uid)
      );
      if (appSnap.exists() && appSnap.data().documentId === cleanDoc) {
        existingName = String(appSnap.data().nombreCompleto || '');
      }
    } catch {
      existingName = undefined;
    }

    return {
      status: docLockSnap.data().pinResetRequired === true ? 'pin_reset' : 'pin_login',
      fichaCodigo: cleanFicha,
      documentId: cleanDoc,
      nombrePrograma,
      centroFormacion,
      existingName,
    };
  } catch (error) {
    if (isFirestorePermissionError(error)) {
      return {
        status: 'cross_session_pin',
        fichaCodigo: cleanFicha,
        documentId: cleanDoc,
        nombrePrograma,
        centroFormacion,
      };
    }
    console.error('[Cultura SENA] Error verificando documento en ficha:', error);
    throw new Error(
      translateApprenticeFacingError(
        error,
        'No fue posible confirmar si este documento ya está registrado en la ficha. Por favor intenta nuevamente.'
      )
    );
  }
}

export async function authenticateOrRegisterApprentice(
  user: User,
  params: {
    fichaCodigo: string;
    documentId: string;
    pin: string;
    aulaCode?: string;
    nombreCompleto?: string;
    intent: 'login' | 'register' | 'reset';
  }
): Promise<{ session: ApprenticeSession; isNewRegistration: boolean; pinResetCompleted?: boolean }> {
  const cleanFicha = normalizeFichaCode(params.fichaCodigo);
  const cleanDoc = normalizeDocumentId(params.documentId);
  const cleanPin = params.pin.trim();
  const cleanAula = normalizeAulaCode(params.aulaCode || '');
  const cleanName = (params.nombreCompleto || '').trim().slice(0, 100);

  if (cleanFicha.length < 3) {
    throw new Error('Ingresa un número de ficha válido (mínimo 3 caracteres).');
  }
  if (cleanDoc.length < 3) {
    throw new Error('Ingresa un documento ficticio válido (mínimo 3 caracteres).');
  }
  if (!/^\d{4}$/.test(cleanPin)) {
    throw new Error('Tu PIN personal debe tener exactamente 4 dígitos numéricos.');
  }

  const guardCheck = await callApprenticeAttemptGuard(user, 'check', cleanFicha, cleanDoc);
  if (!guardCheck.allowed) {
    throw new Error(
      guardCheck.error ||
        `Acceso bloqueado temporalmente. Espera ${guardCheck.retryAfterSeconds} segundos.`
    );
  }

  let dirSnap;
  try {
    dirSnap = await getDocFromServer(doc(db, 'fichas_directorio', cleanFicha));
  } catch (dirError) {
    console.error('[Cultura SENA] Error consultando ficha antes de autenticar:', dirError);
    throw new Error(
      translateApprenticeFacingError(
        dirError,
        `No pudimos verificar la ficha ${cleanFicha} en este momento. Intenta nuevamente.`
      )
    );
  }
  if (!dirSnap.exists()) {
    throw new Error(
      `La ficha ${cleanFicha} no existe o aún no ha sido habilitada por el instructor.`
    );
  }

  const dirData = dirSnap.data();
  const instructorUid = String(dirData.instructorUid);
  const estadoFicha = (dirData.estado || 'activa') as 'activa' | 'cerrada';

  if (estadoFicha !== 'activa') {
    throw new Error(
      `La ficha ${cleanFicha} se encuentra cerrada por el instructor y no admite nuevos ingresos.`
    );
  }

  const buildSession = (appData: Record<string, unknown>, fallbackName: string): ApprenticeSession => ({
    uid: user.uid,
    fichaCodigo: cleanFicha,
    nombrePrograma: String(dirData.nombrePrograma || 'Formación SENA'),
    centroFormacion: String(dirData.centroFormacion || 'Centro SENA'),
    regional: String(dirData.regional || ''),
    modalidad: (dirData.modalidad || 'Presencial') as FichaRecord['modalidad'],
    jornada: String(dirData.jornada || 'Diurna'),
    fechaInicio: String(dirData.fechaInicio || ''),
    fechaFin: String(dirData.fechaFin || ''),
    estadoFicha,
    evaluacionAbierta: Boolean(dirData.evaluacionAbierta ?? true),
    umbralApropiacion: normalizeThreshold(dirData.umbralApropiacion),
    rankingMode: (dirData.rankingMode || 'completo') as FichaRecord['rankingMode'],
    videoPresentacionId: String(dirData.videoPresentacionId || ''),
    videoHimnoId: String(dirData.videoHimnoId || ''),
    instructorUid,
    instructorName: String(dirData.instructorName || 'Instructor SENA'),
    documentId: cleanDoc,
    nombreCompleto: String(appData.nombreCompleto || fallbackName),
    puntosTotales: Number(appData.puntosTotales || 0),
    mejorRacha: Number(appData.mejorRacha || 0),
    insignias: Array.isArray(appData.insignias) ? appData.insignias.map(String) : [],
    modulosCompletados: Array.isArray(appData.modulosCompletados)
      ? appData.modulosCompletados.map(String)
      : [],
    lastEvalId: typeof appData.lastEvalId === 'string' ? appData.lastEvalId : undefined,
  });

  const docKey = `doc_${cleanDoc}`;
  const docLockRef = doc(db, 'fichas', cleanFicha, 'documentos', docKey);
  const apprenticeRef = doc(db, 'fichas', cleanFicha, 'aprendices', user.uid);

  let docLockSnap = null;
  let docOwnedByOtherSession = false;
  try {
    docLockSnap = await getDocFromServer(docLockRef);
  } catch (error) {
    if (isFirestorePermissionError(error)) {
      docOwnedByOtherSession = true;
    } else {
      console.error('[Cultura SENA] Error leyendo bloqueo de documento:', error);
      throw new Error(
        translateApprenticeFacingError(
          error,
          'No pudimos validar el registro de tu documento en este momento. Intenta nuevamente.'
        )
      );
    }
  }

  let existingApprenticeSnap = null;
  try {
    existingApprenticeSnap = await getDocFromServer(apprenticeRef);
  } catch {
    existingApprenticeSnap = null;
  }

  if (
    existingApprenticeSnap &&
    existingApprenticeSnap.exists() &&
    existingApprenticeSnap.data().documentId !== cleanDoc
  ) {
    throw new Error(
      'Esta sesión ya tiene un documento distinto registrado en la ficha. Cierra o reinicia la sesión de aprendiz antes de cambiar de documento.'
    );
  }

  // Case 1: Same UID with active lock (no reset required)
  if (docLockSnap && docLockSnap.exists() && docLockSnap.data().pinResetRequired !== true) {
    const lockData = docLockSnap.data();
    const computedPinHash = await hashApprenticePin(cleanPin, String(lockData.pinSalt || ''));

    if (computedPinHash !== String(lockData.pinHash || '')) {
      const failRes = await callApprenticeAttemptGuard(user, 'failure', cleanFicha, cleanDoc);
      throw new Error(
        failRes.error ||
          `PIN personal incorrecto. Te quedan ${failRes.remainingAttempts} intentos.`
      );
    }

    let activePinCheckHash =
      typeof lockData.pinCheckHash === 'string' ? lockData.pinCheckHash : '';
    if (!activePinCheckHash) {
      activePinCheckHash = await requestPinProofFromServer(user, cleanFicha, cleanDoc, cleanPin);
      await updateDoc(docLockRef, {
        pinCheckHash: activePinCheckHash,
        updatedAt: serverTimestamp(),
      });
    }

    // Self-heal incomplete registration where docLock existed without apprentice profile
    let appData: Record<string, unknown> =
      existingApprenticeSnap && existingApprenticeSnap.exists()
        ? existingApprenticeSnap.data()
        : {};
    if (!existingApprenticeSnap || !existingApprenticeSnap.exists()) {
      const repairedName = cleanName.length >= 2 ? cleanName : `Aprendiz ${cleanDoc}`;
      await setDoc(apprenticeRef, {
        uid: user.uid,
        instructorUid,
        fichaCodigo: cleanFicha,
        docKey,
        documentId: cleanDoc,
        nombreCompleto: repairedName,
        aulaAccessHashSubmitted: activePinCheckHash,
        puntosTotales: 0,
        mejorRacha: 0,
        insignias: [],
        modulosCompletados: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      appData = { nombreCompleto: repairedName };
    }

    await callApprenticeAttemptGuard(user, 'success', cleanFicha, cleanDoc);
    const session = buildSession(
      appData,
      cleanName.length >= 2 ? cleanName : `Aprendiz ${cleanDoc}`
    );

    await logTraceabilityEvent({
      uid: user.uid,
      instructorUid,
      fichaCodigo: cleanFicha,
      documentId: cleanDoc,
      nombreAprendiz: session.nombreCompleto,
      tipoEvento: 'ingreso_plataforma',
      detalle: 'Ingreso verificado con ficha, documento y PIN personal.',
    });

    return { session, isNewRegistration: false };
  }

  // Case 2: Cross-session login or reset (docLock owned by a different Firebase UID)
  if (docOwnedByOtherSession) {
    if (params.intent === 'reset') {
      if (cleanAula.length < 4) {
        throw new Error(
          'Ingresa el Código de Aula entregado por tu instructor para completar el restablecimiento del PIN.'
        );
      }
      const resolvedName = cleanName.length >= 2 ? cleanName : `Aprendiz ${cleanDoc}`;
      const aulaHash = await hashAulaAccessCode(cleanFicha, cleanAula);
      const pinSalt = generateSaltHex(16);
      const pinHash = await hashApprenticePin(cleanPin, pinSalt);
      const pinCheckHash = await requestPinProofFromServer(user, cleanFicha, cleanDoc, cleanPin);

      const batch = writeBatch(db);
      batch.update(docLockRef, {
        uid: user.uid,
        pinHash,
        pinSalt,
        pinCheckHash,
        pinResetRequired: false,
        updatedAt: serverTimestamp(),
      });
      batch.set(apprenticeRef, {
        uid: user.uid,
        instructorUid,
        fichaCodigo: cleanFicha,
        docKey,
        documentId: cleanDoc,
        nombreCompleto: resolvedName,
        aulaAccessHashSubmitted: aulaHash,
        puntosTotales: 0,
        mejorRacha: 0,
        insignias: [],
        modulosCompletados: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (error) {
        const failRes = await callApprenticeAttemptGuard(user, 'failure', cleanFicha, cleanDoc);
        if (isFirestorePermissionError(error)) {
          throw new Error(
            !failRes.allowed && failRes.error
              ? failRes.error
              : `No se pudo restablecer el PIN en la ficha ${cleanFicha}. Verifica el Código de Aula y confirma que el instructor habilitó «Restablecer PIN» para el documento ${cleanDoc}.`
          );
        }
        console.error('[Cultura SENA] Error en restablecimiento cross-session:', error);
        throw new Error(
          translateApprenticeFacingError(
            error,
            'No pudimos completar el restablecimiento de tu PIN. Intenta nuevamente.'
          )
        );
      }

      await callApprenticeAttemptGuard(user, 'success', cleanFicha, cleanDoc);
      const session = buildSession({ nombreCompleto: resolvedName }, resolvedName);

      await logTraceabilityEvent({
        uid: user.uid,
        instructorUid,
        fichaCodigo: cleanFicha,
        documentId: cleanDoc,
        nombreAprendiz: session.nombreCompleto,
        tipoEvento: 'ingreso_plataforma',
        detalle: 'Reingreso verificado tras restablecimiento de PIN autorizado por instructor.',
      });

      return { session, isNewRegistration: false, pinResetCompleted: true };
    }

    // Standard cross-session PIN transfer using server-peppered pinCheckHash
    const pinCheckHash = await requestPinProofFromServer(user, cleanFicha, cleanDoc, cleanPin);
    const resolvedName = cleanName.length >= 2 ? cleanName : `Aprendiz ${cleanDoc}`;

    const batch = writeBatch(db);
    batch.update(docLockRef, {
      uid: user.uid,
      updatedAt: serverTimestamp(),
    });
    batch.set(apprenticeRef, {
      uid: user.uid,
      instructorUid,
      fichaCodigo: cleanFicha,
      docKey,
      documentId: cleanDoc,
      nombreCompleto: resolvedName,
      aulaAccessHashSubmitted: pinCheckHash,
      puntosTotales: 0,
      mejorRacha: 0,
      insignias: [],
      modulosCompletados: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      const failRes = await callApprenticeAttemptGuard(user, 'failure', cleanFicha, cleanDoc);
      if (isFirestorePermissionError(error)) {
        throw new Error(
          !failRes.allowed && failRes.error
            ? failRes.error
            : `PIN personal incorrecto para el documento ${cleanDoc}, o es necesario validar el acceso desde la opción «Recuperar PIN con Código de Aula» (te quedan ${failRes.remainingAttempts} intentos).`
        );
      }
      console.error('[Cultura SENA] Error en ingreso cross-session:', error);
      throw new Error(
        translateApprenticeFacingError(
          error,
          'No pudimos completar tu ingreso desde esta sesión. Intenta nuevamente en unos segundos.'
        )
      );
    }

    await callApprenticeAttemptGuard(user, 'success', cleanFicha, cleanDoc);
    const session = buildSession({ nombreCompleto: resolvedName }, resolvedName);

    await logTraceabilityEvent({
      uid: user.uid,
      instructorUid,
      fichaCodigo: cleanFicha,
      documentId: cleanDoc,
      nombreAprendiz: session.nombreCompleto,
      tipoEvento: 'ingreso_plataforma',
      detalle: 'Reingreso verificado desde nueva sesión con ficha, documento y PIN personal.',
    });

    return { session, isNewRegistration: false };
  }

  // Case 3: Brand new registration OR same-UID PIN reset reclaim
  const isResetReclaim = Boolean(
    docLockSnap && docLockSnap.exists() && docLockSnap.data().pinResetRequired === true
  );

  if (cleanAula.length < 4) {
    throw new Error(
      isResetReclaim
        ? 'El instructor habilitó el restablecimiento de tu PIN. Ingresa el Código de Aula de la ficha para definir uno nuevo.'
        : 'Para tu primer ingreso en esta ficha debes escribir el Código de Aula entregado por el instructor.'
    );
  }

  const prevAppData =
    existingApprenticeSnap && existingApprenticeSnap.exists()
      ? existingApprenticeSnap.data()
      : {};
  const fallbackExistingName = String(prevAppData.nombreCompleto || '').trim();
  const finalName = cleanName.length >= 2 ? cleanName : fallbackExistingName;
  if (finalName.length < 2) {
    throw new Error('Ingresa tu nombre completo ficticio (mínimo 2 caracteres).');
  }

  const aulaHash = await hashAulaAccessCode(cleanFicha, cleanAula);
  const pinSalt = generateSaltHex(16);
  const pinHash = await hashApprenticePin(cleanPin, pinSalt);
  const pinCheckHash = await requestPinProofFromServer(user, cleanFicha, cleanDoc, cleanPin);

  const batch = writeBatch(db);
  if (!docLockSnap || !docLockSnap.exists()) {
    batch.set(docLockRef, {
      docKey,
      documentId: cleanDoc,
      uid: user.uid,
      fichaCodigo: cleanFicha,
      instructorUid,
      pinHash,
      pinSalt,
      pinCheckHash,
      pinResetRequired: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(docLockRef, {
      uid: user.uid,
      pinHash,
      pinSalt,
      pinCheckHash,
      pinResetRequired: false,
      updatedAt: serverTimestamp(),
    });
  }

  if (!existingApprenticeSnap || !existingApprenticeSnap.exists()) {
    batch.set(apprenticeRef, {
      uid: user.uid,
      instructorUid,
      fichaCodigo: cleanFicha,
      docKey,
      documentId: cleanDoc,
      nombreCompleto: finalName,
      aulaAccessHashSubmitted: aulaHash,
      puntosTotales: 0,
      mejorRacha: 0,
      insignias: [],
      modulosCompletados: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(apprenticeRef, {
      nombreCompleto: finalName,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    const failRes = await callApprenticeAttemptGuard(user, 'failure', cleanFicha, cleanDoc);
    if (isFirestorePermissionError(error)) {
      throw new Error(
        !failRes.allowed && failRes.error
          ? failRes.error
          : `Código de aula incorrecto para la ficha ${cleanFicha}. Verifica con tu instructor (te quedan ${failRes.remainingAttempts} intentos).`
      );
    }
    console.error('[Cultura SENA] Error guardando registro de aprendiz:', error);
    throw new Error(
      translateApprenticeFacingError(
        error,
        'No pudimos completar tu registro en la ficha en este momento. Intenta nuevamente.'
      )
    );
  }

  await callApprenticeAttemptGuard(user, 'success', cleanFicha, cleanDoc);

  const session = buildSession(prevAppData, finalName);

  await logTraceabilityEvent({
    uid: user.uid,
    instructorUid,
    fichaCodigo: cleanFicha,
    documentId: cleanDoc,
    nombreAprendiz: finalName,
    tipoEvento: 'ingreso_plataforma',
    detalle: isResetReclaim
      ? 'Reingreso verificado tras restablecimiento de PIN.'
      : 'Registro inicial verificado con Código de Aula y PIN personal.',
  });

  return {
    session,
    isNewRegistration: !isResetReclaim,
    pinResetCompleted: isResetReclaim,
  };
}

export async function fetchApprenticeOwnEvaluations(
  user: User,
  fichaCodigo: string
): Promise<EvaluationRecord[]> {
  const path = `fichas/${fichaCodigo}/evaluaciones`;
  try {
    const snap = await getDocsFromServer(
      query(
        collection(db, 'fichas', fichaCodigo, 'evaluaciones'),
        where('apprenticeUid', '==', user.uid)
      )
    );
    return snap.docs
      .map((docItem) => {
        const data = docItem.data();
        return {
          id: docItem.id,
          apprenticeName: String(data.apprenticeName || ''),
          documentId: String(data.documentId || ''),
          ficha: String(data.fichaCodigo || fichaCodigo),
          program: String(data.program || ''),
          score: Number(data.score || 0),
          totalQuestions: Number(data.totalQuestions || 10),
          percentage: Number(data.percentage || 0),
          rachaMaxima: Number(data.rachaMaxima || 0),
          puntosGamificados: Number(data.puntosGamificados || 0),
          bonoRacha: Number(data.bonoRacha || 0),
          insignias: Array.isArray(data.insignias) ? data.insignias.map(String) : [],
          axisBreakdown: data.axisBreakdown as Record<CompetencyAxis, AxisScore>,
          createdAt: timestampToIso(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchApprenticeLiveFichaConfig(fichaCodigo: string): Promise<{
  estadoFicha: 'activa' | 'cerrada';
  evaluacionAbierta: boolean;
  rankingMode: FichaRecord['rankingMode'];
  videoPresentacionId: string;
  videoHimnoId: string;
  regional: string;
  modalidad: FichaRecord['modalidad'];
  jornada: string;
  fechaInicio: string;
  fechaFin: string;
  umbralApropiacion: number;
} | null> {
  const cleanFicha = normalizeFichaCode(fichaCodigo);
  if (cleanFicha.length < 3) return null;
  try {
    const snap = await getDocFromServer(doc(db, 'fichas_directorio', cleanFicha));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      estadoFicha: (data.estado || 'activa') as 'activa' | 'cerrada',
      evaluacionAbierta: Boolean(data.evaluacionAbierta ?? true),
      rankingMode: (data.rankingMode || 'completo') as FichaRecord['rankingMode'],
      videoPresentacionId: String(data.videoPresentacionId || ''),
      videoHimnoId: String(data.videoHimnoId || ''),
      regional: String(data.regional || ''),
      modalidad: (data.modalidad || 'Presencial') as FichaRecord['modalidad'],
      jornada: String(data.jornada || 'Diurna'),
      fechaInicio: String(data.fechaInicio || ''),
      fechaFin: String(data.fechaFin || ''),
      umbralApropiacion: normalizeThreshold(data.umbralApropiacion),
    };
  } catch {
    return null;
  }
}

async function gradeAnswersAuthoritative(
  user: User,
  answers: Record<string, number>,
  existingBadges: string[]
): Promise<DiagnosticGradeResult> {
  const idToken = await user.getIdToken();
  const response = await fetch('/api/evaluations/grade', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ answers, existingBadges }),
  });
  const data = (await response.json()) as DiagnosticGradeResult & { error?: string };
  if (!response.ok) {
    throw new Error(
      data.error || 'No se pudo validar la calificación oficial en el servidor.'
    );
  }
  return data;
}

async function postRankingEntryToServer(
  user: User,
  fichaCodigo: string,
  entry: RankingEntry,
  rankingMode?: FichaRecord['rankingMode']
): Promise<void> {
  try {
    const idToken = await user.getIdToken();
    await fetch(`/api/fichas/${encodeURIComponent(fichaCodigo)}/ranking/entry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ ...entry, rankingMode }),
    });
  } catch {
    // Non-blocking sync
  }
}

export async function saveEvaluationToFirestore(
  user: User,
  payload: {
    apprenticeName: string;
    documentId: string;
    ficha: string;
    program: string;
    score: number;
    totalQuestions: number;
    axisBreakdown: Record<CompetencyAxis, AxisScore>;
    answers?: Record<string, number>;
    rachaMaxima?: number;
    insignias?: string[];
  }
): Promise<{
  record: EvaluationRecord;
  updatedProfile?: {
    puntosTotales: number;
    mejorRacha: number;
    insignias: string[];
    modulosCompletados: string[];
    lastEvalId: string;
  };
}> {
  const cleanFicha = normalizeFichaCode(payload.ficha);
  if (cleanFicha.length < 3) {
    throw new Error('El código de ficha debe tener al menos 3 caracteres alfanuméricos.');
  }

  const cleanName = payload.apprenticeName.trim().slice(0, 100);
  if (cleanName.length < 2) {
    throw new Error('El nombre ficticio debe tener al menos 2 caracteres.');
  }

  const rawDoc = normalizeDocumentId(payload.documentId);
  const cleanDoc = rawDoc.length >= 3 ? rawDoc : '900000000';
  const rawProgram = payload.program.trim().slice(0, 120);
  const cleanProgram = rawProgram.length >= 2 ? rawProgram : 'Formación Titulada SENA';

  let targetInstructorUid = user.uid;
  let rankingMode: FichaRecord['rankingMode'] = 'completo';
  try {
    const dirSnap = await getDocFromServer(doc(db, 'fichas_directorio', cleanFicha));
    if (!dirSnap.exists()) {
      throw new Error(
        `La ficha ${cleanFicha} no existe. Un instructor autorizado debe crearla primero.`
      );
    }
    const dirData = dirSnap.data();
    targetInstructorUid = String(dirData.instructorUid || user.uid);
    rankingMode = (dirData.rankingMode || 'completo') as FichaRecord['rankingMode'];
    if (targetInstructorUid !== user.uid) {
      if (dirData.estado !== 'activa') {
        throw new Error(`La ficha ${cleanFicha} está cerrada por el instructor.`);
      }
      if (dirData.evaluacionAbierta !== true) {
        throw new Error(
          `El instructor cerró temporalmente las evaluaciones en la ficha ${cleanFicha}.`
        );
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('La ficha')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, `fichas_directorio/${cleanFicha}`);
  }

  const apprenticeRef = doc(db, 'fichas', cleanFicha, 'aprendices', user.uid);
  let apprenticeSnap = null;
  try {
    apprenticeSnap = await getDocFromServer(apprenticeRef);
  } catch {
    apprenticeSnap = null;
  }

  const prevAppData = apprenticeSnap && apprenticeSnap.exists() ? apprenticeSnap.data() : null;
  const existingBadges = Array.isArray(prevAppData?.insignias)
    ? prevAppData.insignias.map(String).filter((b) => ALLOWED_BADGE_SET.has(b))
    : [];

  let cleanScore = Math.max(0, Math.min(payload.score, payload.totalQuestions));
  let cleanTotal = payload.totalQuestions;
  let percentage = Math.round((cleanScore / cleanTotal) * 100);
  let cleanBreakdown = payload.axisBreakdown;
  let rachaMaxima = Math.max(0, Math.min(cleanScore, Number(payload.rachaMaxima || 0)));
  let evalBadges = Array.isArray(payload.insignias)
    ? payload.insignias.filter((b) => ALLOWED_BADGE_SET.has(b))
    : ['primer_diagnostico'];

  if (payload.answers && Object.keys(payload.answers).length > 0) {
    const graded = await gradeAnswersAuthoritative(user, payload.answers, existingBadges);
    cleanScore = graded.score;
    cleanTotal = graded.totalQuestions;
    percentage = graded.percentage;
    cleanBreakdown = graded.axisBreakdown;
    rachaMaxima = graded.rachaMaxima;
    evalBadges = graded.insignias;
  }

  // Exact deterministic formula enforced by firestore.rules
  const bonoRacha = rachaMaxima >= 2 ? rachaMaxima * 25 : 0;
  const puntosGamificados = cleanScore * 100 + bonoRacha + 50;
  const cleanEvalBadges = Array.from(
    new Set(evalBadges.filter((b) => ALLOWED_BADGE_SET.has(b)))
  ).slice(0, 10);

  const evalId = `eval-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const evalPath = `fichas/${cleanFicha}/evaluaciones/${evalId}`;
  const evalRef = doc(db, 'fichas', cleanFicha, 'evaluaciones', evalId);

  try {
    const batch = writeBatch(db);
    batch.set(evalRef, {
      fichaCodigo: cleanFicha,
      instructorUid: targetInstructorUid,
      apprenticeUid: user.uid,
      apprenticeName: cleanName,
      documentId: cleanDoc,
      program: cleanProgram,
      score: cleanScore,
      totalQuestions: cleanTotal,
      percentage,
      rachaMaxima,
      puntosGamificados,
      bonoRacha,
      insignias: cleanEvalBadges,
      axisBreakdown: cleanBreakdown,
      createdAt: serverTimestamp(),
    });

    let updatedProfile:
      | {
          puntosTotales: number;
          mejorRacha: number;
          insignias: string[];
          modulosCompletados: string[];
          lastEvalId: string;
        }
      | undefined;

    if (prevAppData) {
      const existingPuntos = Number(prevAppData.puntosTotales || 0);
      const existingRacha = Number(prevAppData.mejorRacha || 0);
      const existingModules = Array.isArray(prevAppData.modulosCompletados)
        ? prevAppData.modulosCompletados.map(String).filter((m) => ALLOWED_MODULE_SET.has(m))
        : [];
      const mergedBadges = Array.from(new Set([...existingBadges, ...cleanEvalBadges])).slice(
        0,
        10
      );
      const mergedModules = Array.from(new Set([...existingModules, 'evaluacion'])).slice(0, 4);
      const nextPuntos = existingPuntos + puntosGamificados;
      const nextRacha = Math.max(existingRacha, rachaMaxima);

      batch.update(apprenticeRef, {
        puntosTotales: nextPuntos,
        mejorRacha: nextRacha,
        insignias: mergedBadges,
        modulosCompletados: mergedModules,
        lastEvalId: evalId,
        updatedAt: serverTimestamp(),
      });

      updatedProfile = {
        puntosTotales: nextPuntos,
        mejorRacha: nextRacha,
        insignias: mergedBadges,
        modulosCompletados: mergedModules,
        lastEvalId: evalId,
      };
    }

    await batch.commit();

    if (updatedProfile) {
      await postRankingEntryToServer(
        user,
        cleanFicha,
        {
          uid: user.uid,
          aliasPublico: formatPublicAlias(cleanName),
          puntosTotales: updatedProfile.puntosTotales,
          mejorRacha: updatedProfile.mejorRacha,
          insignias: updatedProfile.insignias,
        },
        rankingMode
      );
    }

    await logTraceabilityEvent({
      uid: user.uid,
      instructorUid: targetInstructorUid,
      fichaCodigo: cleanFicha,
      documentId: cleanDoc,
      nombreAprendiz: cleanName,
      tipoEvento: 'evaluacion_completada',
      detalle: `Evaluación diagnóstica enviada: ${cleanScore}/${cleanTotal} (${percentage}%) · +${puntosGamificados} pts (racha x${rachaMaxima}).`,
    });

    return {
      record: {
        id: evalId,
        apprenticeName: cleanName,
        documentId: cleanDoc,
        ficha: cleanFicha,
        program: cleanProgram,
        score: cleanScore,
        totalQuestions: cleanTotal,
        percentage,
        rachaMaxima,
        puntosGamificados,
        bonoRacha,
        insignias: cleanEvalBadges,
        axisBreakdown: cleanBreakdown,
        createdAt: new Date().toISOString(),
      },
      updatedProfile,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, evalPath);
  }
}

export async function unlockApprenticeModuleMilestone(
  user: User,
  session: ApprenticeSession,
  moduleId: 'identidad' | 'reglamento' | 'sala',
  extraBadge?: SenaBadgeId
): Promise<ApprenticeSession> {
  if (session.modulosCompletados?.includes(moduleId)) {
    return session;
  }

  const apprenticeRef = doc(db, 'fichas', session.fichaCodigo, 'aprendices', user.uid);
  try {
    const snap = await getDocFromServer(apprenticeRef);
    if (!snap.exists()) return session;
    const data = snap.data();

    const existingModules = Array.isArray(data.modulosCompletados)
      ? data.modulosCompletados.map(String).filter((m) => ALLOWED_MODULE_SET.has(m))
      : [];
    if (existingModules.includes(moduleId)) {
      return {
        ...session,
        puntosTotales: Number(data.puntosTotales || session.puntosTotales),
        mejorRacha: Number(data.mejorRacha || session.mejorRacha),
        insignias: Array.isArray(data.insignias) ? data.insignias.map(String) : session.insignias,
        modulosCompletados: existingModules,
      };
    }

    const existingBadges = Array.isArray(data.insignias)
      ? data.insignias.map(String).filter((b) => ALLOWED_BADGE_SET.has(b))
      : [];
    const nextModules = [...existingModules, moduleId].slice(0, 4);
    const nextBadges =
      extraBadge && ALLOWED_BADGE_SET.has(extraBadge)
        ? Array.from(new Set([...existingBadges, extraBadge])).slice(0, 10)
        : existingBadges;
    const nextPuntos = Number(data.puntosTotales || 0) + 50;
    const currentRacha = Number(data.mejorRacha || 0);

    await updateDoc(apprenticeRef, {
      puntosTotales: nextPuntos,
      modulosCompletados: nextModules,
      insignias: nextBadges,
      updatedAt: serverTimestamp(),
    });

    await postRankingEntryToServer(
      user,
      session.fichaCodigo,
      {
        uid: user.uid,
        aliasPublico: formatPublicAlias(session.nombreCompleto),
        puntosTotales: nextPuntos,
        mejorRacha: currentRacha,
        insignias: nextBadges,
      },
      session.rankingMode
    );

    return {
      ...session,
      puntosTotales: nextPuntos,
      mejorRacha: currentRacha,
      insignias: nextBadges,
      modulosCompletados: nextModules,
    };
  } catch (err) {
    console.warn('No se pudo registrar hito de gamificación de módulo:', err);
    return session;
  }
}

export async function syncFichaRankingBoardSnapshot(
  ficha: FichaRecord,
  apprentices: ApprenticeMemberRecord[],
  instructorSessionToken?: string | null
): Promise<RankingEntry[]> {
  const realEntries: RankingEntry[] = apprentices.map((m) => ({
    uid: m.uid,
    aliasPublico: formatPublicAlias(m.nombreCompleto),
    puntosTotales: Number(m.puntosTotales || 0),
    mejorRacha: Number(m.mejorRacha || 0),
    insignias: Array.isArray(m.insignias)
      ? m.insignias.filter((b) => ALLOWED_BADGE_SET.has(b)).slice(0, 10)
      : [],
  }));

  let mergedEntries = realEntries;
  if (instructorSessionToken) {
    try {
      const resp = await fetch(
        `/api/fichas/${encodeURIComponent(ficha.codigoFicha)}/ranking/sync`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${instructorSessionToken}`,
          },
          body: JSON.stringify({
            rankingMode: ficha.rankingMode,
            entries: realEntries,
          }),
        }
      );
      if (resp.ok) {
        const data = (await resp.json()) as { entries?: RankingEntry[] };
        if (Array.isArray(data.entries)) {
          mergedEntries = data.entries;
        }
      }
    } catch {
      // Non-blocking fallback
    }
  }

  try {
    await setDoc(doc(db, 'fichas', ficha.codigoFicha, 'ranking_tablero', 'general'), {
      fichaCodigo: ficha.codigoFicha,
      instructorUid: ficha.instructorUid,
      rankingMode: ficha.rankingMode,
      entries: mergedEntries.slice(0, 60),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('No se pudo actualizar ranking_tablero/general en Firestore:', err);
  }

  return mergedEntries;
}

export async function fetchFichaRankingBoard(params: {
  fichaCodigo: string;
  rankingMode: FichaRecord['rankingMode'];
  uid?: string;
  isInstructorView: boolean;
  user?: User | null;
  instructorSessionToken?: string | null;
}): Promise<RankingBoardState> {
  const cleanFicha = normalizeFichaCode(params.fichaCodigo);
  const fallback: RankingBoardState = {
    fichaCodigo: cleanFicha,
    rankingMode: params.rankingMode,
    entries: [],
    myRank: null,
    myEntry: null,
    totalParticipants: 0,
    updatedAt: new Date().toISOString(),
  };

  let firestoreEntries: RankingEntry[] = [];
  if (params.isInstructorView || params.rankingMode !== 'oculto') {
    try {
      const boardSnap = await getDocFromServer(
        doc(db, 'fichas', cleanFicha, 'ranking_tablero', 'general')
      );
      if (boardSnap.exists()) {
        const raw = boardSnap.data().entries;
        if (Array.isArray(raw)) {
          firestoreEntries = raw.map((item) => ({
            uid: String(item.uid || ''),
            aliasPublico: String(item.aliasPublico || 'Aprendiz SENA'),
            puntosTotales: Number(item.puntosTotales || 0),
            mejorRacha: Number(item.mejorRacha || 0),
            insignias: Array.isArray(item.insignias) ? item.insignias.map(String) : [],
          }));
        }
      }
    } catch {
      // May be restricted when oculto or not seeded yet
    }
  }

  let serverBoard: RankingBoardState = fallback;
  if (params.user) {
    try {
      const idToken = await params.user.getIdToken();
      const headers: Record<string, string> = {
        Authorization: `Bearer ${idToken}`,
      };
      if (params.isInstructorView && params.instructorSessionToken) {
        headers['X-Instructor-Session'] = params.instructorSessionToken;
      }
      const resp = await fetch(
        `/api/fichas/${encodeURIComponent(cleanFicha)}/ranking?mode=${encodeURIComponent(
          params.rankingMode
        )}&uid=${encodeURIComponent(params.uid || '')}&instructor=${
          params.isInstructorView ? 'true' : 'false'
        }`,
        { headers }
      );
      if (resp.ok) {
        serverBoard = (await resp.json()) as RankingBoardState;
      }
    } catch {
      // Use Firestore fallback below
    }
  }

  if (firestoreEntries.length === 0) {
    return serverBoard;
  }

  const mergedMap = new Map<string, RankingEntry>();
  for (const e of firestoreEntries) {
    if (e.uid) mergedMap.set(e.uid, e);
  }
  for (const e of serverBoard.entries) {
    if (e.uid) mergedMap.set(e.uid, e);
  }
  if (serverBoard.myEntry?.uid) {
    mergedMap.set(serverBoard.myEntry.uid, serverBoard.myEntry);
  }

  const sorted = Array.from(mergedMap.values()).sort((a, b) => {
    if (b.puntosTotales !== a.puntosTotales) return b.puntosTotales - a.puntosTotales;
    if (b.mejorRacha !== a.mejorRacha) return b.mejorRacha - a.mejorRacha;
    return a.aliasPublico.localeCompare(b.aliasPublico);
  });

  const myIdx = params.uid ? sorted.findIndex((e) => e.uid === params.uid) : -1;
  const myEntry = myIdx >= 0 ? sorted[myIdx] : serverBoard.myEntry;
  const myRank = myIdx >= 0 ? myIdx + 1 : serverBoard.myRank;

  if (!params.isInstructorView && params.rankingMode === 'oculto') {
    return {
      fichaCodigo: cleanFicha,
      rankingMode: 'oculto',
      entries: [],
      myRank: null,
      myEntry,
      totalParticipants: sorted.length,
      updatedAt: serverBoard.updatedAt,
    };
  }

  if (!params.isInstructorView && params.rankingMode === 'solo_top3') {
    return {
      fichaCodigo: cleanFicha,
      rankingMode: 'solo_top3',
      entries: sorted.slice(0, 3),
      myRank,
      myEntry,
      totalParticipants: sorted.length,
      updatedAt: serverBoard.updatedAt,
    };
  }

  return {
    fichaCodigo: cleanFicha,
    rankingMode: params.rankingMode,
    entries: sorted,
    myRank,
    myEntry,
    totalParticipants: sorted.length,
    updatedAt: serverBoard.updatedAt,
  };
}

export async function deleteEvaluationFromFirestore(
  fichaCodigo: string,
  evalId: string
): Promise<void> {
  const path = `fichas/${fichaCodigo}/evaluaciones/${evalId}`;
  try {
    await deleteDoc(doc(db, 'fichas', fichaCodigo, 'evaluaciones', evalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function computeAnalyticsFromRecords(
  records: EvaluationRecord[],
  allFichaCodes: string[],
  thresholdOrMap: number | Record<string, number> = DEFAULT_APPROPRIATION_THRESHOLD
): CohortAnalytics {
  const axes: CompetencyAxis[] = ['identidad', 'derechos', 'deberes', 'debido_proceso'];
  const axisAverages: Record<CompetencyAxis, number> = {
    identidad: 0,
    derechos: 0,
    deberes: 0,
    debido_proceso: 0,
  };

  const resolveThreshold = (fichaCode: string): number => {
    if (typeof thresholdOrMap === 'number') {
      return normalizeThreshold(thresholdOrMap);
    }
    return normalizeThreshold(thresholdOrMap[fichaCode] ?? DEFAULT_APPROPRIATION_THRESHOLD);
  };

  const representativeThreshold = (() => {
    if (typeof thresholdOrMap === 'number') {
      return normalizeThreshold(thresholdOrMap);
    }
    const keys =
      records.length > 0
        ? Array.from(new Set(records.map((r) => r.ficha)))
        : allFichaCodes;
    if (keys.length === 0) return DEFAULT_APPROPRIATION_THRESHOLD;
    const sum = keys.reduce((acc, code) => acc + resolveThreshold(code), 0);
    return normalizeThreshold(sum / keys.length);
  })();

  if (records.length === 0) {
    return {
      totalApprentices: 0,
      averagePercentage: 0,
      passRatePercentage: 0,
      appropriationThreshold: representativeThreshold,
      fichas: allFichaCodes,
      axisAverages,
      weakestAxis: 'debido_proceso',
      pedagogicalRecommendations: [],
    };
  }

  const averagePercentage = Math.round(
    records.reduce((acc, r) => acc + r.percentage, 0) / records.length
  );
  const passingCount = records.filter(
    (r) => r.percentage >= resolveThreshold(r.ficha)
  ).length;
  const passRatePercentage = Math.round((passingCount / records.length) * 100);

  for (const axis of axes) {
    const sum = records.reduce((acc, r) => {
      const item = r.axisBreakdown?.[axis];
      return acc + (item ? item.percentage : 0);
    }, 0);
    axisAverages[axis] = Math.round(sum / records.length);
  }

  let weakestAxis: CompetencyAxis = axes[0];
  for (const axis of axes) {
    if (axisAverages[axis] < axisAverages[weakestAxis]) {
      weakestAxis = axis;
    }
  }

  const actionByAxis: Record<CompetencyAxis, { title: string; action: string }> = {
    identidad: {
      title: 'Reforzar historia, símbolos e himno SENA',
      action:
        'Dedicar 15 minutos de la próxima sesión al explorador de símbolos e himno, conectando los 3 sectores del escudo con el programa de formación.',
    },
    derechos: {
      title: 'Socializar ruta de Bienestar al Aprendiz y apoyos',
      action:
        'Invitar a un enlace de Bienestar o realizar cápsula en vivo sobre apoyos de sostenimiento, monitorías y canales de acompañamiento.',
    },
    deberes: {
      title: 'Sensibilizar sobre EPP, carné e integridad académica',
      action:
        'Lanzar en Sala en Vivo los casos de autocuidado en taller y ética digital para generar compromisos explícitos de la ficha.',
    },
    debido_proceso: {
      title: 'Clarificar faltas, deserción y Comité de Seguimiento',
      action:
        'Trabajar el Simulador de Casos (inasistencia de 3 días y plagio) explicando las etapas de requerimiento, descargos y medidas formativas.',
    },
  };

  const pedagogicalRecommendations = axes
    .slice()
    .sort((a, b) => axisAverages[a] - axisAverages[b])
    .map((axis) => {
      const avg = axisAverages[axis];
      const priority: 'Alta' | 'Media' | 'Consolidado' =
        avg < 65 ? 'Alta' : avg < 80 ? 'Media' : 'Consolidado';
      return {
        axis,
        priority,
        title: actionByAxis[axis].title,
        action: actionByAxis[axis].action,
      };
    });

  return {
    totalApprentices: records.length,
    averagePercentage,
    passRatePercentage,
    appropriationThreshold: representativeThreshold,
    fichas: allFichaCodes,
    axisAverages,
    weakestAxis,
    pedagogicalRecommendations,
  };
}

export const INSTITUTIONAL_SYMBOL_META: Record<
  InstitutionalSymbolId,
  { title: string; subtitle: string; officialHint: string }
> = {
  escudo: {
    title: 'Escudo Oficial del SENA',
    subtitle: 'Tres sectores económicos: industria, comercio/servicios y sector primario',
    officialHint: 'Carga la imagen oficial del Escudo SENA (PNG, WebP o JPG).',
  },
  bandera: {
    title: 'Bandera Oficial del SENA',
    subtitle: 'Fondo blanco con el escudo institucional en el centro',
    officialHint: 'Carga la imagen oficial de la Bandera del SENA (PNG, WebP o JPG).',
  },
  logosimbolo: {
    title: 'Logosímbolo Oficial del SENA',
    subtitle: 'Figura del aprendiz y tres caminos hacia el desarrollo integral',
    officialHint: 'Carga la imagen oficial del Logosímbolo SENA (PNG, WebP o JPG).',
  },
};

const INSTITUTIONAL_SYMBOL_IDS: InstitutionalSymbolId[] = [
  'escudo',
  'bandera',
  'logosimbolo',
];

export async function fetchInstitutionalAssets(): Promise<
  Partial<Record<InstitutionalSymbolId, InstitutionalAssetRecord>>
> {
  const result: Partial<Record<InstitutionalSymbolId, InstitutionalAssetRecord>> = {};
  const entries = await Promise.all(
    INSTITUTIONAL_SYMBOL_IDS.map(async (symbolId) => {
      try {
        const snap = await getDocFromServer(
          doc(db, 'configuracion_institucional', symbolId)
        );
        if (!snap.exists()) return null;
        const data = snap.data();
        if (!isValidInstitutionalImageDataUrl(data.imageDataUrl)) return null;
        const record: InstitutionalAssetRecord = {
          symbolId,
          title: String(data.title || INSTITUTIONAL_SYMBOL_META[symbolId].title),
          imageDataUrl: data.imageDataUrl,
          sourceNote: String(data.sourceNote || ''),
          updatedByUid: String(data.updatedByUid || ''),
          updatedAt: timestampToIso(data.updatedAt),
        };
        return [symbolId, record] as const;
      } catch {
        return null;
      }
    })
  );

  for (const item of entries) {
    if (item) {
      result[item[0]] = item[1];
    }
  }
  return result;
}

export async function saveInstitutionalAsset(
  user: User,
  params: {
    symbolId: InstitutionalSymbolId;
    imageDataUrl: string;
    sourceNote?: string;
  }
): Promise<InstitutionalAssetRecord> {
  const meta = INSTITUTIONAL_SYMBOL_META[params.symbolId];
  if (!meta) {
    throw new Error('Identificador de símbolo institucional no reconocido.');
  }
  if (!isValidInstitutionalImageDataUrl(params.imageDataUrl)) {
    throw new Error(
      'La imagen debe estar en formato PNG, JPEG o WebP y no superar el tamaño permitido (máx. ~500 KB).'
    );
  }
  const cleanSourceNote = (params.sourceNote || '').trim().slice(0, 200);
  const path = `configuracion_institucional/${params.symbolId}`;

  try {
    await setDoc(doc(db, 'configuracion_institucional', params.symbolId), {
      symbolId: params.symbolId,
      title: meta.title,
      imageDataUrl: params.imageDataUrl,
      sourceNote: cleanSourceNote,
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
    return {
      symbolId: params.symbolId,
      title: meta.title,
      imageDataUrl: params.imageDataUrl,
      sourceNote: cleanSourceNote,
      updatedByUid: user.uid,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteInstitutionalAsset(
  symbolId: InstitutionalSymbolId
): Promise<void> {
  const path = `configuracion_institucional/${symbolId}`;
  try {
    await deleteDoc(doc(db, 'configuracion_institucional', symbolId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export const APPRENTICE_MANUAL_CONFIG_ID = 'manual_audiovisual_aprendiz' as const;

export async function fetchApprenticeManualConfig(): Promise<ApprenticeManualConfigRecord | null> {
  try {
    const snap = await getDocFromServer(
      doc(db, 'configuracion_plataforma', APPRENTICE_MANUAL_CONFIG_ID)
    );
    if (!snap.exists()) return null;
    const data = snap.data();
    if (!isValidGoogleDriveUrl(data.driveUrl)) return null;
    return {
      configId: APPRENTICE_MANUAL_CONFIG_ID,
      driveUrl: data.driveUrl.trim(),
      updatedByUid: String(data.updatedByUid || ''),
      updatedAt: timestampToIso(data.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function saveApprenticeManualConfig(
  user: User,
  rawDriveUrl: string
): Promise<ApprenticeManualConfigRecord> {
  const cleanDriveUrl = validateGoogleDriveResourceUrl(rawDriveUrl);
  const path = `configuracion_plataforma/${APPRENTICE_MANUAL_CONFIG_ID}`;
  try {
    await setDoc(doc(db, 'configuracion_plataforma', APPRENTICE_MANUAL_CONFIG_ID), {
      configId: APPRENTICE_MANUAL_CONFIG_ID,
      driveUrl: cleanDriveUrl,
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
    return {
      configId: APPRENTICE_MANUAL_CONFIG_ID,
      driveUrl: cleanDriveUrl,
      updatedByUid: user.uid,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteApprenticeManualConfig(): Promise<void> {
  const path = `configuracion_plataforma/${APPRENTICE_MANUAL_CONFIG_ID}`;
  try {
    await deleteDoc(doc(db, 'configuracion_plataforma', APPRENTICE_MANUAL_CONFIG_ID));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

