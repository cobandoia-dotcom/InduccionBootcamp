import { onAuthStateChanged, type User } from 'firebase/auth';
import { Cloud, LogIn, LogOut, Moon, Sun } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessPortal } from './components/AccessPortal';
import { EvaluationCenter } from './components/EvaluationCenter';
import { FichaManager } from './components/FichaManager';
import { HomeView } from './components/HomeView';
import { IdentityExplorer } from './components/IdentityExplorer';
import { LiveSensibilizacion } from './components/LiveSensibilizacion';
import { Navbar } from './components/Navbar';
import { RegulationSimulator } from './components/RegulationSimulator';
import { TraceabilityCenter } from './components/TraceabilityCenter';
import type { CompetencyAxis } from './data/senaContent';
import {
  auth,
  signInAnonymouslyForApprentice,
  signInWithGoogle,
  signOutFirebase,
  testFirestoreConnection,
} from './lib/firebase';
import { normalizeDocumentId, normalizeFichaCode } from './lib/security';
import {
  authenticateOrRegisterApprentice,
  checkInstructorAuthorization,
  deleteEvaluationFromFirestore,
  ensureInstructorProfile,
  fetchApprenticeLiveFichaConfig,
  fetchApprenticeManualConfig,
  fetchApprenticeOwnEvaluations,
  fetchApprenticeOwnTraceability,
  fetchInstitutionalAssets,
  fetchInstructorFichasAndEvaluations,
  inspectApprenticeAccessStatus,
  isAnonymousUidReusableForApprentice,
  logTraceabilityEvent,
  saveEvaluationToFirestore,
  seedDummyDataIfEmpty,
  translateApprenticeFacingError,
  unlockApprenticeModuleMilestone,
  type ApprenticeAccessStatus,
} from './services/firestoreService';
import type {
  ApprenticeManualConfigRecord,
  ApprenticeSession,
  AppSection,
  AxisScore,
  CohortAnalytics,
  EvaluationRecord,
  FichaRecord,
  InstitutionalAssetRecord,
  InstitutionalSymbolId,
  InstructorSessionState,
  SenaPalette,
  ThemeMode,
  TraceabilityEventRecord,
  TraceabilityEventType,
} from './types/app';

const PALETTE_ORDER: SenaPalette[] = ['verde', 'azul', 'naranja'];

const PALETTE_META: Record<
  SenaPalette,
  { label: string; swatchClass: string }
> = {
  verde: { label: 'Verde SENA', swatchClass: 'bg-[#39A900]' },
  azul: { label: 'Azul SENA', swatchClass: 'bg-[#00324D] dark:bg-[#38BDF8]' },
  naranja: { label: 'Naranja SENA', swatchClass: 'bg-[#FC7323]' },
};

function getInitialLiveParams(): {
  section: AppSection;
  roomCode: string;
  role: 'instructor' | 'aprendiz';
} {
  const params = new URLSearchParams(window.location.search);
  const sala = params.get('sala');
  const rol = params.get('rol');
  if (sala) {
    return {
      section: 'sala',
      roomCode: sala.toUpperCase(),
      role: rol === 'aprendiz' ? 'aprendiz' : 'instructor',
    };
  }
  return {
    section: 'inicio',
    roomCode: 'SENA-2026',
    role: 'aprendiz',
  };
}

