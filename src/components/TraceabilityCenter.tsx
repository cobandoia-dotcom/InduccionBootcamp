import type { User } from 'firebase/auth';
import {
  Activity,
  CheckCircle2,
  Clock,
  Database,
  Download,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_APPROPRIATION_THRESHOLD } from '../data/senaContent';
import { buildCsvDocument, formatCsvDateTime } from '../lib/csv';
import {
  fetchFichaApprentices,
  fetchFichaEvaluations,
  fetchFichaTraceability,
  seedDummyTraceabilityForFicha,
} from '../services/firestoreService';
import type {
  ApprenticeMemberRecord,
  EvaluationRecord,
  FichaRecord,
  TraceabilityEventRecord,
  TraceabilityEventType,
} from '../types/app';

interface TraceabilityCenterProps {
  firebaseUser: User;
  fichas: FichaRecord[];
  selectedFicha: string;
  onSelectFicha: (ficha: string) => void;
}

type ProgressStatusFilter = 'todos' | 'consolidado' | 'en_progreso' | 'inicial';

const EVENT_TYPE_META: Record<
  TraceabilityEventType,
  { label: string; shortLabel: string; accentClass: string }
> = {
  ingreso_plataforma: {
    label: 'Ingreso a la plataforma',
    shortLabel: 'Ingreso',
    accentClass:
      'bg-[#F0F2F0] dark:bg-[#17231C] text-[#111815] dark:text-[#F1F5F2] border-[#D4DAD6] dark:border-[#24342B]',
  },
  modulo_identidad: {
    label: 'Identidad SENA',
    shortLabel: 'Identidad',
    accentClass:
      'bg-[var(--sena-soft)] text-[var(--sena-accent-text)] border-[var(--sena-soft-border)]',
  },
  caso_reglamento: {
    label: 'Simulador de Reglamento',
    shortLabel: 'Reglamento',
    accentClass:
      'bg-[#FFFBEB] dark:bg-[#2A2010] text-[#92400E] dark:text-[#FCD34D] border-[#D97706]/35',
  },
  evaluacion_completada: {
    label: 'Evaluación diagnóstica',
    shortLabel: 'Evaluación',
    accentClass:
      'bg-[#EEF5EB] dark:bg-[#142D16] text-[#1B6B00] dark:text-[#4ED10A] border-[#1B6B00]/35 dark:border-[#4ED10A]/35',
  },
  participacion_sala: {
    label: 'Sala en Vivo',
    shortLabel: 'Sala en Vivo',
    accentClass:
      'bg-[#EFF6FF] dark:bg-[#132436] text-[#1D4ED8] dark:text-[#60A5FA] border-[#1D4ED8]/30 dark:border-[#60A5FA]/30',
  },
  video_abierto: {
    label: 'Video abierto (apertura)',
    shortLabel: 'Video abierto',
    accentClass:
      'bg-[#F0F2F0] dark:bg-[#17231C] text-[#4A5550] dark:text-[#A7B5AD] border-[#D4DAD6] dark:border-[#24342B]',
  },
  video_visto: {
    label: 'Video visto (visualización efectiva)',
    shortLabel: 'Video visto',
    accentClass:
      'bg-[#EEF5EB] dark:bg-[#142D16] text-[#1B6B00] dark:text-[#4ED10A] border-[#1B6B00]/35 dark:border-[#4ED10A]/35',
  },
};

interface ApprenticeProgressRow {
  key: string;
  documentId: string;
  nombreAprendiz: string;
  hasIngreso: boolean;
  hasIdentidad: boolean;
  hasReglamento: boolean;
  hasEvaluacion: boolean;
  hasSala: boolean;
  hasVideo: boolean;
  bestEval: EvaluationRecord | null;
  totalEvents: number;
  milestonesCompleted: number;
  status: 'consolidado' | 'en_progreso' | 'inicial';
  lastActivityAt: string;
}

