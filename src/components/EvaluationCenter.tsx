import type { User } from 'firebase/auth';
import {
  Award,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  EyeOff,
  Flame,
  Lock,
  Medal,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AXIS_LABELS,
  DEFAULT_APPROPRIATION_THRESHOLD,
  DIAGNOSTIC_QUESTIONS,
  SENA_BADGES,
  SENA_LOGO_DATA_URI,
  type CompetencyAxis,
} from '../data/senaContent';
import { buildCsvDocument, formatCsvDateTime } from '../lib/csv';
import {
  fetchFichaApprentices,
  fetchFichaRankingBoard,
  syncFichaRankingBoardSnapshot,
  updateFichaConfig,
} from '../services/firestoreService';
import type {
  ApprenticeSession,
  AxisScore,
  CohortAnalytics,
  EvaluationRecord,
  FichaRecord,
  InstructorSessionState,
  RankingBoardState,
  TraceabilityEventRecord,
} from '../types/app';

interface EvaluationCenterProps {
  firebaseUser: User | null;
  apprenticeSession: ApprenticeSession | null;
  instructorSession: InstructorSessionState | null;
  fichas: FichaRecord[];
  records: EvaluationRecord[];
  apprenticeTraceability?: TraceabilityEventRecord[];
  analytics: CohortAnalytics | null;
  selectedFicha: string;
  loading: boolean;
  cloudSyncError: string | null;
  onGoToAccess: () => void;
  onChangeFicha: (ficha: string) => void;
  onSaveEvaluation: (payload: {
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
  }) => Promise<EvaluationRecord>;
  onDeleteRecord: (fichaCodigo: string, evalId: string) => Promise<void>;
  onSeedDummyData: () => Promise<void>;
  onRefreshCloud: () => Promise<void>;
  onLaunchTopicLive: (axis: CompetencyAxis) => void;
}

const RANKING_MODE_LABELS: Record<FichaRecord['rankingMode'], string> = {
  completo: 'Ranking completo por ficha',
  solo_top3: 'Solo Top 3 visible',
  oculto: 'Privado (ranking oculto)',
};