export default function App() {
  const initialLive = getInitialLiveParams();
  const [activeSection, setActiveSection] = useState<AppSection>(initialLive.section);
  const [selectedFicha, setSelectedFicha] = useState<string>('todas');
  const [fichas, setFichas] = useState<FichaRecord[]>([]);
  const [records, setRecords] = useState<EvaluationRecord[]>([]);
  const [analytics, setAnalytics] = useState<CohortAnalytics | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState<boolean>(false);
  const [suggestedAxis, setSuggestedAxis] = useState<CompetencyAxis | null>(null);
  const [preferredAccessRole, setPreferredAccessRole] = useState<
    'aprendiz' | 'instructor' | null
  >(null);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [cloudOnline, setCloudOnline] = useState<boolean>(true);
  const initializedUidRef = useRef<string | null>(null);
  const isRotatingApprenticeAuthRef = useRef<boolean>(false);

  const [instructorSession, setInstructorSession] =
    useState<InstructorSessionState | null>(null);
  const [instructorAuthLoading, setInstructorAuthLoading] = useState<boolean>(false);
  const [apprenticeSession, setApprenticeSession] =
    useState<ApprenticeSession | null>(null);
  const [apprenticeTraceability, setApprenticeTraceability] = useState<
    TraceabilityEventRecord[]
  >([]);
  const [institutionalAssets, setInstitutionalAssets] = useState<
    Partial<Record<InstitutionalSymbolId, InstitutionalAssetRecord>>
  >({});
  const [apprenticeManualConfig, setApprenticeManualConfig] =
    useState<ApprenticeManualConfigRecord | null>(null);
  const trackedActivitiesRef = useRef<Set<string>>(new Set());

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('cultura_sena_theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  const [palette, setPalette] = useState<SenaPalette>(() => {
    const saved = localStorage.getItem('cultura_sena_palette');
    return saved === 'verde' || saved === 'azul' || saved === 'naranja'
      ? saved
      : 'verde';
  });

  const [autoAlternatePalette, setAutoAlternatePalette] = useState<boolean>(true);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-sena-palette', palette);
    localStorage.setItem('cultura_sena_theme', theme);
    localStorage.setItem('cultura_sena_palette', palette);
  }, [theme, palette]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        if (isRotatingApprenticeAuthRef.current) {
          return;
        }
        initializedUidRef.current = null;
        trackedActivitiesRef.current.clear();
        setInstructorSession(null);
        setApprenticeSession(null);
        setApprenticeTraceability([]);
        setFichas([]);
        setRecords([]);
        setAnalytics(null);
        setCloudSyncError(null);
        setCloudOnline(true);
        setInstructorAuthLoading(false);
        return;
      }

      void testFirestoreConnection().then((res) => {
        setCloudOnline(res.online);
      });

      if (user.isAnonymous) {
        setInstructorSession(null);
        setInstructorAuthLoading(false);
        return;
      }

      setInstructorAuthLoading(true);
      try {
        const authCheck = await checkInstructorAuthorization(user);
        setInstructorSession((prev) => {
          const keepVerified =
            Boolean(prev?.pinVerified && prev?.uid === user.uid && authCheck.authorized);
          return {
            uid: user.uid,
            email: (user.email || '').toLowerCase(),
            displayName: authCheck.displayName || user.displayName || 'Instructor SENA',
            isAdmin: authCheck.isAdmin,
            authorized: authCheck.authorized,
            pinVerified: keepVerified,
            sessionToken: keepVerified ? prev?.sessionToken || null : null,
          };
        });
      } finally {
        setInstructorAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const parseSyncError = (error: unknown): string => {
    const raw = error instanceof Error ? error.message : String(error);
    try {
      const parsed = JSON.parse(raw) as {
        error?: string;
        operationType?: string;
        path?: string;
      };
      if (parsed?.error) {
        return `Error al sincronizar Firestore (${parsed.operationType || 'read'} en ${parsed.path || 'colección'}): ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return raw || 'No se pudo sincronizar el histórico desde Firestore.';
  };

  const refreshInstructorCloudData = useCallback(
    async (user: User, fichaFilter: string) => {
      setLoadingAnalytics(true);
      setCloudSyncError(null);
      try {
        if (initializedUidRef.current !== user.uid) {
          await ensureInstructorProfile(user);
          await seedDummyDataIfEmpty(user, false);
          initializedUidRef.current = user.uid;
        }
        const data = await fetchInstructorFichasAndEvaluations(user, fichaFilter);
        setFichas(data.fichas);
        setRecords(data.records);
        setAnalytics(data.analytics);
      } catch (error) {
        setCloudSyncError(parseSyncError(error));
      } finally {
        setLoadingAnalytics(false);
      }
    },
    []
  );

  const refreshApprenticeRecords = useCallback(
    async (user: User, fichaCodigo: string) => {
      setLoadingAnalytics(true);
      setCloudSyncError(null);
      try {
        const [ownRecords, ownTraceability, liveFicha] = await Promise.all([
          fetchApprenticeOwnEvaluations(user, fichaCodigo),
          fetchApprenticeOwnTraceability(user, fichaCodigo),
          fetchApprenticeLiveFichaConfig(fichaCodigo),
        ]);
        setRecords(ownRecords);
        setApprenticeTraceability(ownTraceability);
        if (liveFicha) {
          setApprenticeSession((prev) =>
            prev && prev.fichaCodigo === fichaCodigo
              ? {
                  ...prev,
                  estadoFicha: liveFicha.estadoFicha,
                  evaluacionAbierta: liveFicha.evaluacionAbierta,
                  rankingMode: liveFicha.rankingMode,
                  videoPresentacionId: liveFicha.videoPresentacionId,
                  videoHimnoId: liveFicha.videoHimnoId,
                  regional: liveFicha.regional,
                  modalidad: liveFicha.modalidad,
                  jornada: liveFicha.jornada,
                  fechaInicio: liveFicha.fechaInicio,
                  fechaFin: liveFicha.fechaFin,
                  umbralApropiacion: liveFicha.umbralApropiacion,
                }
              : prev
          );
        }
      } catch (error) {
        setCloudSyncError(parseSyncError(error));
      } finally {
        setLoadingAnalytics(false);
      }
    },
    []
  );

  const refreshInstitutionalAssets = useCallback(async () => {
    try {
      const loaded = await fetchInstitutionalAssets();
      setInstitutionalAssets(loaded);
    } catch {
      // Non-blocking fallback to pending official notice
    }
  }, []);

  const refreshApprenticeManualConfig = useCallback(async () => {
    try {
      const loaded = await fetchApprenticeManualConfig();
      setApprenticeManualConfig(loaded);
    } catch {
      // Non-blocking fallback when unconfigured
    }
  }, []);

  useEffect(() => {
    void refreshInstitutionalAssets();
    void refreshApprenticeManualConfig();
  }, [refreshInstitutionalAssets, refreshApprenticeManualConfig]);

  useEffect(() => {
    if (
      authReady &&
      firebaseUser &&
      instructorSession?.authorized &&
      instructorSession?.pinVerified
    ) {
      void refreshInstructorCloudData(firebaseUser, selectedFicha);
    }
  }, [
    authReady,
    firebaseUser,
    instructorSession?.authorized,
    instructorSession?.pinVerified,
    selectedFicha,
    refreshInstructorCloudData,
  ]);

  useEffect(() => {
    if (
      authReady &&
      firebaseUser &&
      apprenticeSession &&
      (activeSection === 'identidad' || activeSection === 'evaluacion')
    ) {
      void refreshApprenticeRecords(firebaseUser, apprenticeSession.fichaCodigo);
    }
  }, [
    authReady,
    activeSection,
    firebaseUser,
    apprenticeSession?.uid,
    apprenticeSession?.fichaCodigo,
    refreshApprenticeRecords,
  ]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : 'No se pudo completar el inicio de sesión con Google.'
      );
    }
  };

  const handleSignOut = async () => {
    trackedActivitiesRef.current.clear();
    setInstructorSession(null);
    setApprenticeSession(null);
    setApprenticeTraceability([]);
    setFichas([]);
    setRecords([]);
    setAnalytics(null);
    await signOutFirebase();
    if (activeSection === 'fichas' || activeSection === 'trazabilidad') {
      setActiveSection('inicio');
    }
  };

  const handleVerifyInstructorPin = async (pin: string) => {
    if (!firebaseUser || !firebaseUser.email) {
      throw new Error('Debes conectar tu cuenta Google primero.');
    }
    const idToken = await firebaseUser.getIdToken();
    const response = await fetch('/api/auth/verify-instructor-pin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ pin }),
    });
    const data = (await response.json()) as {
      ok?: boolean;
      sessionToken?: string;
      error?: string;
    };
    if (!response.ok || !data.ok || !data.sessionToken) {
      throw new Error(data.error || 'No se pudo verificar el PIN de instructor.');
    }

    setApprenticeSession(null);
    setInstructorSession((prev) =>
      prev
        ? { ...prev, pinVerified: true, sessionToken: data.sessionToken || null }
        : null
    );
  };

  const handleSetupInstructorPin = async (pin: string) => {
    if (!firebaseUser || !firebaseUser.email) {
      throw new Error('Debes conectar tu cuenta Google primero.');
    }
    const idToken = await firebaseUser.getIdToken();
    const response = await fetch('/api/auth/setup-instructor-pin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ pin }),
    });
    const data = (await response.json()) as {
      ok?: boolean;
      sessionToken?: string;
      error?: string;
    };
    if (!response.ok || !data.ok || !data.sessionToken) {
      throw new Error(data.error || 'No se pudo configurar el PIN institucional.');
    }

    setApprenticeSession(null);
    setInstructorSession((prev) =>
      prev
        ? { ...prev, pinVerified: true, sessionToken: data.sessionToken || null }
        : null
    );
  };

  const rotateToFreshAnonymousApprentice = async (): Promise<User> => {
    isRotatingApprenticeAuthRef.current = true;
    try {
      initializedUidRef.current = null;
      trackedActivitiesRef.current.clear();
      setInstructorSession(null);
      setFichas([]);
      setAnalytics(null);
      if (auth.currentUser) {
        await signOutFirebase();
      }
      const cred = await signInAnonymouslyForApprentice();
      await cred.user.getIdToken();
      return cred.user;
    } finally {
      isRotatingApprenticeAuthRef.current = false;
    }
  };

  const ensureApprenticeFirebaseUser = async (
    fichaCodigo: string,
    documentId: string,
    useGoogleAuth?: boolean
  ): Promise<User> => {
    const cleanFicha = normalizeFichaCode(fichaCodigo);
    const cleanDoc = normalizeDocumentId(documentId);
    let targetUser = auth.currentUser;

    if (useGoogleAuth) {
      const cred = await signInWithGoogle();
      targetUser = cred.user;
    } else if (!targetUser || !targetUser.isAnonymous) {
      // Transparently isolate apprentice access into a dedicated anonymous session
      // so learners never encounter Google-vs-Anonymous role conflicts.
      targetUser = await rotateToFreshAnonymousApprentice();
    } else if (cleanFicha.length >= 3 && cleanDoc.length >= 3) {
      const reusable = await isAnonymousUidReusableForApprentice(
        targetUser,
        cleanFicha,
        cleanDoc
      );
      if (!reusable) {
        targetUser = await rotateToFreshAnonymousApprentice();
      }
    }

    if (!targetUser) {
      throw new Error('No se pudo inicializar tu sesión de acceso. Intenta nuevamente.');
    }
    await targetUser.getIdToken();
    return targetUser;
  };

  const handleInspectApprenticeAccess = async (params: {
    fichaCodigo: string;
    documentId: string;
  }): Promise<{
    status: ApprenticeAccessStatus;
    fichaCodigo: string;
    documentId: string;
    nombrePrograma: string;
    centroFormacion: string;
    existingName?: string;
  }> => {
    try {
      const targetUser = await ensureApprenticeFirebaseUser(
        params.fichaCodigo,
        params.documentId,
        false
      );
      return await inspectApprenticeAccessStatus(
        targetUser,
        params.fichaCodigo,
        params.documentId
      );
    } catch (err) {
      console.error('[Cultura SENA] Error en inspección de acceso de aprendiz:', err);
      throw new Error(
        translateApprenticeFacingError(
          err,
          'No pudimos verificar tu ficha y documento en este momento. Intenta nuevamente.'
        )
      );
    }
  };

  const handleSwitchToAnonymousApprentice = async () => {
    setApprenticeSession(null);
    setApprenticeTraceability([]);
    setRecords([]);
    await rotateToFreshAnonymousApprentice();
  };

  const handleApprenticeAccess = async (params: {
    fichaCodigo: string;
    documentId: string;
    pin: string;
    aulaCode?: string;
    nombreCompleto?: string;
    intent: 'login' | 'register' | 'reset';
    useGoogleAuth?: boolean;
  }): Promise<{ isNewRegistration: boolean; pinResetCompleted?: boolean }> => {
    try {
      const targetUser = await ensureApprenticeFirebaseUser(
        params.fichaCodigo,
        params.documentId,
        params.useGoogleAuth
      );

      const result = await authenticateOrRegisterApprentice(targetUser, params);
      setInstructorSession((prev) =>
        prev ? { ...prev, pinVerified: false, sessionToken: null } : null
      );
      setApprenticeSession(result.session);
      setSelectedFicha(result.session.fichaCodigo);
      await refreshApprenticeRecords(targetUser, result.session.fichaCodigo);
      return {
        isNewRegistration: result.isNewRegistration,
        pinResetCompleted: result.pinResetCompleted,
      };
    } catch (err) {
      console.error('[Cultura SENA] Error en ingreso/registro de aprendiz:', err);
      throw new Error(
        translateApprenticeFacingError(
          err,
          'No pudimos completar tu acceso en este momento. Intenta nuevamente.'
        )
      );
    }
  };

  const handleClearApprenticeSession = async () => {
    trackedActivitiesRef.current.clear();
    setApprenticeSession(null);
    setApprenticeTraceability([]);
    setRecords([]);
    if (auth.currentUser?.isAnonymous) {
      try {
        await signOutFirebase();
      } catch (err) {
        console.warn('[Cultura SENA] No se pudo limpiar sesión anónima al salir:', err);
      }
    }
  };

  const handleTrackActivity = useCallback(
    (tipoEvento: TraceabilityEventType, detalle: string, dedupeKey: string) => {
      if (!firebaseUser || !apprenticeSession) return;
      const cacheKey = `${apprenticeSession.uid}:${apprenticeSession.fichaCodigo}:${dedupeKey}`;
      if (trackedActivitiesRef.current.has(cacheKey)) return;
      trackedActivitiesRef.current.add(cacheKey);

      const nowIso = new Date().toISOString();
      setApprenticeTraceability((prev) => [
        {
          id: `local-${Date.now()}`,
          uid: apprenticeSession.uid,
          instructorUid: apprenticeSession.instructorUid,
          fichaCodigo: apprenticeSession.fichaCodigo,
          documentId: apprenticeSession.documentId,
          nombreAprendiz: apprenticeSession.nombreCompleto,
          tipoEvento,
          detalle,
          createdAt: nowIso,
        },
        ...prev,
      ]);

      void logTraceabilityEvent({
        uid: apprenticeSession.uid,
        instructorUid: apprenticeSession.instructorUid,
        fichaCodigo: apprenticeSession.fichaCodigo,
        documentId: apprenticeSession.documentId,
        nombreAprendiz: apprenticeSession.nombreCompleto,
        tipoEvento,
        detalle,
      });

      const milestoneMap: Partial<
        Record<
          TraceabilityEventType,
          { moduleId: 'identidad' | 'reglamento' | 'sala'; badge?: 'voz_activa' }
        >
      > = {
        modulo_identidad: { moduleId: 'identidad' },
        caso_reglamento: { moduleId: 'reglamento' },
        participacion_sala: { moduleId: 'sala', badge: 'voz_activa' },
      };

      const milestone = milestoneMap[tipoEvento];
      if (milestone && !apprenticeSession.modulosCompletados?.includes(milestone.moduleId)) {
        void unlockApprenticeModuleMilestone(
          firebaseUser,
          apprenticeSession,
          milestone.moduleId,
          milestone.badge
        ).then((updatedSession) => {
          setApprenticeSession((prev) =>
            prev && prev.uid === updatedSession.uid ? updatedSession : prev
          );
        });
      }
    },
    [firebaseUser, apprenticeSession]
  );

  const handleSaveEvaluation = async (payload: {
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
  }): Promise<EvaluationRecord> => {
    if (!firebaseUser) {
      throw new Error('Debes conectar tu sesión antes de guardar.');
    }
    const { record, updatedProfile } = await saveEvaluationToFirestore(firebaseUser, payload);
    if (updatedProfile) {
      setApprenticeSession((prev) =>
        prev && prev.uid === firebaseUser.uid
          ? {
              ...prev,
              puntosTotales: updatedProfile.puntosTotales,
              mejorRacha: updatedProfile.mejorRacha,
              insignias: updatedProfile.insignias,
              modulosCompletados: updatedProfile.modulosCompletados,
              lastEvalId: updatedProfile.lastEvalId,
            }
          : prev
      );
    }
    if (instructorSession?.authorized && instructorSession?.pinVerified) {
      await refreshInstructorCloudData(firebaseUser, selectedFicha);
    } else if (apprenticeSession) {
      await refreshApprenticeRecords(firebaseUser, apprenticeSession.fichaCodigo);
    }
    return record;
  };

  const handleDeleteRecord = async (fichaCodigo: string, evalId: string) => {
    if (!firebaseUser || !instructorSession?.pinVerified) return;
    setCloudSyncError(null);
    try {
      await deleteEvaluationFromFirestore(fichaCodigo, evalId);
      await refreshInstructorCloudData(firebaseUser, selectedFicha);
    } catch (error) {
      setCloudSyncError(parseSyncError(error));
    }
  };

  const handleSeedDummyData = async () => {
    if (!firebaseUser || !instructorSession?.pinVerified) return;
    setLoadingAnalytics(true);
    setCloudSyncError(null);
    try {
      await ensureInstructorProfile(firebaseUser);
      await seedDummyDataIfEmpty(firebaseUser, true);
      initializedUidRef.current = firebaseUser.uid;
      await refreshInstructorCloudData(firebaseUser, selectedFicha);
    } catch (error) {
      setCloudSyncError(parseSyncError(error));
    } finally {
      setLoadingAnalytics(false);
    }
  };

  const handleManualSync = async () => {
    if (!firebaseUser) return;
    if (instructorSession?.authorized && instructorSession?.pinVerified) {
      await refreshInstructorCloudData(firebaseUser, selectedFicha);
    } else if (apprenticeSession) {
      await refreshApprenticeRecords(firebaseUser, apprenticeSession.fichaCodigo);
    }
  };

  const advancePaletteIfEnabled = useCallback(() => {
    if (!autoAlternatePalette) return;
    setPalette((prev) => {
      const idx = PALETTE_ORDER.indexOf(prev);
      return PALETTE_ORDER[(idx + 1) % PALETTE_ORDER.length];
    });
  }, [autoAlternatePalette]);

  const handleNavigate = (section: AppSection) => {
    if (
      (section === 'fichas' || section === 'trazabilidad') &&
      !(instructorSession?.authorized && instructorSession?.pinVerified)
    ) {
      setActiveSection('acceso');
      return;
    }
    if (section !== 'acceso') {
      setPreferredAccessRole(null);
    }
    if (section !== activeSection) {
      advancePaletteIfEnabled();
    }
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectRoleFromHome = (role: 'aprendiz' | 'instructor') => {
    setPreferredAccessRole(role);
    if (activeSection !== 'acceso') {
      advancePaletteIfEnabled();
    }
    setActiveSection('acceso');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLaunchTopicLive = (axis: CompetencyAxis) => {
    advancePaletteIfEnabled();
    setSuggestedAxis(axis);
    setActiveSection('sala');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isInstructorVerified = Boolean(
    instructorSession?.authorized && instructorSession?.pinVerified
  );

  const activeRoleLabel = isInstructorVerified
    ? `Instructor · ${fichas.length} fichas`
    : apprenticeSession
      ? `Aprendiz · ${apprenticeSession.fichaCodigo}`
      : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8F7] dark:bg-[#0A110D] text-[#111815] dark:text-[#F1F5F2] transition-colors duration-300">
      <a
        href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:text-xs focus:font-semibold focus:bg-[var(--sena-primary)] focus:text-[var(--sena-primary-fg)] focus:shadow-md"
      >
        Saltar al contenido principal
      </a>

      <Navbar
        activeSection={activeSection}
        isInstructorVerified={isInstructorVerified}
        activeRoleLabel={activeRoleLabel}
        onNavigate={handleNavigate}
      />

      {/* Workspace Appearance, Corporate SENA Palette & Role Session Bar */}
      <div className="border-b border-[#E2E6E3] dark:border-[#24342B] bg-white/80 dark:bg-[#111A15]/80 transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD]">
              Imagen corporativa SENA:
            </span>
            <div
              role="group"
              aria-label="Paleta de color institucional SENA"
              className="flex flex-wrap items-center gap-1 p-0.5 bg-[#F0F2F0] dark:bg-[#17231C] rounded-lg"
            >
              {PALETTE_ORDER.map((item) => {
                const active = palette === item;
                const meta = PALETTE_META[item];
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPalette(item)}
                    className={`min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#24342B] text-[#111815] dark:text-[#F1F5F2] shadow-xs'
                        : 'text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2]'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-xs ${meta.swatchClass}`}
                      aria-hidden="true"
                    />
                    {meta.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-pressed={autoAlternatePalette}
              onClick={() => setAutoAlternatePalette((prev) => !prev)}
              className={`min-h-[32px] px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoAlternatePalette
                  ? 'bg-[var(--sena-soft)] border-[var(--sena-soft-border)] text-[var(--sena-accent-text)]'
                  : 'bg-transparent border-[#D4DAD6] dark:border-[#24342B] text-[#4A5550] dark:text-[#A7B5AD]'
              }`}
            >
              {autoAlternatePalette ? 'Alternancia activa' : 'Alternancia manual'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {/* Active Role / Session Control */}
            {isInstructorVerified && instructorSession ? (
              <div className="flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#4A5550] dark:text-[#A7B5AD]">
                  <Cloud className="w-3.5 h-3.5 text-[var(--sena-accent-text)]" aria-hidden="true" />
                  <span className="max-w-[160px] sm:max-w-[200px] truncate font-medium text-[#111815] dark:text-[#F1F5F2]">
                    Instructor · {instructorSession.email}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2] border border-[#D4DAD6] dark:border-[#24342B] rounded-md cursor-pointer"
                >
                  <LogOut className="w-3 h-3" aria-hidden="true" />
                  Salir
                </button>
              </div>
            ) : apprenticeSession ? (
              <div className="flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#4A5550] dark:text-[#A7B5AD]">
                  <Cloud className="w-3.5 h-3.5 text-[var(--sena-accent-text)]" aria-hidden="true" />
                  <span className="max-w-[170px] sm:max-w-[210px] truncate font-medium text-[#111815] dark:text-[#F1F5F2]">
                    {apprenticeSession.nombreCompleto} · Ficha {apprenticeSession.fichaCodigo}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleClearApprenticeSession()}
                  className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2] border border-[#D4DAD6] dark:border-[#24342B] rounded-md cursor-pointer"
                >
                  <LogOut className="w-3 h-3" aria-hidden="true" />
                  Salir
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleNavigate('acceso')}
                className="min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                Portal de Acceso
              </button>
            )}

            {/* Dark / Light Mode Segmented Switch */}
            <div
              role="group"
              aria-label="Modo de contraste"
              className="flex items-center gap-1 p-0.5 bg-[#F0F2F0] dark:bg-[#17231C] rounded-lg shrink-0"
            >
              <button
                type="button"
                aria-pressed={theme === 'light'}
                onClick={() => setTheme('light')}
                className={`min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  theme === 'light'
                    ? 'bg-white text-[#111815] shadow-xs'
                    : 'text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                Claro
              </button>
              <button
                type="button"
                aria-pressed={theme === 'dark'}
                onClick={() => setTheme('dark')}
                className={`min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-[#24342B] text-[#F1F5F2] shadow-xs'
                    : 'text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                Oscuro
              </button>
            </div>
          </div>
        </div>
      </div>

      {!cloudOnline && (
        <div role="status" className="bg-[#FEF2F2] dark:bg-[#2F1517] border-b border-[#B91C1C]/35 px-4 py-2 text-center text-xs text-[#B91C1C] dark:text-[#F87171]">
          Sin conexión detectada con Firestore. Revisa tu conexión a internet o configuración de Firebase.
        </div>
      )}

      {authError && (
        <div role="alert" className="bg-[#FEF2F2] dark:bg-[#2F1517] border-b border-[#B91C1C]/35 px-4 py-2 text-center text-xs text-[#B91C1C] dark:text-[#F87171]">
          {authError}
        </div>
      )}

      {cloudSyncError && (
        <div role="alert" className="bg-[#FEF2F2] dark:bg-[#2F1517] border-b border-[#B91C1C]/35 px-4 py-2 text-center text-xs text-[#B91C1C] dark:text-[#F87171]">
          {cloudSyncError}
        </div>
      )}

      <main id="contenido-principal" tabIndex={-1} className="flex-1 focus:outline-none">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeSection === 'inicio' && (
              <HomeView
                analytics={analytics}
                isSignedIn={Boolean(firebaseUser)}
                apprenticeSession={apprenticeSession}
                instructorSession={instructorSession}
                apprenticeManualUrl={apprenticeManualConfig?.driveUrl || ''}
                onNavigate={handleNavigate}
                onSelectRole={handleSelectRoleFromHome}
              />
            )}

            {activeSection === 'acceso' && (
              <AccessPortal
                firebaseUser={firebaseUser}
                apprenticeSession={apprenticeSession}
                instructorSession={instructorSession}
                instructorAuthLoading={instructorAuthLoading}
                onGoogleSignIn={handleGoogleSignIn}
                onSignOut={handleSignOut}
                onVerifyInstructorPin={handleVerifyInstructorPin}
                onSetupInstructorPin={handleSetupInstructorPin}
                onInspectApprenticeAccess={handleInspectApprenticeAccess}
                onApprenticeAccess={handleApprenticeAccess}
                onSwitchToAnonymousApprentice={handleSwitchToAnonymousApprentice}
                onClearApprenticeSession={handleClearApprenticeSession}
                onGoToSection={(sec) => handleNavigate(sec)}
                preferredRoleTab={preferredAccessRole}
              />
            )}

            {activeSection === 'identidad' && (
              <IdentityExplorer
                isDark={theme === 'dark'}
                apprenticeSession={apprenticeSession}
                apprenticeTraceability={apprenticeTraceability}
                fichas={fichas}
                selectedFicha={selectedFicha}
                isInstructorVerified={isInstructorVerified}
                isAdmin={Boolean(instructorSession?.isAdmin)}
                institutionalAssets={institutionalAssets}
                onSelectFicha={setSelectedFicha}
                onNavigate={handleNavigate}
                onTrackActivity={handleTrackActivity}
              />
            )}

            {activeSection === 'reglamento' && (
              <RegulationSimulator onTrackActivity={handleTrackActivity} />
            )}

            {activeSection === 'evaluacion' && (
              <EvaluationCenter
                firebaseUser={firebaseUser}
                apprenticeSession={apprenticeSession}
                instructorSession={instructorSession}
                fichas={fichas}
                records={records}
                apprenticeTraceability={apprenticeTraceability}
                analytics={analytics}
                selectedFicha={selectedFicha}
                loading={loadingAnalytics}
                cloudSyncError={cloudSyncError}
                onGoToAccess={() => handleNavigate('acceso')}
                onChangeFicha={setSelectedFicha}
                onSaveEvaluation={handleSaveEvaluation}
                onDeleteRecord={handleDeleteRecord}
                onSeedDummyData={handleSeedDummyData}
                onRefreshCloud={handleManualSync}
                onLaunchTopicLive={handleLaunchTopicLive}
              />
            )}

            {activeSection === 'fichas' &&
              firebaseUser &&
              isInstructorVerified &&
              instructorSession && (
                <FichaManager
                  firebaseUser={firebaseUser}
                  instructorSession={instructorSession}
                  fichas={fichas}
                  selectedFicha={selectedFicha}
                  institutionalAssets={institutionalAssets}
                  apprenticeManualConfig={apprenticeManualConfig}
                  onSelectFicha={setSelectedFicha}
                  onRefreshCloud={handleManualSync}
                  onRefreshInstitutionalAssets={refreshInstitutionalAssets}
                  onRefreshApprenticeManualConfig={refreshApprenticeManualConfig}
                />
              )}

            {activeSection === 'trazabilidad' &&
              firebaseUser &&
              isInstructorVerified &&
              instructorSession && (
                <TraceabilityCenter
                  firebaseUser={firebaseUser}
                  fichas={fichas}
                  selectedFicha={selectedFicha}
                  onSelectFicha={setSelectedFicha}
                />
              )}

            {activeSection === 'sala' && (
              <LiveSensibilizacion
                initialRoomCode={initialLive.roomCode}
                initialRole={initialLive.role}
                suggestedAxis={suggestedAxis}
                lockedApprentice={
                  apprenticeSession
                    ? {
                        name: apprenticeSession.nombreCompleto,
                        ficha: apprenticeSession.fichaCodigo,
                      }
                    : null
                }
                verifiedInstructor={
                  isInstructorVerified && instructorSession
                    ? {
                        name: instructorSession.displayName,
                        ficha:
                          selectedFicha !== 'todas'
                            ? selectedFicha
                            : fichas[0]?.codigoFicha || '2894512',
                      }
                    : null
                }
                onTrackActivity={handleTrackActivity}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="bg-white dark:bg-[#111A15] border-t border-[#E2E6E3] dark:border-[#24342B] py-6 transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B7670] dark:text-[#87968E] text-center sm:text-left">
          <p>
            Cultura SENA · Prototipo pedagógico de apoyo a la Inducción y Reglamento del Aprendiz
          </p>
          <nav aria-label="Navegación de pie de página" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={() => handleNavigate('acceso')}
              className="py-1 hover:text-[#111815] dark:hover:text-[#F1F5F2] cursor-pointer"
            >
              Acceso
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('identidad')}
              className="py-1 hover:text-[#111815] dark:hover:text-[#F1F5F2] cursor-pointer"
            >
              Identidad
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('reglamento')}
              className="py-1 hover:text-[#111815] dark:hover:text-[#F1F5F2] cursor-pointer"
            >
              Reglamento
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('evaluacion')}
              className="py-1 hover:text-[#111815] dark:hover:text-[#F1F5F2] cursor-pointer"
            >
              Evaluación
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('sala')}
              className="py-1 hover:text-[#111815] dark:hover:text-[#F1F5F2] cursor-pointer"
            >
              Sala en Vivo
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}