export function TraceabilityCenter({
  firebaseUser,
  fichas,
  selectedFicha,
  onSelectFicha,
}: TraceabilityCenterProps) {
  const initialFicha =
    selectedFicha !== 'todas' && fichas.some((f) => f.codigoFicha === selectedFicha)
      ? selectedFicha
      : fichas[0]?.codigoFicha || '';

  const [activeFicha, setActiveFicha] = useState<string>(initialFicha);
  const [events, setEvents] = useState<TraceabilityEventRecord[]>([]);
  const [apprentices, setApprentices] = useState<ApprenticeMemberRecord[]>([]);
  const [evaluations, setEvaluations] = useState<EvaluationRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [seeding, setSeeding] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [eventFilter, setEventFilter] = useState<'todos' | TraceabilityEventType>('todos');
  const [statusFilter, setStatusFilter] = useState<ProgressStatusFilter>('todos');
  const [selectedApprenticeKey, setSelectedApprenticeKey] = useState<string | null>(null);

  useEffect(() => {
    if (selectedFicha !== 'todas' && fichas.some((f) => f.codigoFicha === selectedFicha)) {
      setActiveFicha(selectedFicha);
    } else if (!fichas.some((f) => f.codigoFicha === activeFicha)) {
      setActiveFicha(fichas[0]?.codigoFicha || '');
    }
  }, [selectedFicha, fichas, activeFicha]);

  const currentFichaObj = useMemo(
    () => fichas.find((f) => f.codigoFicha === activeFicha) ?? null,
    [fichas, activeFicha]
  );

  const currentThreshold =
    currentFichaObj?.umbralApropiacion ?? DEFAULT_APPROPRIATION_THRESHOLD;

  const loadTraceabilityForFicha = useCallback(
    async (fichaCode: string) => {
      if (!fichaCode) {
        setEvents([]);
        setApprentices([]);
        setEvaluations([]);
        return;
      }
      setLoading(true);
      setErrorMessage(null);
      try {
        const [fetchedEvents, fetchedApprentices, fetchedEvaluations] = await Promise.all([
          fetchFichaTraceability(firebaseUser, fichaCode),
          fetchFichaApprentices(firebaseUser, fichaCode),
          fetchFichaEvaluations(firebaseUser, fichaCode),
        ]);
        setEvents(fetchedEvents);
        setApprentices(fetchedApprentices);
        setEvaluations(fetchedEvaluations);
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'No se pudo cargar la trazabilidad de la ficha desde Firestore.'
        );
      } finally {
        setLoading(false);
      }
    },
    [firebaseUser]
  );

  useEffect(() => {
    setSelectedApprenticeKey(null);
    setFeedbackMessage(null);
    if (activeFicha) {
      void loadTraceabilityForFicha(activeFicha);
    }
  }, [activeFicha, loadTraceabilityForFicha]);

  const handleChangeFicha = (nextFicha: string) => {
    setActiveFicha(nextFicha);
    onSelectFicha(nextFicha);
  };

  const handleSeedDummyTraceability = async () => {
    if (!activeFicha) return;
    setSeeding(true);
    setErrorMessage(null);
    setFeedbackMessage(null);
    try {
      const inserted = await seedDummyTraceabilityForFicha(firebaseUser, activeFicha);
      await loadTraceabilityForFicha(activeFicha);
      setFeedbackMessage(
        inserted > 0
          ? `Se cargaron ${inserted} eventos ficticios de trazabilidad en la ficha ${activeFicha}.`
          : `La ficha ${activeFicha} ya cuenta con los registros ficticios de demostración.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No se pudieron crear los eventos ficticios de trazabilidad.'
      );
    } finally {
      setSeeding(false);
    }
  };

  const progressMatrix = useMemo<ApprenticeProgressRow[]>(() => {
    const map = new Map<
      string,
      {
        key: string;
        documentId: string;
        nombreAprendiz: string;
        hasIngreso: boolean;
        hasIdentidad: boolean;
        hasReglamento: boolean;
        hasEvaluacion: boolean;
        hasSala: boolean;
        hasVideo: boolean;
        bestEval: EvaluationRecord | null;
        totalEvents: number;
        lastActivityAt: string;
      }
    >();

    const getKey = (docId: string, name: string, fallbackUid?: string) => {
      const cleanDoc = docId.trim().toUpperCase();
      if (cleanDoc.length >= 3) return `DOC:${cleanDoc}`;
      if (fallbackUid) return `UID:${fallbackUid}`;
      return `NAME:${name.trim().toUpperCase()}`;
    };

    const upsertBase = (
      key: string,
      docId: string,
      name: string,
      activityIso: string
    ) => {
      const existing = map.get(key);
      if (!existing) {
        const created = {
          key,
          documentId: docId || 'N/A',
          nombreAprendiz: name || 'Aprendiz SENA',
          hasIngreso: false,
          hasIdentidad: false,
          hasReglamento: false,
          hasEvaluacion: false,
          hasSala: false,
          hasVideo: false,
          bestEval: null as EvaluationRecord | null,
          totalEvents: 0,
          lastActivityAt: activityIso,
        };
        map.set(key, created);
        return created;
      }
      if (name && existing.nombreAprendiz === 'Aprendiz SENA') {
        existing.nombreAprendiz = name;
      }
      if (
        activityIso &&
        (!existing.lastActivityAt ||
          new Date(activityIso).getTime() > new Date(existing.lastActivityAt).getTime())
      ) {
        existing.lastActivityAt = activityIso;
      }
      return existing;
    };

    for (const member of apprentices) {
      const key = getKey(member.documentId, member.nombreCompleto, member.uid);
      const row = upsertBase(
        key,
        member.documentId,
        member.nombreCompleto,
        member.updatedAt || member.createdAt
      );
      row.hasIngreso = true;
    }

    for (const evt of events) {
      const key = getKey(evt.documentId, evt.nombreAprendiz, evt.uid);
      const row = upsertBase(key, evt.documentId, evt.nombreAprendiz, evt.createdAt);
      row.totalEvents += 1;
      if (evt.tipoEvento === 'ingreso_plataforma') row.hasIngreso = true;
      if (evt.tipoEvento === 'modulo_identidad') row.hasIdentidad = true;
      if (evt.tipoEvento === 'caso_reglamento') row.hasReglamento = true;
      if (evt.tipoEvento === 'evaluacion_completada') row.hasEvaluacion = true;
      if (evt.tipoEvento === 'participacion_sala') row.hasSala = true;
      if (evt.tipoEvento === 'video_visto' || evt.tipoEvento === 'video_abierto') {
        row.hasVideo = true;
      }
    }

    for (const ev of evaluations) {
      const key = getKey(ev.documentId, ev.apprenticeName);
      const row = upsertBase(key, ev.documentId, ev.apprenticeName, ev.createdAt);
      row.hasEvaluacion = true;
      if (!row.bestEval || ev.percentage > row.bestEval.percentage) {
        row.bestEval = ev;
      }
    }

    return Array.from(map.values())
      .map((row) => {
        const milestonesCompleted = [
          row.hasIngreso,
          row.hasIdentidad,
          row.hasReglamento,
          row.hasEvaluacion,
          row.hasSala,
        ].filter(Boolean).length;

        const status: ApprenticeProgressRow['status'] =
          milestonesCompleted >= 3
            ? 'consolidado'
            : milestonesCompleted >= 2
              ? 'en_progreso'
              : 'inicial';

        return {
          ...row,
          milestonesCompleted,
          status,
        };
      })
      .sort(
        (a, b) =>
          new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime()
      );
  }, [apprentices, events, evaluations]);

  const filteredMatrix = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return progressMatrix.filter((row) => {
      const matchesStatus = statusFilter === 'todos' || row.status === statusFilter;
      const matchesSearch =
        !q ||
        row.nombreAprendiz.toLowerCase().includes(q) ||
        row.documentId.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [progressMatrix, statusFilter, searchTerm]);

  const filteredEvents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return events.filter((evt) => {
      const evtKey =
        evt.documentId.trim().length >= 3
          ? `DOC:${evt.documentId.trim().toUpperCase()}`
          : evt.uid
            ? `UID:${evt.uid}`
            : `NAME:${evt.nombreAprendiz.trim().toUpperCase()}`;

      if (selectedApprenticeKey && evtKey !== selectedApprenticeKey) {
        return false;
      }
      if (eventFilter !== 'todos' && evt.tipoEvento !== eventFilter) {
        return false;
      }
      if (
        q &&
        !evt.nombreAprendiz.toLowerCase().includes(q) &&
        !evt.documentId.toLowerCase().includes(q) &&
        !evt.detalle.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [events, selectedApprenticeKey, eventFilter, searchTerm]);

  const selectedApprenticeSummary = useMemo(
    () => progressMatrix.find((row) => row.key === selectedApprenticeKey) ?? null,
    [progressMatrix, selectedApprenticeKey]
  );

  const kpiStats = useMemo(() => {
    const totalApprentices = progressMatrix.length;
    const withModules = progressMatrix.filter(
      (r) => r.hasIdentidad || r.hasReglamento || r.hasSala
    ).length;
    const withEvaluation = progressMatrix.filter((r) => r.hasEvaluacion).length;
    return {
      totalApprentices,
      totalEvents: events.length,
      withModules,
      withEvaluation,
    };
  }, [progressMatrix, events]);

  const handleExportExpandedCsv = () => {
    if (!activeFicha) return;
    const headers = [
      'Tipo Registro',
      'Fecha y Hora',
      'Ficha',
      'Programa',
      'Aprendiz',
      'Documento',
      'Categoria / Estado',
      'Detalle / Resultado Academico',
    ];

    const programName = currentFichaObj?.nombrePrograma || 'Formación SENA';

    const traceRows = filteredEvents.map((evt) => [
      'TRAZABILIDAD',
      formatCsvDateTime(evt.createdAt),
      evt.fichaCodigo,
      programName,
      evt.nombreAprendiz,
      evt.documentId,
      EVENT_TYPE_META[evt.tipoEvento]?.label || evt.tipoEvento,
      evt.detalle,
    ]);

    const evalRows = evaluations.map((ev) => [
      'EVALUACION_DIAGNOSTICA',
      formatCsvDateTime(ev.createdAt),
      ev.ficha,
      ev.program || programName,
      ev.apprenticeName,
      ev.documentId,
      ev.percentage >= currentThreshold
        ? `Apropiación lograda (umbral ${currentThreshold}%)`
        : `Refuerzo requerido (umbral ${currentThreshold}%)`,
      `Resultado academico: ${ev.score}/${ev.totalQuestions} (${ev.percentage}%)`,
    ]);

    const csv = buildCsvDocument(headers, [...traceRows, ...evalRows]);
    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trazabilidad-ficha-${activeFicha}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (fichas.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-8 text-center">
          <h1 className="font-display text-2xl font-bold text-[#111815] dark:text-[#F1F5F2]">
            Trazabilidad por ficha
          </h1>
          <p className="mt-2 text-sm text-[#4A5550] dark:text-[#A7B5AD]">
            Aún no tienes fichas asignadas. Crea una ficha en la pestaña Fichas para comenzar a
            registrar la trazabilidad de tus aprendices.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8">
      {/* Header & Isolated Ficha Selector */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E2E6E3] dark:border-[#24342B] pb-6">
        <div>
          <p className="text-xs font-semibold text-[var(--sena-accent-text)] mb-1">
            Panel del Instructor · Trazabilidad por Cohorte
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111815] dark:text-[#F1F5F2]">
            Seguimiento y trazabilidad del aprendiz
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#4A5550] dark:text-[#A7B5AD] max-w-3xl">
            Consulta el recorrido cronológico e hitos completados por cada aprendiz en Firestore,
            aislado estrictamente por ficha de formación.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label
            htmlFor="traceability-ficha-select"
            className="text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD]"
          >
            Ficha aislada:
          </label>
          <select
            id="traceability-ficha-select"
            value={activeFicha}
            onChange={(e) => handleChangeFicha(e.target.value)}
            className="px-3 py-2 text-sm font-mono bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
          >
            {fichas.map((f) => (
              <option key={f.codigoFicha} value={f.codigoFicha}>
                {f.codigoFicha} · {f.nombrePrograma}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void loadTraceabilityForFicha(activeFicha)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#D4DAD6] dark:border-[#24342B] bg-white dark:bg-[#111A15] rounded-lg text-[#111815] dark:text-[#F1F5F2] hover:bg-[#F7F8F7] dark:hover:bg-[#17231C] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>

          <button
            type="button"
            onClick={handleExportExpandedCsv}
            disabled={filteredEvents.length === 0 && evaluations.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg cursor-pointer transition-colors disabled:opacity-45"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV ampliado
          </button>
        </div>
      </div>

      {/* Active Ficha Context Banner */}
      {currentFichaObj && (
        <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-[#4A5550] dark:text-[#A7B5AD]">
            <span>
              Ficha:{' '}
              <strong className="font-mono text-[#111815] dark:text-[#F1F5F2]">
                {currentFichaObj.codigoFicha}
              </strong>
            </span>
            <span>
              Programa:{' '}
              <strong className="text-[#111815] dark:text-[#F1F5F2]">
                {currentFichaObj.nombrePrograma}
              </strong>
            </span>
            <span>
              Centro:{' '}
              <strong className="text-[#111815] dark:text-[#F1F5F2]">
                {currentFichaObj.centroFormacion}
              </strong>
            </span>
            <span>
              Jornada:{' '}
              <strong className="text-[#111815] dark:text-[#F1F5F2]">
                {currentFichaObj.jornada}
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={() => void handleSeedDummyTraceability()}
            disabled={seeding}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--sena-soft-border)] bg-[var(--sena-soft)] text-[var(--sena-accent-text)] rounded-lg cursor-pointer hover:opacity-90 disabled:opacity-50"
          >
            <Database className="w-3.5 h-3.5" />
            {seeding ? 'Cargando datos ficticios...' : 'Cargar trazabilidad ficticia'}
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] dark:bg-[#2F1517] border border-[#B91C1C]/35 text-xs text-[#B91C1C] dark:text-[#F87171]">
          {errorMessage}
        </div>
      )}

      {feedbackMessage && (
        <div className="p-4 rounded-xl bg-[#EEF5EB] dark:bg-[#142D16] border border-[#1B6B00]/35 dark:border-[#4ED10A]/35 text-xs text-[#1B6B00] dark:text-[#4ED10A]">
          {feedbackMessage}
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-5">
          <p className="text-xs text-[#6B7670] dark:text-[#87968E]">
            Aprendices vinculados
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
            {kpiStats.totalApprentices}
          </p>
          <p className="mt-1 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
            Ficha {activeFicha} · Umbral {currentThreshold}%
          </p>
        </div>

        <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-5">
          <p className="text-xs text-[#6B7670] dark:text-[#87968E]">
            Participación registrada
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-[var(--sena-accent-text)] tabular-nums">
            {kpiStats.totalEvents}
          </p>
          <p className="mt-1 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
            Eventos en Firestore
          </p>
        </div>

        <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-5">
          <p className="text-xs text-[#6B7670] dark:text-[#87968E]">
            Avance en módulos
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
            {kpiStats.withModules}
          </p>
          <p className="mt-1 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
            Identidad, Reglamento o Sala
          </p>
        </div>

        <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-5">
          <p className="text-xs text-[#6B7670] dark:text-[#87968E]">
            Apropiación diagnóstica
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#1B6B00] dark:text-[#4ED10A] tabular-nums">
            {kpiStats.withEvaluation}
          </p>
          <p className="mt-1 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
            Evaluación conceptual enviada
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6B7670] dark:text-[#87968E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar aprendiz por nombre, documento o detalle..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] placeholder:text-[#6B7670] dark:placeholder:text-[#87968E] focus:outline-none focus:border-[var(--sena-primary)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filtrar por estado de avance"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ProgressStatusFilter)}
            className="px-3 py-2 text-xs font-medium bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
          >
            <option value="todos">Estado: Todos</option>
            <option value="consolidado">Avance consolidado (3+ hitos)</option>
            <option value="en_progreso">En progreso (2 hitos)</option>
            <option value="inicial">Ingreso inicial (1 hito)</option>
          </select>

          <select
            aria-label="Filtrar por tipo de evento"
            value={eventFilter}
            onChange={(e) =>
              setEventFilter(e.target.value as 'todos' | TraceabilityEventType)
            }
            className="px-3 py-2 text-xs font-medium bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
          >
            <option value="todos">Eventos: Todos</option>
            <option value="ingreso_plataforma">Ingreso a plataforma</option>
            <option value="modulo_identidad">Identidad SENA</option>
            <option value="caso_reglamento">Simulador Reglamento</option>
            <option value="evaluacion_completada">Evaluación completada</option>
            <option value="participacion_sala">Sala en Vivo</option>
            <option value="video_abierto">Video abierto (apertura)</option>
            <option value="video_visto">Video visto (visualización efectiva)</option>
          </select>
        </div>
      </div>

      {/* Apprentice Progress Matrix */}
      <section className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E6E3] dark:border-[#24342B] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
              Matriz de avance por aprendiz · Ficha {activeFicha}
            </h2>
            <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
              Haz clic sobre cualquier aprendiz para filtrar su línea de tiempo cronológica.
            </p>
          </div>
          <span className="font-mono text-xs text-[#6B7670] dark:text-[#87968E] tabular-nums">
            {filteredMatrix.length} aprendices visibles
          </span>
        </div>

        {filteredMatrix.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#4A5550] dark:text-[#A7B5AD]">
            No hay registros de trazabilidad para los filtros actuales en la ficha {activeFicha}.
            Puedes registrar actividad real de un aprendiz ficticio o usar &ldquo;Cargar trazabilidad
            ficticia&rdquo; para probar la vista.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E6E3] dark:border-[#24342B] bg-[#F7F8F7] dark:bg-[#17231C] text-[11px] font-semibold text-[#4A5550] dark:text-[#A7B5AD] uppercase tracking-wider">
                  <th className="py-3 px-4">Aprendiz</th>
                  <th className="py-3 px-3 text-center">Ingreso</th>
                  <th className="py-3 px-3 text-center">Identidad</th>
                  <th className="py-3 px-3 text-center">Reglamento</th>
                  <th className="py-3 px-3 text-center">Evaluación</th>
                  <th className="py-3 px-3 text-center">Sala en Vivo</th>
                  <th className="py-3 px-4">Última actividad</th>
                  <th className="py-3 px-4">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6E3] dark:divide-[#24342B] text-sm">
                {filteredMatrix.map((row) => {
                  const isSelected = selectedApprenticeKey === row.key;
                  return (
                    <tr
                      key={row.key}
                      onClick={() =>
                        setSelectedApprenticeKey((prev) =>
                          prev === row.key ? null : row.key
                        )
                      }
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[var(--sena-soft)]'
                          : 'hover:bg-[#F7F8F7] dark:hover:bg-[#17231C]'
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#111815] dark:text-[#F1F5F2]">
                          {row.nombreAprendiz}
                        </p>
                        <p className="font-mono text-xs text-[#6B7670] dark:text-[#87968E] tabular-nums">
                          Doc. {row.documentId} · {row.totalEvents} eventos
                        </p>
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        {row.hasIngreso ? (
                          <CheckCircle2 className="w-4 h-4 text-[#1B6B00] dark:text-[#4ED10A] inline" />
                        ) : (
                          <span className="text-xs text-[#6B7670] dark:text-[#87968E]">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        {row.hasIdentidad ? (
                          <CheckCircle2 className="w-4 h-4 text-[#1B6B00] dark:text-[#4ED10A] inline" />
                        ) : (
                          <span className="text-xs text-[#6B7670] dark:text-[#87968E]">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        {row.hasReglamento ? (
                          <CheckCircle2 className="w-4 h-4 text-[#1B6B00] dark:text-[#4ED10A] inline" />
                        ) : (
                          <span className="text-xs text-[#6B7670] dark:text-[#87968E]">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        {row.bestEval ? (
                          <span
                            className={`font-mono text-xs font-bold tabular-nums ${
                              row.bestEval.percentage >= currentThreshold
                                ? 'text-[#1B6B00] dark:text-[#4ED10A]'
                                : 'text-[#B91C1C] dark:text-[#F87171]'
                            }`}
                          >
                            {row.bestEval.percentage}% ({row.bestEval.score}/
                            {row.bestEval.totalQuestions})
                          </span>
                        ) : row.hasEvaluacion ? (
                          <CheckCircle2 className="w-4 h-4 text-[#1B6B00] dark:text-[#4ED10A] inline" />
                        ) : (
                          <span className="text-xs text-[#6B7670] dark:text-[#87968E]">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        {row.hasSala ? (
                          <CheckCircle2 className="w-4 h-4 text-[#1B6B00] dark:text-[#4ED10A] inline" />
                        ) : (
                          <span className="text-xs text-[#6B7670] dark:text-[#87968E]">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#4A5550] dark:text-[#A7B5AD] tabular-nums whitespace-nowrap">
                        {row.lastActivityAt
                          ? new Date(row.lastActivityAt).toLocaleString('es-CO')
                          : 'Sin fecha'}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 text-xs font-semibold rounded-md border whitespace-nowrap ${
                            row.status === 'consolidado'
                              ? 'bg-[#EEF5EB] dark:bg-[#142D16] text-[#1B6B00] dark:text-[#4ED10A] border-[#1B6B00]/35 dark:border-[#4ED10A]/35'
                              : row.status === 'en_progreso'
                                ? 'bg-[#FFFBEB] dark:bg-[#2A2010] text-[#92400E] dark:text-[#FCD34D] border-[#D97706]/35'
                                : 'bg-[#F0F2F0] dark:bg-[#17231C] text-[#4A5550] dark:text-[#A7B5AD] border-[#D4DAD6] dark:border-[#24342B]'
                          }`}
                        >
                          {row.status === 'consolidado'
                            ? `Consolidado (${row.milestonesCompleted}/5)`
                            : row.status === 'en_progreso'
                              ? `En progreso (${row.milestonesCompleted}/5)`
                              : `Inicial (${row.milestonesCompleted}/5)`}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Chronological Timeline */}
      <section className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E6E3] dark:border-[#24342B] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[var(--sena-accent-text)]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                Línea de tiempo cronológica · Ficha {activeFicha}
              </h2>
              <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                Registro exacto de fecha, hora, módulo y resultado de cada interacción guardada.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedApprenticeSummary && (
              <button
                type="button"
                onClick={() => setSelectedApprenticeKey(null)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-[var(--sena-soft)] text-[var(--sena-accent-text)] border border-[var(--sena-soft-border)] rounded-md cursor-pointer"
              >
                <span>
                  Filtrando: {selectedApprenticeSummary.nombreAprendiz}
                </span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="font-mono text-xs text-[#6B7670] dark:text-[#87968E] tabular-nums">
              {filteredEvents.length} eventos
            </span>
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#4A5550] dark:text-[#A7B5AD]">
            No hay eventos cronológicos que coincidan con el filtro seleccionado.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E6E3] dark:divide-[#24342B]">
            {filteredEvents.map((evt) => {
              const meta =
                EVENT_TYPE_META[evt.tipoEvento] ?? EVENT_TYPE_META.ingreso_plataforma;
              return (
                <div
                  key={evt.id}
                  className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#F7F8F7]/70 dark:hover:bg-[#17231C]/70 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded-md border ${meta.accentClass}`}
                      >
                        {meta.shortLabel}
                      </span>
                      <span className="text-sm font-semibold text-[#111815] dark:text-[#F1F5F2]">
                        {evt.nombreAprendiz}
                      </span>
                      <span className="font-mono text-xs text-[#6B7670] dark:text-[#87968E] tabular-nums">
                        Doc. {evt.documentId}
                      </span>
                    </div>
                    <p className="text-sm text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed">
                      {evt.detalle}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 font-mono text-xs text-[#6B7670] dark:text-[#87968E] tabular-nums shrink-0">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{new Date(evt.createdAt).toLocaleString('es-CO')}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