export function EvaluationCenter({
  firebaseUser,
  apprenticeSession,
  instructorSession,
  fichas,
  records,
  apprenticeTraceability = [],
  analytics,
  selectedFicha,
  loading,
  cloudSyncError,
  onGoToAccess,
  onChangeFicha,
  onSaveEvaluation,
  onDeleteRecord,
  onSeedDummyData,
  onRefreshCloud,
  onLaunchTopicLive,
}: EvaluationCenterProps) {
  const isVerifiedInstructor = Boolean(
    instructorSession?.authorized && instructorSession?.pinVerified
  );
  const [mode, setMode] = useState<'instructor' | 'aprendiz'>(
    isVerifiedInstructor ? 'instructor' : 'aprendiz'
  );

  // Apprentice Quiz State
  const [apprenticeName, setApprenticeName] = useState(
    apprenticeSession?.nombreCompleto || ''
  );
  const [documentId, setDocumentId] = useState(
    apprenticeSession?.documentId || ''
  );
  const [ficha, setFicha] = useState(
    apprenticeSession?.fichaCodigo || fichas[0]?.codigoFicha || '2894512'
  );
  const [program, setProgram] = useState(
    apprenticeSession?.nombrePrograma ||
      fichas[0]?.nombrePrograma ||
      'Análisis y Desarrollo de Software'
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<EvaluationRecord | null>(
    null
  );

  // Instructor Filter State
  const [searchQuery, setSearchQuery] = useState('');

  // Per-Ficha Configurable Ranking & Threshold State
  const [rankingBoard, setRankingBoard] = useState<RankingBoardState | null>(null);
  const [loadingRanking, setLoadingRanking] = useState(false);
  const [updatingRankingMode, setUpdatingRankingMode] = useState(false);
  const [updatingThreshold, setUpdatingThreshold] = useState(false);

  useEffect(() => {
    if (apprenticeSession) {
      setApprenticeName(apprenticeSession.nombreCompleto);
      setDocumentId(apprenticeSession.documentId);
      setFicha(apprenticeSession.fichaCodigo);
      setProgram(apprenticeSession.nombrePrograma);
      if (!isVerifiedInstructor) {
        setMode('aprendiz');
      }
    }
  }, [apprenticeSession, isVerifiedInstructor]);

  useEffect(() => {
    if (!apprenticeSession && isVerifiedInstructor && fichas.length > 0) {
      const matched = fichas.find((f) => f.codigoFicha === ficha) || fichas[0];
      if (matched) {
        setFicha(matched.codigoFicha);
        setProgram(matched.nombrePrograma);
      }
    }
  }, [fichas, apprenticeSession, isVerifiedInstructor, ficha]);

  const activeRankingFichaObj = useMemo(() => {
    if (apprenticeSession) return null;
    if (selectedFicha !== 'todas') {
      return fichas.find((f) => f.codigoFicha === selectedFicha) || null;
    }
    return fichas[0] || null;
  }, [apprenticeSession, fichas, selectedFicha]);

  const rankingTargetFicha = apprenticeSession
    ? apprenticeSession.fichaCodigo
    : activeRankingFichaObj?.codigoFicha || '';

  const rankingTargetMode: FichaRecord['rankingMode'] = apprenticeSession
    ? apprenticeSession.rankingMode || 'completo'
    : activeRankingFichaObj?.rankingMode || 'completo';

  const thresholdByFicha = useMemo(() => {
    const map: Record<string, number> = {};
    for (const f of fichas) {
      map[f.codigoFicha] = f.umbralApropiacion ?? DEFAULT_APPROPRIATION_THRESHOLD;
    }
    if (apprenticeSession) {
      map[apprenticeSession.fichaCodigo] =
        apprenticeSession.umbralApropiacion ?? DEFAULT_APPROPRIATION_THRESHOLD;
    }
    return map;
  }, [fichas, apprenticeSession]);

  const activeThreshold = useMemo(() => {
    if (apprenticeSession) {
      return apprenticeSession.umbralApropiacion ?? DEFAULT_APPROPRIATION_THRESHOLD;
    }
    if (selectedFicha !== 'todas') {
      return thresholdByFicha[selectedFicha] ?? DEFAULT_APPROPRIATION_THRESHOLD;
    }
    return analytics?.appropriationThreshold ?? DEFAULT_APPROPRIATION_THRESHOLD;
  }, [apprenticeSession, selectedFicha, thresholdByFicha, analytics?.appropriationThreshold]);

  const loadRankingBoard = useCallback(async () => {
    if (!firebaseUser || !rankingTargetFicha) return;
    setLoadingRanking(true);
    try {
      const board = await fetchFichaRankingBoard({
        fichaCodigo: rankingTargetFicha,
        rankingMode: rankingTargetMode,
        uid: firebaseUser.uid,
        isInstructorView: isVerifiedInstructor && mode === 'instructor',
        user: firebaseUser,
        instructorSessionToken: instructorSession?.sessionToken || null,
      });
      setRankingBoard(board);
    } finally {
      setLoadingRanking(false);
    }
  }, [
    firebaseUser,
    rankingTargetFicha,
    rankingTargetMode,
    isVerifiedInstructor,
    instructorSession?.sessionToken,
    mode,
  ]);

  useEffect(() => {
    if (firebaseUser && (apprenticeSession || isVerifiedInstructor)) {
      void loadRankingBoard();
    }
  }, [firebaseUser, apprenticeSession, isVerifiedInstructor, loadRankingBoard]);

  const answeredCount = Object.keys(answers).length;
  const allAnswered = answeredCount === DIAGNOSTIC_QUESTIONS.length;
  const progressPct = Math.round(
    (answeredCount / DIAGNOSTIC_QUESTIONS.length) * 100
  );

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.apprenticeName.toLowerCase().includes(q) ||
        r.documentId.toLowerCase().includes(q) ||
        r.program.toLowerCase().includes(q)
    );
  }, [records, searchQuery]);

  const activeEarnedBadges = useMemo(() => {
    const set = new Set<string>(apprenticeSession?.insignias || []);
    if (submittedRecord?.insignias) {
      for (const b of submittedRecord.insignias) set.add(b);
    }
    return set;
  }, [apprenticeSession?.insignias, submittedRecord?.insignias]);

  const latestAcademicRecord = submittedRecord || records[0] || null;

  const handleSelectAnswer = (questionId: string, optionIdx: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
  };

  const handleSubmitQuiz = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);

    if (!firebaseUser) {
      setSubmitError(
        'Conecta primero la sesión en Firebase Firestore para guardar el diagnóstico en la nube.'
      );
      return;
    }

    if (apprenticeName.trim().length < 2 || ficha.trim().length < 3) {
      setSubmitError(
        'Ingresa un nombre ficticio (mín. 2 caracteres) y número de ficha válido (mín. 3 caracteres) para registrar la evaluación.'
      );
      return;
    }
    if (documentId.trim().length > 0 && documentId.trim().length < 3) {
      setSubmitError(
        'El documento ficticio debe tener al menos 3 caracteres (o déjalo vacío para usar el valor de prueba).'
      );
      return;
    }
    if (!allAnswered) {
      setSubmitError(
        `Faltan ${DIAGNOSTIC_QUESTIONS.length - answeredCount} preguntas por responder.`
      );
      return;
    }

    const axes: CompetencyAxis[] = [
      'identidad',
      'derechos',
      'deberes',
      'debido_proceso',
    ];
    const breakdown: Record<CompetencyAxis, AxisScore> = {
      identidad: { correct: 0, total: 0, percentage: 0 },
      derechos: { correct: 0, total: 0, percentage: 0 },
      deberes: { correct: 0, total: 0, percentage: 0 },
      debido_proceso: { correct: 0, total: 0, percentage: 0 },
    };

    let totalCorrect = 0;
    let streak = 0;
    let maxStreak = 0;
    for (const q of DIAGNOSTIC_QUESTIONS) {
      breakdown[q.axis].total += 1;
      if (answers[q.id] === q.correctIndex) {
        totalCorrect += 1;
        breakdown[q.axis].correct += 1;
        streak += 1;
        if (streak > maxStreak) maxStreak = streak;
      } else {
        streak = 0;
      }
    }

    for (const ax of axes) {
      const item = breakdown[ax];
      item.percentage =
        item.total > 0 ? Math.round((item.correct / item.total) * 100) : 0;
    }

    setSubmitting(true);
    try {
      const saved = await onSaveEvaluation({
        apprenticeName: apprenticeName.trim(),
        documentId: documentId.trim() || '900000000',
        ficha: ficha.trim(),
        program: program.trim() || 'Formación Titulada SENA',
        score: totalCorrect,
        totalQuestions: DIAGNOSTIC_QUESTIONS.length,
        axisBreakdown: breakdown,
        answers,
        rachaMaxima: maxStreak,
      });
      setSubmittedRecord(saved);
      await loadRankingBoard();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Error al guardar la evaluación en Firestore.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetQuiz = () => {
    setAnswers({});
    setSubmittedRecord(null);
    setSubmitError(null);
  };

  const handleInstructorChangeRankingMode = async (
    nextMode: FichaRecord['rankingMode']
  ) => {
    if (!firebaseUser || !activeRankingFichaObj || !instructorSession) return;
    setUpdatingRankingMode(true);
    try {
      await updateFichaConfig(activeRankingFichaObj, { rankingMode: nextMode });
      const members = await fetchFichaApprentices(
        firebaseUser,
        activeRankingFichaObj.codigoFicha
      );
      await syncFichaRankingBoardSnapshot(
        { ...activeRankingFichaObj, rankingMode: nextMode },
        members,
        instructorSession.sessionToken
      );
      await onRefreshCloud();
      await loadRankingBoard();
    } finally {
      setUpdatingRankingMode(false);
    }
  };

  const handleInstructorChangeThreshold = async (nextThreshold: number) => {
    if (!activeRankingFichaObj) return;
    setUpdatingThreshold(true);
    try {
      await updateFichaConfig(activeRankingFichaObj, {
        umbralApropiacion: nextThreshold,
      });
      await onRefreshCloud();
    } finally {
      setUpdatingThreshold(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Fecha y Hora',
      'Ficha',
      'Programa',
      'Aprendiz',
      'Documento',
      'Puntaje Académico',
      'Resultado Académico (%)',
      'Umbral Ficha (%)',
      'Estado Apropiación',
      'Identidad (%)',
      'Derechos (%)',
      'Deberes (%)',
      'Debido Proceso (%)',
      'Puntos Gamificados',
      'Racha Máxima',
      'Bono Racha',
      'Insignias Desbloqueadas',
    ];
    const rows = filteredRecords.map((r) => {
      const rowThreshold = thresholdByFicha[r.ficha] ?? activeThreshold;
      return [
        formatCsvDateTime(r.createdAt),
        r.ficha,
        r.program,
        r.apprenticeName,
        r.documentId,
        `${r.score}/${r.totalQuestions}`,
        `${r.percentage}%`,
        `${rowThreshold}%`,
        r.percentage >= rowThreshold ? 'Apropiación lograda' : 'Requiere refuerzo',
        `${r.axisBreakdown.identidad.percentage}%`,
        `${r.axisBreakdown.derechos.percentage}%`,
        `${r.axisBreakdown.deberes.percentage}%`,
        `${r.axisBreakdown.debido_proceso.percentage}%`,
        r.puntosGamificados ?? 0,
        r.rachaMaxima ?? 0,
        r.bonoRacha ?? 0,
        (r.insignias ?? []).join(' | '),
      ];
    });
    const csv = buildCsvDocument(headers, rows);
    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `diagnostico-induccion-sena-${selectedFicha}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const averageGamifiedPoints = useMemo(() => {
    if (filteredRecords.length === 0) return 0;
    const sum = filteredRecords.reduce(
      (acc, r) => acc + (r.puntosGamificados ?? 0),
      0
    );
    return Math.round(sum / filteredRecords.length);
  }, [filteredRecords]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8">
      {/* Header + Workspace Role Switch */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E2E6E3] dark:border-[#24342B] pb-6 transition-colors duration-300">
        <div>
          <p className="text-xs font-semibold text-[var(--sena-accent-text)] mb-1">
            Módulo 03 · Evaluación Diagnóstica y Gamificación SENA
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111815] dark:text-[#F1F5F2]">
            Nivel de apropiación y reconocimiento formativo
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#4A5550] dark:text-[#A7B5AD] max-w-3xl">
            Evalúa comprensión y aplicación del Reglamento del Aprendiz (Acuerdo 009 de 2024) e
            Identidad SENA, separando el resultado académico del puntaje motivacional.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F0F2F0] dark:bg-[#17231C] rounded-lg self-start shrink-0">
          <button
            type="button"
            onClick={() => setMode('aprendiz')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'aprendiz'
                ? 'bg-white dark:bg-[#24342B] text-[#111815] dark:text-[#F1F5F2] shadow-xs'
                : 'text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2]'
            }`}
          >
            Presentar Diagnóstico (Aprendiz)
          </button>
          {isVerifiedInstructor && (
            <button
              type="button"
              onClick={() => setMode('instructor')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'instructor'
                  ? 'bg-white dark:bg-[#24342B] text-[#111815] dark:text-[#F1F5F2] shadow-xs'
                  : 'text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2]'
              }`}
            >
              Analítica de Cohorte (Instructor)
            </button>
          )}
        </div>
      </div>

      {/* Role Access Gate */}
      {(!firebaseUser || (!apprenticeSession && !isVerifiedInstructor)) && (
        <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--sena-accent-text)]">
              <Cloud className="w-4 h-4" />
              <span>Acceso protegido por rol y ficha</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#111815] dark:text-[#F1F5F2]">
              Identifícate primero en el Portal de Acceso
            </h2>
            <p className="text-sm text-[#4A5550] dark:text-[#A7B5AD] max-w-2xl">
              Para evitar suplantaciones y proteger los resultados académicos y puntuaciones,
              ingresa como Aprendiz con tu ficha, código de aula y PIN, o como Instructor
              autorizado con tu cuenta Google y PIN institucional.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToAccess}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            Ir al Portal de Acceso
          </button>
        </div>
      )}

      {/* Mode 1: Apprentice Evaluation & Gamification */}
      {firebaseUser && (apprenticeSession || isVerifiedInstructor) && mode === 'aprendiz' && (
        <div className="space-y-8">
          {/* Apprentice Gamification & Academic Separation Banner */}
          {apprenticeSession && (
            <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#E2E6E3] dark:border-[#24342B]">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] flex items-center justify-center shrink-0 p-2">
                    <img
                      src={SENA_LOGO_DATA_URI}
                      alt="Logo Institucional SENA"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                      Ruta de Aprendizaje y Reconocimiento · Ficha {apprenticeSession.fichaCodigo}
                    </p>
                    <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                      {apprenticeSession.nombreCompleto}
                    </h2>
                    <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                      El puntaje motivacional premia tu constancia y exploración; tu valoración
                      académica refleja únicamente el dominio conceptual.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    void onRefreshCloud();
                    void loadRankingBoard();
                  }}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#D4DAD6] dark:border-[#24342B] rounded-lg cursor-pointer self-start md:self-auto"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  Sincronizar avance
                </button>
              </div>

              {/* Explicit Split: Academic Result vs Gamification Progress */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B]">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4A5550] dark:text-[#A7B5AD]">
                    Apropiación diagnóstica
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-bold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                    {latestAcademicRecord ? `${latestAcademicRecord.percentage}%` : '--'}
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B7670] dark:text-[#87968E]">
                    {latestAcademicRecord
                      ? `${latestAcademicRecord.score}/${latestAcademicRecord.totalQuestions} aciertos · Umbral ficha: ${activeThreshold}%`
                      : `Umbral de ficha: ${activeThreshold}%`}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[var(--sena-soft)] border border-[var(--sena-soft-border)]">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--sena-accent-text)]">
                      Participación y puntos
                    </p>
                    <Trophy className="w-4 h-4 text-[var(--sena-accent-text)]" />
                  </div>
                  <p className="mt-1.5 font-mono text-2xl font-bold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                    {apprenticeSession.puntosTotales} pts
                  </p>
                  <p className="mt-0.5 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                    Avance en módulos: {apprenticeSession.modulosCompletados?.length ?? 0}/4
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B]">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4A5550] dark:text-[#A7B5AD]">
                      Mejor Racha
                    </p>
                    <Flame className="w-4 h-4 text-[#D97706] dark:text-[#FC7323]" />
                  </div>
                  <p className="mt-1.5 font-mono text-2xl font-bold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                    x{apprenticeSession.mejorRacha}
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B7670] dark:text-[#87968E]">
                    Aciertos consecutivos sin fallo (+25 pts c/u desde x2)
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B]">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4A5550] dark:text-[#A7B5AD]">
                      Insignias SENA
                    </p>
                    <Award className="w-4 h-4 text-[var(--sena-accent-text)]" />
                  </div>
                  <p className="mt-1.5 font-mono text-2xl font-bold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                    {activeEarnedBadges.size}/{SENA_BADGES.length}
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B7670] dark:text-[#87968E]">
                    Logros validados en Firestore
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] rounded-lg p-3.5">
                <div>
                  <span className="font-semibold text-[#111815] dark:text-[#F1F5F2]">
                    Participación:
                  </span>{' '}
                  <span className="text-[#4A5550] dark:text-[#A7B5AD]">
                    {apprenticeTraceability.length} interacciones registradas (videos, casos y Sala en Vivo).
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-[#111815] dark:text-[#F1F5F2]">
                    Avance:
                  </span>{' '}
                  <span className="text-[#4A5550] dark:text-[#A7B5AD]">
                    {apprenticeSession.modulosCompletados?.length ?? 0}/4 módulos institucionales completados.
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-[#111815] dark:text-[#F1F5F2]">
                    Apropiación diagnóstica:
                  </span>{' '}
                  <span className="text-[#4A5550] dark:text-[#A7B5AD]">
                    Nivel conceptual medido en los 4 ejes respecto al umbral ({activeThreshold}%).
                  </span>
                </div>
              </div>

              {/* Badges Showcase */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-[#111815] dark:text-[#F1F5F2]">
                  Colección de insignias formativas (priorizan comprensión y participación)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {SENA_BADGES.map((badge) => {
                    const earned = activeEarnedBadges.has(badge.id);
                    return (
                      <div
                        key={badge.id}
                        className={`p-3.5 rounded-lg border flex items-start gap-3 transition-colors ${
                          earned
                            ? 'bg-[var(--sena-soft)] border-[var(--sena-soft-border)]'
                            : 'bg-[#F7F8F7] dark:bg-[#17231C] border-[#E2E6E3] dark:border-[#24342B] opacity-70'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            earned
                              ? 'bg-[var(--sena-primary)] text-[var(--sena-primary-fg)]'
                              : 'bg-[#E2E6E3] dark:bg-[#24342B] text-[#6B7670] dark:text-[#87968E]'
                          }`}
                        >
                          <Medal className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-bold text-[#111815] dark:text-[#F1F5F2] truncate">
                              {badge.title}
                            </p>
                            {earned && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#1B6B00] dark:text-[#4ED10A] shrink-0" />
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#4A5550] dark:text-[#A7B5AD] leading-snug">
                            {earned ? badge.description : `Criterio: ${badge.criteria}`}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {submittedRecord ? (
            <div className="space-y-6">
              {/* Separated Academic vs Gamified Attempt Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Academic Result Card */}
                <div className="lg:col-span-7 bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 sm:p-7 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#E2E6E3] dark:border-[#24342B]">
                    <div>
                      <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                        Resultado Académico Oficial · Ficha {submittedRecord.ficha}
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-bold text-[#111815] dark:text-[#F1F5F2]">
                        {submittedRecord.apprenticeName}
                      </h2>
                      <p className="mt-1 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                        {submittedRecord.program} · Documento {submittedRecord.documentId}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-[#6B7670] dark:text-[#87968E]">
                        Apropiación diagnóstica
                      </p>
                      <p className="font-mono text-3xl font-bold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                        {submittedRecord.percentage}%
                      </p>
                      <p
                        className={`text-xs font-semibold ${
                          submittedRecord.percentage >=
                          (thresholdByFicha[submittedRecord.ficha] ?? activeThreshold)
                            ? 'text-[#1B6B00] dark:text-[#4ED10A]'
                            : 'text-[#B45309] dark:text-[#FBBF24]'
                        }`}
                      >
                        {submittedRecord.score}/{submittedRecord.totalQuestions} aciertos ·{' '}
                        {submittedRecord.percentage >=
                        (thresholdByFicha[submittedRecord.ficha] ?? activeThreshold)
                          ? `Apropiación lograda (umbral ${thresholdByFicha[submittedRecord.ficha] ?? activeThreshold}%)`
                          : `Requiere refuerzo (umbral ${thresholdByFicha[submittedRecord.ficha] ?? activeThreshold}%)`}
                      </p>
                    </div>
                  </div>

                  {/* Per-Axis Breakdown */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {(Object.keys(AXIS_LABELS) as CompetencyAxis[]).map((ax) => {
                      const stat = submittedRecord.axisBreakdown[ax];
                      return (
                        <div
                          key={ax}
                          className="p-3.5 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B]"
                        >
                          <p className="text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD]">
                            {AXIS_LABELS[ax]}
                          </p>
                          <div className="mt-1.5 flex items-baseline justify-between">
                            <span className="font-mono text-lg font-bold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                              {stat.percentage}%
                            </span>
                            <span className="text-xs text-[#6B7670] dark:text-[#87968E] font-mono tabular-nums">
                              {stat.correct}/{stat.total} aciertos
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Gamification Achievement Card */}
                <div className="lg:col-span-5 bg-white dark:bg-[#111A15] border border-[var(--sena-soft-border)] rounded-xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={SENA_LOGO_DATA_URI}
                          alt="SENA"
                          className="w-7 h-7 object-contain"
                        />
                        <div>
                          <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                            Reconocimiento Gamificado
                          </p>
                          <h3 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                            Avance de motivación
                          </h3>
                        </div>
                      </div>
                      <ShieldCheck className="w-5 h-5 text-[var(--sena-accent-text)]" />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-lg bg-[var(--sena-soft)] border border-[var(--sena-soft-border)]">
                        <p className="text-[11px] font-medium text-[#4A5550] dark:text-[#A7B5AD]">
                          Puntos del intento
                        </p>
                        <p className="mt-1 font-mono text-2xl font-bold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                          +{submittedRecord.puntosGamificados ?? 0}
                        </p>
                        <p className="text-[11px] text-[#6B7670] dark:text-[#87968E] font-mono">
                          Base + aciertos + racha
                        </p>
                      </div>

                      <div className="p-3.5 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B]">
                        <p className="text-[11px] font-medium text-[#4A5550] dark:text-[#A7B5AD]">
                          Racha máxima
                        </p>
                        <p className="mt-1 font-mono text-2xl font-bold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                          x{submittedRecord.rachaMaxima ?? 0}
                        </p>
                        <p className="text-[11px] text-[#6B7670] dark:text-[#87968E] font-mono">
                          Bono: +{submittedRecord.bonoRacha ?? 0} pts
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-[#111815] dark:text-[#F1F5F2] mb-2">
                        Insignias validadas en este envío
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {(submittedRecord.insignias || []).map((badgeId) => {
                          const def = SENA_BADGES.find((b) => b.id === badgeId);
                          return (
                            <span
                              key={badgeId}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md bg-[var(--sena-soft)] border border-[var(--sena-soft-border)] text-[var(--sena-accent-text)]"
                            >
                              <Medal className="w-3.5 h-3.5" />
                              {def ? def.title : badgeId}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-[#6B7670] dark:text-[#87968E] pt-3 border-t border-[#E2E6E3] dark:border-[#24342B]">
                    Los puntos y rachas están protegidos por reglas de seguridad en Firestore y no
                    modifican la nota académica por eje.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleResetQuiz}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#111815] dark:text-[#F1F5F2] bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] hover:bg-[#F7F8F7] dark:hover:bg-[#1D2C23] rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {apprenticeSession
                    ? 'Realizar nuevo intento diagnóstico'
                    : 'Registrar otro aprendiz ficticio'}
                </button>
                {isVerifiedInstructor && (
                  <button
                    type="button"
                    onClick={() => setMode('instructor')}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg cursor-pointer transition-colors"
                  >
                    Ver impacto en Analítica de Cohorte
                  </button>
                )}
              </div>

              {/* Detailed Pedagogical Answer Review */}
              <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6">
                <h3 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                  Retroalimentación pedagógica y fuente normativa
                </h3>
                <p className="mt-1 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                  Revisa la justificación de cada situación contextualizada en el SENA.
                </p>
                <div className="mt-4 divide-y divide-[#E2E6E3] dark:divide-[#24342B]">
                  {DIAGNOSTIC_QUESTIONS.map((q, idx) => {
                    const userChoice = answers[q.id];
                    const isCorrect = userChoice === q.correctIndex;
                    return (
                      <div key={q.id} className="py-4 first:pt-0 last:pb-0">
                        <div className="flex items-start gap-3">
                          {isCorrect ? (
                            <CheckCircle2 className="w-5 h-5 text-[#1B6B00] dark:text-[#4ED10A] shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-5 h-5 text-[#B91C1C] dark:text-[#F87171] shrink-0 mt-0.5" />
                          )}
                          <div className="flex-1">
                            <p className="text-xs text-[#6B7670] dark:text-[#87968E]">
                              Situación {idx + 1} · {AXIS_LABELS[q.axis]} · {q.reference}
                            </p>
                            <p className="mt-1 text-sm font-semibold text-[#111815] dark:text-[#F1F5F2]">
                              {q.prompt}
                            </p>
                            <p className="mt-1.5 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                              Tu respuesta:{' '}
                              <span
                                className={
                                  isCorrect
                                    ? 'font-semibold text-[#1B6B00] dark:text-[#4ED10A]'
                                    : 'font-semibold text-[#B91C1C] dark:text-[#F87171]'
                                }
                              >
                                {q.options[userChoice]}
                              </span>
                            </p>
                            {!isCorrect && (
                              <p className="mt-1 text-xs text-[#1B6B00] dark:text-[#4ED10A]">
                                Respuesta fundamentada:{' '}
                                <span className="font-semibold">
                                  {q.options[q.correctIndex]}
                                </span>
                              </p>
                            )}
                            <p className="mt-2 text-xs text-[#4A5550] dark:text-[#A7B5AD] bg-[#F7F8F7] dark:bg-[#17231C] p-3 rounded-lg border border-[#E2E6E3] dark:border-[#24342B]">
                              {q.explanation}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitQuiz} className="space-y-6">
              {/* Apprentice Identification Card */}
              <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 transition-colors duration-300 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E2E6E3] dark:border-[#24342B]">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                      {apprenticeSession
                        ? '1. Aprendiz verificado (identidad bloqueada por ficha)'
                        : '1. Prueba diagnóstica en ficha propia (modo instructor)'}
                    </h2>
                    <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                      Situaciones de comprensión y aplicación basadas en el Acuerdo 009 de 2024 y
                      la Ley 119 de 1994.
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#4A5550] dark:text-[#A7B5AD] tabular-nums">
                    Progreso: {answeredCount}/{DIAGNOSTIC_QUESTIONS.length} ({progressPct}%)
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="h-2 w-full bg-[#F0F2F0] dark:bg-[#1D2C23] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[var(--sena-primary)] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                {apprenticeSession && !apprenticeSession.evaluacionAbierta && (
                  <div className="p-3.5 rounded-lg bg-[#FFFBEB] dark:bg-[#2A2010] border border-[#D97706]/35 text-xs text-[#92400E] dark:text-[#FCD34D]">
                    El instructor cerró temporalmente el envío de nuevas evaluaciones para la ficha{' '}
                    {apprenticeSession.fichaCodigo}.
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label
                      htmlFor="eval-name"
                      className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                    >
                      Nombre ficticio
                    </label>
                    <input
                      id="eval-name"
                      type="text"
                      required
                      readOnly={Boolean(apprenticeSession)}
                      value={apprenticeName}
                      onChange={(e) => setApprenticeName(e.target.value)}
                      placeholder="Ej. Aprendiz Prueba 05"
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] placeholder:text-[#6B7670] dark:placeholder:text-[#87968E] focus:outline-none focus:border-[var(--sena-primary)] read-only:opacity-80"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="eval-doc"
                      className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                    >
                      Documento ficticio
                    </label>
                    <input
                      id="eval-doc"
                      type="text"
                      readOnly={Boolean(apprenticeSession)}
                      value={documentId}
                      onChange={(e) => setDocumentId(e.target.value)}
                      placeholder="Ej. 900100105"
                      className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] placeholder:text-[#6B7670] dark:placeholder:text-[#87968E] focus:outline-none focus:border-[var(--sena-primary)] read-only:opacity-80"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="eval-ficha"
                      className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                    >
                      Número de ficha
                    </label>
                    {!apprenticeSession && isVerifiedInstructor && fichas.length > 0 ? (
                      <select
                        id="eval-ficha"
                        value={ficha}
                        onChange={(e) => {
                          const code = e.target.value;
                          setFicha(code);
                          const found = fichas.find((f) => f.codigoFicha === code);
                          if (found) setProgram(found.nombrePrograma);
                        }}
                        className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
                      >
                        {fichas.map((f) => (
                          <option key={f.codigoFicha} value={f.codigoFicha}>
                            {f.codigoFicha} · {f.nombrePrograma}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id="eval-ficha"
                        type="text"
                        required
                        readOnly={Boolean(apprenticeSession)}
                        value={ficha}
                        onChange={(e) => setFicha(e.target.value)}
                        placeholder="Ej. 2894512"
                        className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] placeholder:text-[#6B7670] dark:placeholder:text-[#87968E] focus:outline-none focus:border-[var(--sena-primary)] read-only:opacity-80"
                      />
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="eval-program"
                      className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                    >
                      Programa de formación
                    </label>
                    <input
                      id="eval-program"
                      type="text"
                      readOnly={Boolean(apprenticeSession)}
                      value={program}
                      onChange={(e) => setProgram(e.target.value)}
                      placeholder="Ej. Análisis y Desarrollo de Software"
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] placeholder:text-[#6B7670] dark:placeholder:text-[#87968E] focus:outline-none focus:border-[var(--sena-primary)] read-only:opacity-80"
                    />
                  </div>
                </div>
              </div>

              {/* 10 Pedagogical Questions */}
              <div className="space-y-4">
                {DIAGNOSTIC_QUESTIONS.map((q, qIdx) => {
                  const chosen = answers[q.id];
                  return (
                    <fieldset
                      key={q.id}
                      className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 transition-colors duration-300"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-[var(--sena-accent-text)] tabular-nums">
                            {String(qIdx + 1).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{AXIS_LABELS[q.axis]}</span>
                        </div>
                        <span className="text-[11px] text-[#6B7670] dark:text-[#87968E]">
                          {q.reference}
                        </span>
                      </div>
                      <legend className="mt-2 text-base font-semibold text-[#111815] dark:text-[#F1F5F2] leading-snug">
                        {q.prompt}
                      </legend>

                      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {q.options.map((optText, optIdx) => {
                          const isSelected = chosen === optIdx;
                          return (
                            <label
                              key={optText}
                              className={`flex items-start gap-3 p-3.5 rounded-lg border text-sm cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[var(--sena-soft)] border-[var(--sena-primary)] text-[#111815] dark:text-[#F1F5F2]'
                                  : 'bg-[#F7F8F7] dark:bg-[#17231C] border-[#E2E6E3] dark:border-[#24342B] text-[#111815] dark:text-[#F1F5F2] hover:bg-white dark:hover:bg-[#1D2C23]'
                              }`}
                            >
                              <input
                                type="radio"
                                name={q.id}
                                checked={isSelected}
                                onChange={() => handleSelectAnswer(q.id, optIdx)}
                                className="mt-0.5 accent-[var(--sena-primary)]"
                              />
                              <span className="leading-snug">{optText}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  );
                })}
              </div>

              {submitError && (
                <div className="p-4 rounded-lg bg-[#FEF2F2] dark:bg-[#2F1517] border border-[#B91C1C]/35 dark:border-[#F87171]/40 text-sm text-[#B91C1C] dark:text-[#F87171]">
                  {submitError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-5 transition-colors duration-300">
                <p className="text-sm text-[#4A5550] dark:text-[#A7B5AD]">
                  Al enviar, el diagnóstico se calificará de forma verificable en la ficha{' '}
                  <span className="font-mono font-semibold text-[#111815] dark:text-[#F1F5F2]">
                    {ficha}
                  </span>{' '}
                  y actualizará tu historial y logros.
                </p>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    Boolean(apprenticeSession && !apprenticeSession.evaluacionAbierta)
                  }
                  className="px-6 py-2.5 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? 'Calificando y guardando...'
                    : 'Enviar y guardar en Firestore'}
                </button>
              </div>
            </form>
          )}

          {/* Configurable Ranking by Ficha (Apprentice View) */}
          {rankingTargetFicha && (
            <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E2E6E3] dark:border-[#24342B] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                    Tablero motivacional · Ficha {rankingTargetFicha}
                  </h2>
                  <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                    Configuración actual del instructor: {RANKING_MODE_LABELS[rankingTargetMode]}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadRankingBoard()}
                  disabled={loadingRanking}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#D4DAD6] dark:border-[#24342B] rounded-lg cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loadingRanking ? 'animate-spin' : ''}`}
                  />
                  Actualizar tablero
                </button>
              </div>

              {rankingTargetMode === 'oculto' ? (
                <div className="p-6 flex items-start gap-3 text-sm text-[#4A5550] dark:text-[#A7B5AD]">
                  <EyeOff className="w-5 h-5 text-[var(--sena-accent-text)] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#111815] dark:text-[#F1F5F2]">
                      Ranking comparativo oculto por el instructor
                    </p>
                    <p className="mt-1 text-xs">
                      Para priorizar el aprendizaje personal sobre la competencia, esta ficha muestra
                      únicamente tus puntos ({apprenticeSession?.puntosTotales ?? 0} pts), tu mejor
                      racha (x{apprenticeSession?.mejorRacha ?? 0}) y tus insignias obtenidas.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-[#E2E6E3] dark:divide-[#24342B]">
                  {rankingBoard && rankingBoard.entries.length > 0 ? (
                    rankingBoard.entries.map((entry, idx) => {
                      const isSelf = firebaseUser?.uid === entry.uid;
                      return (
                        <div
                          key={`${entry.uid}-${idx}`}
                          className={`px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm ${
                            isSelf ? 'bg-[var(--sena-soft)]' : ''
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-7 h-7 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] flex items-center justify-center font-mono text-xs font-bold text-[#111815] dark:text-[#F1F5F2]">
                              #{idx + 1}
                            </span>
                            <div>
                              <p className="font-semibold text-[#111815] dark:text-[#F1F5F2]">
                                {entry.aliasPublico}{' '}
                                {isSelf && (
                                  <span className="text-xs font-semibold text-[var(--sena-accent-text)]">
                                    (Tú)
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-[#6B7670] dark:text-[#87968E] font-mono">
                                Racha máx. x{entry.mejorRacha} · {entry.insignias.length} insignias
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-sm font-bold text-[var(--sena-accent-text)] tabular-nums">
                            {entry.puntosTotales} pts
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-6 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                      Aún no hay participaciones registradas en el tablero de la ficha{' '}
                      {rankingTargetFicha}.
                    </div>
                  )}

                  {rankingTargetMode === 'solo_top3' &&
                    rankingBoard?.myRank &&
                    rankingBoard.myRank > 3 &&
                    rankingBoard.myEntry && (
                      <div className="px-6 py-3 bg-[#F7F8F7] dark:bg-[#17231C] flex items-center justify-between text-xs">
                        <span className="text-[#4A5550] dark:text-[#A7B5AD]">
                          Tu posición actual en la ficha: <strong>#{rankingBoard.myRank}</strong> de{' '}
                          {rankingBoard.totalParticipants}
                        </span>
                        <span className="font-mono font-bold text-[#111815] dark:text-[#F1F5F2]">
                          {rankingBoard.myEntry.puntosTotales} pts
                        </span>
                      </div>
                    )}
                </div>
              )}
            </div>
          )}

          {/* Apprentice Own Evaluation History */}
          {apprenticeSession && (
            <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E2E6E3] dark:border-[#24342B] flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                    Tu historial personal en Firestore
                  </h2>
                  <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                    Solo tú e instructores de tu ficha pueden consultar tus intentos registrados.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRefreshCloud}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#D4DAD6] dark:border-[#24342B] rounded-lg cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  Actualizar
                </button>
              </div>

              {records.length === 0 ? (
                <div className="p-6 text-sm text-[#4A5550] dark:text-[#A7B5AD]">
                  Aún no has enviado evaluaciones diagnósticas en la ficha{' '}
                  {apprenticeSession.fichaCodigo}.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E6E3] dark:divide-[#24342B]">
                  {records.map((rec) => (
                    <div
                      key={rec.id}
                      className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[#111815] dark:text-[#F1F5F2]">
                          Ficha {rec.ficha} · {rec.score}/{rec.totalQuestions} aciertos
                        </p>
                        <p className="text-xs text-[#6B7670] dark:text-[#87968E]">
                          {new Date(rec.createdAt).toLocaleString('es-CO')} ·{' '}
                          {rec.puntosGamificados ?? 0} pts · Racha x{rec.rachaMaxima ?? 0}
                        </p>
                      </div>
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          rec.percentage >= (thresholdByFicha[rec.ficha] ?? activeThreshold)
                            ? 'text-[#1B6B00] dark:text-[#4ED10A]'
                            : 'text-[#B91C1C] dark:text-[#F87171]'
                        }`}
                      >
                        {rec.percentage}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Apprentice Own Traceability Activity */}
          {apprenticeSession && (
            <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E2E6E3] dark:border-[#24342B] flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                    Tu trazabilidad de módulos en la ficha {apprenticeSession.fichaCodigo}
                  </h2>
                  <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                    Registro automático de tu recorrido por Identidad, Reglamento, Evaluación y
                    Sala en Vivo.
                  </p>
                </div>
                <span className="font-mono text-xs text-[#6B7670] dark:text-[#87968E] tabular-nums">
                  {apprenticeTraceability.length} eventos
                </span>
              </div>

              {apprenticeTraceability.length === 0 ? (
                <div className="p-6 text-sm text-[#4A5550] dark:text-[#A7B5AD]">
                  Aún no hay eventos registrados en tu sesión actual.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E6E3] dark:divide-[#24342B]">
                  {apprenticeTraceability.slice(0, 12).map((evt) => (
                    <div
                      key={evt.id}
                      className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <span className="text-[#111815] dark:text-[#F1F5F2] font-medium">
                        {evt.detalle}
                      </span>
                      <span className="font-mono text-[#6B7670] dark:text-[#87968E] tabular-nums">
                        {new Date(evt.createdAt).toLocaleString('es-CO')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mode 2: Instructor Cohort Analytics */}
      {firebaseUser && isVerifiedInstructor && mode === 'instructor' && (
        <div className="space-y-8">
          {cloudSyncError && (
            <div className="p-4 rounded-xl bg-[#FEF2F2] dark:bg-[#2F1517] border border-[#B91C1C]/35 dark:border-[#F87171]/40 text-sm text-[#B91C1C] dark:text-[#F87171]">
              {cloudSyncError}
            </div>
          )}

          {/* Filter & Action Toolbar */}
          <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors duration-300">
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="ficha-filter"
                className="text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD]"
              >
                Filtrar por ficha:
              </label>
              <select
                id="ficha-filter"
                value={selectedFicha}
                onChange={(e) => onChangeFicha(e.target.value)}
                className="px-3 py-2 text-sm font-mono bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
              >
                <option value="todas">Todas las fichas</option>
                {(analytics?.fichas ?? []).map((f) => (
                  <option key={f} value={f}>
                    Ficha {f}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-4 h-4 text-[#6B7670] dark:text-[#87968E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar aprendiz o documento..."
                  className="pl-9 pr-3 py-2 text-sm bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] placeholder:text-[#6B7670] dark:placeholder:text-[#87968E] focus:outline-none focus:border-[var(--sena-primary)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onRefreshCloud}
                disabled={loading}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#111815] dark:text-[#F1F5F2] bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] hover:bg-[#F7F8F7] dark:hover:bg-[#1D2C23] rounded-lg disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Sincronizar Firestore
              </button>
              {records.length === 0 && (
                <button
                  type="button"
                  onClick={onSeedDummyData}
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[var(--sena-accent-text)] bg-[var(--sena-soft)] border border-[var(--sena-soft-border)] rounded-lg disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Database className="w-4 h-4" />
                  Cargar datos ficticios
                </button>
              )}
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredRecords.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#111815] dark:text-[#F1F5F2] bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] hover:bg-[#F7F8F7] dark:hover:bg-[#1D2C23] rounded-lg disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                Exportar CSV de cohorte
              </button>
            </div>
          </div>

          {/* 4-Column KPI Strip (Explicit Separation of Academic & Gamified) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E2E6E3] dark:border-[#24342B] bg-white dark:bg-[#111A15] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E2E6E3] dark:divide-[#24342B] transition-colors duration-300">
            <div className="p-5">
              <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">Evaluaciones enviadas</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                {analytics?.totalApprentices ?? 0}
              </p>
              <p className="mt-1 text-xs text-[#6B7670] dark:text-[#87968E]">
                {selectedFicha === 'todas'
                  ? 'Consolidado en Firestore'
                  : `Cohorte Ficha ${selectedFicha}`}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">Promedio académico</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                {analytics?.averagePercentage ?? 0}%
              </p>
              <p className="mt-1 text-xs text-[#6B7670] dark:text-[#87968E]">
                Nivel de apropiación diagnóstica (Acuerdo 009 de 2024)
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                Sobre umbral diagnóstico (≥{activeThreshold}%)
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-[var(--sena-accent-text)] tabular-nums">
                {analytics?.passRatePercentage ?? 0}%
              </p>
              <p className="mt-1 text-xs text-[#6B7670] dark:text-[#87968E]">
                Indicador configurable de apropiación
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                Promedio gamificado (juego)
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                {averageGamifiedPoints} pts
              </p>
              <p className="mt-1 text-xs text-[#6B7670] dark:text-[#87968E]">
                Participación motivacional independiente
              </p>
            </div>
          </div>

          {/* Instructor Ranking & Threshold Configuration + Live Preview */}
          {activeRankingFichaObj && (
            <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E2E6E3] dark:border-[#24342B]">
                <div>
                  <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                    Configuración de Gamificación y Apropiación · Ficha {activeRankingFichaObj.codigoFicha}
                  </p>
                  <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                    Visibilidad del ranking y umbral diagnóstico
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="eval-threshold-select"
                      className="text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD]"
                    >
                      Umbral:
                    </label>
                    <select
                      id="eval-threshold-select"
                      aria-label="Configurar umbral de apropiación diagnóstica"
                      disabled={updatingThreshold}
                      value={activeRankingFichaObj.umbralApropiacion ?? 70}
                      onChange={(e) =>
                        void handleInstructorChangeThreshold(Number(e.target.value))
                      }
                      className="px-3 py-2 text-xs font-mono font-semibold bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
                    >
                      {[50, 60, 65, 70, 75, 80, 85, 90, 95].map((pctVal) => (
                        <option key={pctVal} value={pctVal}>
                          {pctVal}%
                        </option>
                      ))}
                    </select>
                  </div>

                  <select
                    aria-label="Configurar visibilidad del ranking"
                    disabled={updatingRankingMode}
                    value={activeRankingFichaObj.rankingMode}
                    onChange={(e) =>
                      void handleInstructorChangeRankingMode(
                        e.target.value as FichaRecord['rankingMode']
                      )
                    }
                    className="px-3 py-2 text-xs font-semibold bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
                  >
                    <option value="completo">Ranking completo por ficha</option>
                    <option value="solo_top3">Solo Top 3 visible</option>
                    <option value="oculto">Ranking oculto (solo progreso propio)</option>
                  </select>
                </div>
              </div>

              {rankingBoard && rankingBoard.entries.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {rankingBoard.entries.slice(0, 6).map((entry, idx) => (
                    <div
                      key={`${entry.uid}-${idx}`}
                      className="p-3.5 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#111815] dark:text-[#F1F5F2] truncate">
                          #{idx + 1} · {entry.aliasPublico}
                        </p>
                        <p className="text-[11px] text-[#6B7670] dark:text-[#87968E] font-mono">
                          Racha x{entry.mejorRacha} · {entry.insignias.length} insignias
                        </p>
                      </div>
                      <span className="font-mono text-xs font-bold text-[var(--sena-accent-text)] shrink-0">
                        {entry.puntosTotales} pts
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                  Cambia la visibilidad arriba o espera a que los aprendices envíen su evaluación
                  para sincronizar el tablero de esta ficha.
                </p>
              )}
            </div>
          )}

          {/* Mastery by Axis & Pedagogical Plan */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-6 bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 transition-colors duration-300">
              <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                Nivel de apropiación diagnóstica por eje temático
              </h2>
              <p className="mt-1 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                Identifica en qué componente del proceso de inducción existen brechas conceptuales.
              </p>

              <div className="mt-6 space-y-5">
                {(Object.keys(AXIS_LABELS) as CompetencyAxis[]).map((axis) => {
                  const pct = analytics?.axisAverages[axis] ?? 0;
                  const statusLabel =
                    pct >= 80
                      ? 'Consolidado'
                      : pct >= 65
                        ? 'En progreso'
                        : 'Brecha prioritaria';
                  const barColor =
                    pct >= 80
                      ? 'bg-[#1B6B00] dark:bg-[#4ED10A]'
                      : pct >= 65
                        ? 'bg-[#B45309] dark:bg-[#FC7323]'
                        : 'bg-[#B91C1C] dark:bg-[#F87171]';

                  return (
                    <div key={axis}>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-[#111815] dark:text-[#F1F5F2]">
                          {AXIS_LABELS[axis]}
                        </span>
                        <span className="font-mono text-[#4A5550] dark:text-[#A7B5AD] tabular-nums">
                          {pct}% · {statusLabel}
                        </span>
                      </div>
                      <div className="h-2.5 w-full bg-[#F0F2F0] dark:bg-[#1D2C23] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 transition-colors duration-300">
              <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                Acciones para mejorar la inducción
              </h2>
              <p className="mt-1 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                Recomendaciones priorizadas automáticamente según el rendimiento académico de la
                ficha.
              </p>

              <div className="mt-5 space-y-3">
                {(analytics?.pedagogicalRecommendations ?? []).map((rec) => (
                  <div
                    key={rec.axis}
                    className="p-4 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] transition-colors duration-300"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#111815] dark:text-[#F1F5F2]">
                        {rec.title}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          rec.priority === 'Alta'
                            ? 'text-[#B91C1C] dark:text-[#F87171]'
                            : rec.priority === 'Media'
                              ? 'text-[#B45309] dark:text-[#FC7323]'
                              : 'text-[#1B6B00] dark:text-[#4ED10A]'
                        }`}
                      >
                        Prioridad {rec.priority}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed">
                      {rec.action}
                    </p>
                    {rec.priority !== 'Consolidado' && (
                      <button
                        type="button"
                        onClick={() => onLaunchTopicLive(rec.axis)}
                        className="mt-2.5 text-xs font-semibold text-[var(--sena-accent-text)] hover:underline cursor-pointer"
                      >
                        Abrir cápsula de sensibilización en Sala en Vivo →
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Apprentice Table (Academic % Separated from Gamification) */}
          <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl overflow-hidden transition-colors duration-300">
            <div className="px-6 py-4 border-b border-[#E2E6E3] dark:border-[#24342B] flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                Registro individual en Firestore (datos ficticios)
              </h2>
              <span className="font-mono text-xs text-[#4A5550] dark:text-[#A7B5AD] tabular-nums">
                {filteredRecords.length} registros
              </span>
            </div>

            {loading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="h-10 bg-[#F0F2F0] dark:bg-[#17231C] rounded animate-pulse"
                  />
                ))}
              </div>
            ) : filteredRecords.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-[#111815] dark:text-[#F1F5F2]">
                  No hay evaluaciones registradas para los filtros actuales.
                </p>
                <button
                  type="button"
                  onClick={() => setMode('aprendiz')}
                  className="mt-3 px-4 py-2 text-xs font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] rounded-lg cursor-pointer"
                >
                  Registrar primera evaluación
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E6E3] dark:border-[#24342B] bg-[#F7F8F7] dark:bg-[#17231C] text-xs font-semibold text-[#4A5550] dark:text-[#A7B5AD]">
                      <th className="py-3 px-4">Aprendiz</th>
                      <th className="py-3 px-4">Ficha</th>
                      <th className="py-3 px-4 text-right">Identidad</th>
                      <th className="py-3 px-4 text-right">Derechos</th>
                      <th className="py-3 px-4 text-right">Deberes</th>
                      <th className="py-3 px-4 text-right">Deb. Proc.</th>
                      <th className="py-3 px-4 text-right">Académico</th>
                      <th className="py-3 px-4 text-right">Juego (Pts / Racha)</th>
                      <th className="py-3 px-4 text-right">Insignias</th>
                      <th className="py-3 px-4 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6E3] dark:divide-[#24342B] text-sm">
                    {filteredRecords.map((rec) => (
                      <tr
                        key={rec.id}
                        className="hover:bg-[#F7F8F7] dark:hover:bg-[#17231C] transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-[#111815] dark:text-[#F1F5F2]">
                            {rec.apprenticeName}
                          </div>
                          <div className="text-xs text-[#6B7670] dark:text-[#87968E] font-mono tabular-nums">
                            {rec.documentId} · {rec.program}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-[#4A5550] dark:text-[#A7B5AD] tabular-nums">
                          {rec.ficha}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-[#111815] dark:text-[#F1F5F2]">
                          {rec.axisBreakdown.identidad.percentage}%
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-[#111815] dark:text-[#F1F5F2]">
                          {rec.axisBreakdown.derechos.percentage}%
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-[#111815] dark:text-[#F1F5F2]">
                          {rec.axisBreakdown.deberes.percentage}%
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-[#111815] dark:text-[#F1F5F2]">
                          {rec.axisBreakdown.debido_proceso.percentage}%
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                          <span
                            className={
                              rec.percentage >=
                              (thresholdByFicha[rec.ficha] ?? activeThreshold)
                                ? 'text-[#1B6B00] dark:text-[#4ED10A]'
                                : 'text-[#B91C1C] dark:text-[#F87171]'
                            }
                          >
                            {rec.percentage}%
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs text-[#4A5550] dark:text-[#A7B5AD] tabular-nums">
                          {rec.puntosGamificados ?? 0} pts · x{rec.rachaMaxima ?? 0}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs text-[#4A5550] dark:text-[#A7B5AD] tabular-nums">
                          {rec.insignias?.length ?? 0}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteRecord(rec.ficha, rec.id)}
                            title="Eliminar registro"
                            className="p-1.5 text-[#6B7670] dark:text-[#87968E] hover:text-[#B91C1C] dark:hover:text-[#F87171] rounded cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
