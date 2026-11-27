import {
  ArrowRight,
  BookOpen,
  Compass,
  GraduationCap,
  PlayCircle,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { AXIS_LABELS } from '../data/senaContent';
import { isValidGoogleDriveUrl } from '../lib/security';
import type {
  ApprenticeSession,
  AppSection,
  CohortAnalytics,
  InstructorSessionState,
} from '../types/app';

interface HomeViewProps {
  analytics: CohortAnalytics | null;
  isSignedIn: boolean;
  apprenticeSession: ApprenticeSession | null;
  instructorSession: InstructorSessionState | null;
  apprenticeManualUrl?: string;
  onNavigate: (section: AppSection) => void;
  onSelectRole?: (role: 'aprendiz' | 'instructor') => void;
}

export function HomeView({
  analytics,
  isSignedIn,
  apprenticeSession,
  instructorSession,
  apprenticeManualUrl,
  onNavigate,
  onSelectRole,
}: HomeViewProps) {
  const [manualPendingNotice, setManualPendingNotice] = useState(false);

  const isVerifiedInstructor = Boolean(
    instructorSession?.authorized && instructorSession?.pinVerified
  );
  const validManualUrl = isValidGoogleDriveUrl(apprenticeManualUrl)
    ? apprenticeManualUrl.trim()
    : null;

  const handleRoleEntry = (role: 'aprendiz' | 'instructor') => {
    if (onSelectRole) {
      onSelectRole(role);
    } else {
      onNavigate('acceso');
    }
  };

  return (
    <div className="space-y-14 pb-16">
      {/* Hero Split Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 lg:pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center py-2">
            <p className="text-xs font-semibold text-[var(--sena-accent-text)] tracking-wide mb-3 transition-colors duration-300">
              Inducción SENA · Formación Profesional Integral
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-[#111815] dark:text-[#F1F5F2] leading-[1.12] max-w-2xl transition-colors duration-300">
              Apropiación activa del Reglamento e Identidad SENA
            </h1>
            <p className="mt-4 text-base text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed max-w-xl transition-colors duration-300">
              Entorno pedagógico multificha para instructores y aprendices. Explora los símbolos
              institucionales, resuelve dilemas reales del Reglamento del Aprendiz, evalúa brechas
              por ficha y dirige sesiones de sensibilización en tiempo real.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('identidad')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sena-primary)]"
              >
                Iniciar recorrido de inducción
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    isVerifiedInstructor || apprenticeSession ? 'sala' : 'acceso'
                  )
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#111815] dark:text-[#F1F5F2] bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] hover:bg-[#F0F2F0] dark:hover:bg-[#17231C] rounded-lg transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sena-primary)]"
              >
                {isVerifiedInstructor || apprenticeSession
                  ? 'Abrir Sala en Vivo'
                  : 'Ingresar por Ficha / Rol'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-xl overflow-hidden border border-[#E2E6E3] dark:border-[#24342B] bg-[#E8ECE9] dark:bg-[#17231C] transition-colors duration-300">
              <img
                src="/src/assets/images/sena_campus_hero_1795551717469.jpg"
                alt="Instructora y aprendices SENA colaborando en taller técnico de formación"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A110D]/85 via-[#0A110D]/20 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6 text-white">
                <p className="text-xs font-medium text-white/85">
                  Aprender haciendo · Convivencia y rigor técnico
                </p>
                <p className="mt-1 text-sm sm:text-base font-medium text-white">
                  De la teoría normativa a decisiones reales en ambiente de formación
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Role-Based Quick Entry Section */}
        <div
          aria-labelledby="titulo-acceso-por-rol"
          className="mt-8 bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-5 sm:p-6 transition-colors duration-300"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E2E6E3] dark:border-[#24342B]">
            <div>
              <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                Ingreso por rol
              </p>
              <h2
                id="titulo-acceso-por-rol"
                className="font-display text-lg sm:text-xl font-bold text-[#111815] dark:text-[#F1F5F2]"
              >
                ¿Cómo deseas ingresar hoy?
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#4A5550] dark:text-[#A7B5AD]">
              Elige tu perfil para ir directamente al flujo correspondiente.
            </p>
          </div>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Opción 1: Soy aprendiz */}
            <article className="bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors duration-300">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-[var(--sena-soft)] border border-[var(--sena-soft-border)] flex items-center justify-center shrink-0">
                  <GraduationCap
                    className="w-5 h-5 text-[var(--sena-accent-text)]"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                    Soy aprendiz
                  </h3>
                  <p className="mt-1 text-sm text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed">
                    Explora, aprende, participa y evalúa tus conocimientos.
                  </p>
                  {apprenticeSession && !isVerifiedInstructor && (
                    <p className="mt-2 text-xs font-medium text-[var(--sena-accent-text)]">
                      Sesión activa: {apprenticeSession.nombreCompleto} · Ficha{' '}
                      {apprenticeSession.fichaCodigo}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => handleRoleEntry('aprendiz')}
                  className="w-full sm:w-fit min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg transition-colors duration-200 cursor-pointer"
                >
                  Ingresar como aprendiz
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <div className="flex flex-col gap-1.5 pt-0.5">
                  {validManualUrl ? (
                    <a
                      href={validManualUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full sm:w-fit min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-[#111815] dark:text-[#F1F5F2] bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] hover:bg-[var(--sena-soft)] hover:border-[var(--sena-soft-border)] rounded-lg transition-colors duration-200 cursor-pointer"
                    >
                      <PlayCircle
                        className="w-4 h-4 text-[var(--sena-accent-text)] shrink-0"
                        aria-hidden="true"
                      />
                      Ver manual del aprendiz
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setManualPendingNotice((prev) => !prev)}
                      className="w-full sm:w-fit min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-[#111815] dark:text-[#F1F5F2] bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] hover:bg-[var(--sena-soft)] hover:border-[var(--sena-soft-border)] rounded-lg transition-colors duration-200 cursor-pointer"
                    >
                      <PlayCircle
                        className="w-4 h-4 text-[var(--sena-accent-text)] shrink-0"
                        aria-hidden="true"
                      />
                      Ver manual del aprendiz
                    </button>
                  )}
                  <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                    Aprende a utilizar Cultura SENA antes de ingresar
                  </p>
                  {!validManualUrl && manualPendingNotice && (
                    <p
                      role="status"
                      className="text-xs font-medium text-[var(--sena-accent-text)]"
                    >
                      El enlace del manual audiovisual está pendiente de configuración por el
                      administrador.
                    </p>
                  )}
                </div>
              </div>
            </article>

            {/* Opción 2: Soy instructor */}
            <article className="bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors duration-300">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-[var(--sena-soft)] border border-[var(--sena-soft-border)] flex items-center justify-center shrink-0">
                  <ShieldCheck
                    className="w-5 h-5 text-[var(--sena-accent-text)]"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                    Soy instructor
                  </h3>
                  <p className="mt-1 text-sm text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed">
                    Gestiona fichas, acompaña aprendices y monitorea el proceso formativo.
                  </p>
                  {isVerifiedInstructor && instructorSession && (
                    <p className="mt-2 text-xs font-medium text-[var(--sena-accent-text)]">
                      Sesión verificada: {instructorSession.displayName}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleRoleEntry('instructor')}
                className="w-full sm:w-fit min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#111815] dark:text-[#F1F5F2] bg-white dark:bg-[#111A15] border border-[var(--sena-primary)] hover:bg-[var(--sena-soft)] rounded-lg transition-colors duration-200 cursor-pointer"
              >
                Ingresar como instructor
                <ArrowRight className="w-4 h-4 text-[var(--sena-accent-text)]" aria-hidden="true" />
              </button>
            </article>
          </div>
        </div>

        {/* Full-Width 4-Column Role-Aware Strip */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E2E6E3] dark:border-[#24342B] bg-white dark:bg-[#111A15] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E2E6E3] dark:divide-[#24342B] transition-colors duration-300">
          {apprenticeSession && !isVerifiedInstructor ? (
            <>
              <div className="p-5">
                <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">Ficha activa</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                  {apprenticeSession.fichaCodigo}
                </p>
                <p className="mt-1 text-xs text-[#6B7670] dark:text-[#87968E] truncate">
                  {apprenticeSession.nombrePrograma}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">Aprendiz verificado</p>
                <p className="mt-1.5 font-display text-base font-semibold text-[#111815] dark:text-[#F1F5F2] truncate">
                  {apprenticeSession.nombreCompleto}
                </p>
                <p className="mt-1 text-xs font-mono text-[#6B7670] dark:text-[#87968E]">
                  Doc. {apprenticeSession.documentId}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">Evaluación diagnóstica</p>
                <p className="mt-1.5 font-display text-base font-semibold text-[#111815] dark:text-[#F1F5F2]">
                  {apprenticeSession.evaluacionAbierta ? 'Disponible' : 'Cerrada'}
                </p>
                <p className="mt-1 text-xs text-[#6B7670] dark:text-[#87968E]">
                  Instructor: {apprenticeSession.instructorName}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">Sensibilización sincrónica</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[var(--sena-accent-text)] tabular-nums transition-colors duration-300">
                  SENA-2026
                </p>
                <p className="mt-1 text-xs text-[#6B7670] dark:text-[#87968E]">
                  Sala WebSocket activa para tu ficha
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="p-5">
                <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">Aprendices diagnosticados</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                  {isVerifiedInstructor && analytics ? analytics.totalApprentices : '—'}
                </p>
                <p className="mt-1 text-xs text-[#6B7670] dark:text-[#87968E]">
                  {isVerifiedInstructor && analytics
                    ? `${analytics.fichas.length} fichas bajo tu cargo`
                    : isSignedIn
                      ? 'Valida tu PIN de Instructor'
                      : 'Ingresa en Portal de Acceso'}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">Promedio de apropiación</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                  {isVerifiedInstructor && analytics ? `${analytics.averagePercentage}%` : '—'}
                </p>
                <p className="mt-1 text-xs text-[#6B7670] dark:text-[#87968E]">
                  {isVerifiedInstructor && analytics
                    ? `Umbral de apropiación diagnóstica: ${analytics.appropriationThreshold ?? 70}%`
                    : 'Analítica restringida a instructor'}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">Eje prioritario por reforzar</p>
                <p className="mt-1.5 font-display text-base font-semibold text-[#111815] dark:text-[#F1F5F2] truncate">
                  {isVerifiedInstructor && analytics
                    ? AXIS_LABELS[analytics.weakestAxis]
                    : 'Control por ficha'}
                </p>
                <p className="mt-1 text-xs text-[#6B7670] dark:text-[#87968E]">
                  {isVerifiedInstructor && analytics
                    ? `Nivel de apropiación diagnóstica: ${analytics.axisAverages[analytics.weakestAxis]}%`
                    : 'Acceso protegido por rol'}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">Sensibilización sincrónica</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[var(--sena-accent-text)] tabular-nums transition-colors duration-300">
                  SENA-2026
                </p>
                <p className="mt-1 text-xs text-[#6B7670] dark:text-[#87968E]">
                  Sala WebSocket activa para tu ficha
                </p>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Learning Architecture Pathways */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2E6E3] dark:border-[#24342B] transition-colors duration-300">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#111815] dark:text-[#F1F5F2]">
              Cuatro momentos de apropiación en la inducción
            </h2>
            <p className="mt-1 text-sm text-[#4A5550] dark:text-[#A7B5AD]">
              Diseñado para combinar exploración guiada, análisis de casos y retroalimentación inmediata en aula.
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Identidad */}
          <article className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl overflow-hidden flex flex-col transition-colors duration-300">
            <div className="h-48 bg-[#E8ECE9] dark:bg-[#17231C] overflow-hidden">
              <img
                src="/src/assets/images/sena_identidad_simbolos_1795551718369.jpg"
                alt="Elementos simbólicos de precisión técnica e identidad institucional SENA"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                  <span>01. Identidad SENA</span>
                  <span aria-hidden="true">·</span>
                  <span>Símbolos, historia e himno</span>
                </div>
                <h3 className="mt-2 font-display text-xl font-semibold text-[#111815] dark:text-[#F1F5F2]">
                  Explorador interactivo de símbolos y valores
                </h3>
                <p className="mt-2 text-sm text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed">
                  Inspecciona cada componente del escudo, el logosímbolo, la bandera y las estrofas
                  del himno SENA conectándolos con el proyecto de vida del aprendiz.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-[#E2E6E3] dark:border-[#24342B]">
                <button
                  type="button"
                  onClick={() => onNavigate('identidad')}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--sena-accent-text)] hover:opacity-85 cursor-pointer transition-colors"
                >
                  <Compass className="w-4 h-4" />
                  Explorar Identidad SENA
                </button>
              </div>
            </div>
          </article>

          {/* Card 2: Reglamento */}
          <article className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl overflow-hidden flex flex-col transition-colors duration-300">
            <div className="h-48 bg-[#E8ECE9] dark:bg-[#17231C] overflow-hidden">
              <img
                src="/src/assets/images/sena_taller_convivencia_1795551718543.jpg"
                alt="Aprendices analizando casos prácticos del Reglamento del Aprendiz"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                  <span>02. Reglamento del Aprendiz</span>
                  <span aria-hidden="true">·</span>
                  <span>Simulador de decisiones</span>
                </div>
                <h3 className="mt-2 font-display text-xl font-semibold text-[#111815] dark:text-[#F1F5F2]">
                  Casos reales y ruta del debido proceso
                </h3>
                <p className="mt-2 text-sm text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed">
                  Distingue derechos, deberes, prohibiciones y faltas mediante dilemas reales de
                  inasistencia, uso de EPP, plagio y etapa productiva.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-[#E2E6E3] dark:border-[#24342B]">
                <button
                  type="button"
                  onClick={() => onNavigate('reglamento')}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--sena-accent-text)] hover:opacity-85 cursor-pointer transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Abrir Simulador del Reglamento
                </button>
              </div>
            </div>
          </article>

          {/* Card 3: Evaluación */}
          <article className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 flex flex-col justify-between transition-colors duration-300">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                <span>03. Evaluación Diagnóstica</span>
                <span aria-hidden="true">·</span>
                <span>Analítica para instructores</span>
              </div>
              <h3 className="mt-2 font-display text-xl font-semibold text-[#111815] dark:text-[#F1F5F2]">
                Medición de conocimientos y brechas por ficha
              </h3>
              <p className="mt-2 text-sm text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed">
                Los aprendices resuelven una prueba diagnóstica de 10 situaciones; el instructor
                obtiene métricas por eje temático, exportación CSV y recomendaciones automáticas
                para ajustar su plan de inducción.
              </p>
            </div>
            <div className="mt-5 pt-4 border-t border-[#E2E6E3] dark:border-[#24342B]">
              <button
                type="button"
                onClick={() => onNavigate('evaluacion')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--sena-accent-text)] hover:opacity-85 cursor-pointer transition-colors"
              >
                <BookOpen className="w-4 h-4" />
                Ir a Evaluación y Analítica
              </button>
            </div>
          </article>

          {/* Card 4: Sala en Vivo */}
          <article className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 flex flex-col justify-between transition-colors duration-300">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                <span>04. Sensibilización en Tiempo Real</span>
                <span aria-hidden="true">·</span>
                <span>Conexión sincrónica</span>
              </div>
              <h3 className="mt-2 font-display text-xl font-semibold text-[#111815] dark:text-[#F1F5F2]">
                Cápsulas participativas en vivo con tu ficha
              </h3>
              <p className="mt-2 text-sm text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed">
                Lanza dilemas éticos y preguntas de reflexión desde tu consola de instructor;
                los aprendices votan y comparten compromisos desde sus dispositivos en tiempo real.
              </p>
            </div>
            <div className="mt-5 pt-4 border-t border-[#E2E6E3] dark:border-[#24342B]">
              <button
                type="button"
                onClick={() => onNavigate('sala')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--sena-accent-text)] hover:opacity-85 cursor-pointer transition-colors"
              >
                <Radio className="w-4 h-4" />
                Entrar a Sala en Vivo
              </button>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
