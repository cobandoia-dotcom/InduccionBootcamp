import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { ApprenticeAccessStatus } from '../services/firestoreService';
import type { ApprenticeSession, InstructorSessionState } from '../types/app';

function cleanProgramLabel(rawProgram?: string): string {
  const trimmed = (rawProgram || '').trim();
  if (!trimmed) return 'Formación SENA';

  // Deduplicate repeated segments separated by common delimiters (e.g. "Prog · Prog")
  const parts = trimmed
    .split(/\s*[·|\/\-–—]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    const unique: string[] = [];
    for (const part of parts) {
      if (!unique.some((u) => u.toLowerCase() === part.toLowerCase())) {
        unique.push(part);
      }
    }
    if (unique.length < parts.length) {
      return unique.join(' · ');
    }
  }

  // Deduplicate exact repeated halves separated by whitespace (e.g. "Software Software")
  const words = trimmed.split(/\s+/);
  if (words.length >= 2 && words.length % 2 === 0) {
    const half = words.length / 2;
    const firstHalf = words.slice(0, half).join(' ');
    const secondHalf = words.slice(half).join(' ');
    if (firstHalf.toLowerCase() === secondHalf.toLowerCase()) {
      return firstHalf;
    }
  }

  return trimmed;
}

function formatProgramWithCenter(rawProgram?: string, rawCenter?: string): string {
  const program = cleanProgramLabel(rawProgram);
  const center = (rawCenter || '').trim();
  if (!center) return program;
  if (program.toLowerCase().includes(center.toLowerCase())) {
    return program;
  }
  return `${program} (${center})`;
}

const SENA_LOGO_DATA_URI =
  "data:image/svg+xml,%3c?xml%20version=%271.0%27%20encoding=%27utf-8%27?%3e%3c!--%20Generator:%20Adobe%20Illustrator%2026.0.1,%20SVG%20Export%20Plug-In%20.%20SVG%20Version:%206.00%20Build%200)%20--%3e%3csvg%20version=%271.1%27%20id=%27Capa_1%27%20xmlns=%27http://www.w3.org/2000/svg%27%20xmlns:xlink=%27http://www.w3.org/1999/xlink%27%20x=%270px%27%20y=%270px%27%20viewBox=%270%200%201000%201000%27%20style=%27enable-background:new%200%200%201000%201000;%27%20xml:space=%27preserve%27%3e%3cstyle%20type=%27text/css%27%3e%20.st0{fill:%2339a900;}%20%3c/style%3e%3cpath%20id=%27path47-5%27%20class=%27st0%27%20d=%27M504.2,20.5c-58.3,0.1-105.6,47.4-105.5,105.8c0.1,58.3,47.4,105.6,105.7,105.6%20c58.3,0,105.6-47.3,105.6-105.7V126C609.9,67.6,562.6,20.4,504.2,20.5z%20M155.6,264.6c-18.6,0.1-37.5,1.1-55.2,5.6%20c-11.7,3-23,7.8-30.3,15.4c-9.2,9.5-10.4,22.3-5.9,33.3c4,9.7,14.8,16.9,26.8,21.1c25.9,8.9,54.6,10.7,81.8,16.3%20c5,1.2,10.6,2.6,13.7,6c3.2,4.1,1.3,9.7-4,12.2c-8.8,4.5-20.1,4.5-30.4,4.4c-9.4-0.4-19.7-1.2-27.2-5.9c-5.5-3.4-6.5-9.1-5.2-14.1%20l-60.6,0c-0.2,9.2,1.6,18.9,8.4,26.8c5.6,6.8,14.8,11.5,24.6,14.4c15.7,4.6,32.7,6,49.4,6.4c22.7,0.4,45.8-0.3,67.6-5.4%20c13-3.2,25.8-8.3,34.1-16.6c14.8-14.8,11.3-38.3-8.3-49.8c-9.8-5.7-21.5-9.2-33.4-11.5c-17.5-3.6-35.3-6.3-52.9-9.2%20c-6.2-1.2-12.8-2.3-18-5.2c-5.5-2.9-5.9-9.8-0.3-12.9c7.2-4.1,16.8-4,25.4-4c9.1,0.2,19,0.7,26.5,5c4.2,2.3,5.9,6.3,5.9,10.1%20l57.6-0.1c-0.2-7.3-1.6-14.9-6.9-21.2c-6.2-7.8-17.1-12.7-28.3-15.5C192.8,265.6,174.1,264.7,155.6,264.6L155.6,264.6z%20M280.6,268.9%20l0,137.7l168.1,0l0-30H342.3v-26.7h94.9v-29.3h-94.9l0-21.9l102.6,0l-0.1-29.7L280.6,268.9z%20M557.5,269c0,0-51.9,0-77.9,0l0,137.7%20l59,0l0-92.7l80.8,92.6l81,0.1l0-137.7l-59.1,0l0.1,92L557.5,269z%20M805.6,269.2c0,0-63.6,91.9-95.6,137.7l61.9,0l14.9-24.8h95.7%20l13.9,24.9l68.8,0L874,269.2L805.6,269.2z%20M836.6,302.1l29.4,49.9l-60.7,0.1L836.6,302.1z%20M10.6,445.6l0.5,75l280.1-1%20c14.3,3.1,22.6,12.4,19.7,33.5L138.6,854.7l56.1,52.5l266.9-461.6L10.6,445.6z%20M545.2,446.2l262.4,459.6l58-52.1L691.3,552.9%20c-2.9-21.2,5.4-30.6,19.7-33.7l280.2,1l-0.1-73.7L545.2,446.2z%20M500.9,522.3L254.8,944.7l65.4,31.9L484.4,699%20c5.7-4.6,11.4-7.1,17.1-7.3c6-0.2,12.2,2,18.3,6.8l163.8,278.4l67.4-35.2L500.9,522.3z%27/%3e%3cg%20id=%27_x23_000000ff-2%27%20transform=%27matrix(0.31570611,0,0,0.23560774,-391.49698,-10.601126)%27%3e%3c/g%3e%3c/svg%3e";

interface InspectedAccessInfo {
  status: ApprenticeAccessStatus;
  fichaCodigo: string;
  documentId: string;
  nombrePrograma: string;
  centroFormacion: string;
  existingName?: string;
}

interface AccessPortalProps {
  firebaseUser: User | null;
  apprenticeSession: ApprenticeSession | null;
  instructorSession: InstructorSessionState | null;
  instructorAuthLoading: boolean;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onVerifyInstructorPin: (pin: string) => Promise<void>;
  onSetupInstructorPin: (pin: string) => Promise<void>;
  onInspectApprenticeAccess: (params: {
    fichaCodigo: string;
    documentId: string;
  }) => Promise<InspectedAccessInfo>;
  onApprenticeAccess: (params: {
    fichaCodigo: string;
    documentId: string;
    pin: string;
    aulaCode?: string;
    nombreCompleto?: string;
    intent: 'login' | 'register' | 'reset';
    useGoogleAuth?: boolean;
  }) => Promise<{ isNewRegistration: boolean; pinResetCompleted?: boolean }>;
  onSwitchToAnonymousApprentice: () => Promise<void>;
  onClearApprenticeSession: () => void;
  onGoToSection: (
    section: 'evaluacion' | 'fichas' | 'sala' | 'identidad'
  ) => void;
  preferredRoleTab?: 'aprendiz' | 'instructor' | null;
}

export function AccessPortal({
  firebaseUser,
  apprenticeSession,
  instructorSession,
  instructorAuthLoading,
  onGoogleSignIn,
  onSignOut,
  onVerifyInstructorPin,
  onSetupInstructorPin,
  onInspectApprenticeAccess,
  onApprenticeAccess,
  onSwitchToAnonymousApprentice,
  onClearApprenticeSession,
  onGoToSection,
  preferredRoleTab = null,
}: AccessPortalProps) {
  const [roleTab, setRoleTab] = useState<'aprendiz' | 'instructor'>(
    preferredRoleTab || (instructorSession?.pinVerified ? 'instructor' : 'aprendiz')
  );

  useEffect(() => {
    if (preferredRoleTab) {
      setRoleTab(preferredRoleTab);
    }
  }, [preferredRoleTab]);

  // Aprendiz 2-step flow states
  const [entryMode, setEntryMode] = useState<'register' | 'login'>('register');
  const [fichaCodigo, setFichaCodigo] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [inspectedAccess, setInspectedAccess] = useState<InspectedAccessInfo | null>(null);
  const [unregisteredLoginDoc, setUnregisteredLoginDoc] =
    useState<InspectedAccessInfo | null>(null);
  const [modeNotice, setModeNotice] = useState<string | null>(null);
  const [crossSessionResetMode, setCrossSessionResetMode] = useState(false);

  const [aulaCode, setAulaCode] = useState('');
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [apprenticePin, setApprenticePin] = useState('');
  const [apprenticeBusy, setApprenticeBusy] = useState(false);
  const [apprenticeError, setApprenticeError] = useState<string | null>(null);
  const [apprenticeSuccess, setApprenticeSuccess] = useState<string | null>(null);
  const [anonDisabledHint, setAnonDisabledHint] = useState(false);

  // Instructor PIN states
  const [pinStatusMode, setPinStatusMode] = useState<'env' | 'claimed' | 'unclaimed' | null>(
    null
  );
  const [instructorPinInput, setInstructorPinInput] = useState('');
  const [instructorPinConfirm, setInstructorPinConfirm] = useState('');
  const [instructorBusy, setInstructorBusy] = useState(false);
  const [instructorError, setInstructorError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/instructor-pin-status')
      .then((r) => r.json())
      .then((data: { mode?: 'env' | 'claimed' | 'unclaimed' }) => {
        if (active && data.mode) {
          setPinStatusMode(data.mode);
        }
      })
      .catch(() => {
        if (active) setPinStatusMode('env');
      });
    return () => {
      active = false;
    };
  }, [instructorSession?.pinVerified]);

  const handleSelectEntryMode = (nextMode: 'register' | 'login') => {
    setEntryMode(nextMode);
    setApprenticeError(null);
    setApprenticeSuccess(null);
    setModeNotice(null);
    setUnregisteredLoginDoc(null);
    setAnonDisabledHint(false);
    if (inspectedAccess) {
      setInspectedAccess(null);
      setCrossSessionResetMode(false);
      setAulaCode('');
      setNombreCompleto('');
      setApprenticePin('');
    }
  };

  const handleResetStep1 = () => {
    setInspectedAccess(null);
    setUnregisteredLoginDoc(null);
    setModeNotice(null);
    setCrossSessionResetMode(false);
    setAulaCode('');
    setNombreCompleto('');
    setApprenticePin('');
    setApprenticeError(null);
    setApprenticeSuccess(null);
  };

  const handleConfirmSwitchToRegister = () => {
    if (!unregisteredLoginDoc) return;
    setEntryMode('register');
    setInspectedAccess(unregisteredLoginDoc);
    setUnregisteredLoginDoc(null);
    setCrossSessionResetMode(false);
    setApprenticePin('');
    setModeNotice(
      'Completa tu primer ingreso ingresando el Código de Aula entregado por tu instructor, tu nombre ficticio y creando tu PIN personal de 4 dígitos.'
    );
  };

  const handleInspectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setApprenticeError(null);
    setApprenticeSuccess(null);
    setModeNotice(null);
    setUnregisteredLoginDoc(null);
    setAnonDisabledHint(false);
    setApprenticeBusy(true);

    try {
      const info = await onInspectApprenticeAccess({ fichaCodigo, documentId });
      setFichaCodigo(info.fichaCodigo);
      setDocumentId(info.documentId);
      setCrossSessionResetMode(false);
      setApprenticePin('');
      if (info.existingName) {
        setNombreCompleto(info.existingName);
      }

      if (entryMode === 'login' && info.status === 'new_registration') {
        // Document was verified as absent on server, but never auto-redirect silently
        // from login into creating a new PIN without explicit learner confirmation.
        setInspectedAccess(null);
        setUnregisteredLoginDoc(info);
        return;
      }

      setInspectedAccess(info);

      if (entryMode === 'register' && info.status !== 'new_registration') {
        setEntryMode('login');
        setModeNotice(
          info.status === 'pin_reset'
            ? 'Este documento ya está registrado en la ficha y tiene habilitado un restablecimiento de PIN por el instructor. Completa la recuperación con el Código de Aula.'
            : 'Este documento ya se encuentra registrado en la ficha. Para evitar registros duplicados, continuamos en «Ya estoy registrado / Iniciar sesión» solicitando únicamente tu PIN personal.'
        );
      }
    } catch (err) {
      console.error('[Cultura SENA] Error en paso 1 de acceso aprendiz:', err);
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'ANONYMOUS_AUTH_DISABLED') {
        setAnonDisabledHint(true);
        setApprenticeError(
          'El proveedor Anónimo aún no está activado en Firebase Authentication. Habilítalo para permitir el ingreso de aprendices.'
        );
      } else if (msg.toLowerCase().includes('failed to fetch')) {
        setApprenticeError(
          'No pudimos comunicarnos con el servidor de verificación en este momento. Verifica tu conexión e intenta nuevamente.'
        );
      } else {
        setApprenticeError(msg);
      }
    } finally {
      setApprenticeBusy(false);
    }
  };

  const handleApprenticeSubmit = async (
    e: FormEvent,
    useGoogleAuth = false
  ) => {
    e.preventDefault();
    if (!inspectedAccess) return;
    setApprenticeError(null);
    setApprenticeSuccess(null);
    setAnonDisabledHint(false);
    setApprenticeBusy(true);

    const isResetIntent =
      inspectedAccess.status === 'pin_reset' ||
      (inspectedAccess.status === 'cross_session_pin' && crossSessionResetMode);

    const intent: 'login' | 'register' | 'reset' =
      inspectedAccess.status === 'new_registration'
        ? 'register'
        : isResetIntent
          ? 'reset'
          : 'login';

    try {
      const result = await onApprenticeAccess({
        fichaCodigo: inspectedAccess.fichaCodigo,
        documentId: inspectedAccess.documentId,
        pin: apprenticePin,
        aulaCode:
          intent === 'register' || intent === 'reset' ? aulaCode : undefined,
        nombreCompleto:
          intent === 'register' || intent === 'reset' ? nombreCompleto : undefined,
        intent,
        useGoogleAuth,
      });
      setApprenticePin('');
      setAulaCode('');
      setInspectedAccess(null);
      setUnregisteredLoginDoc(null);
      setCrossSessionResetMode(false);
      setApprenticeSuccess(
        result.pinResetCompleted
          ? 'Tu nuevo PIN quedó guardado y tu acceso fue restablecido.'
          : result.isNewRegistration
            ? 'Registro verificado en la ficha. Tu documento ficticio quedó protegido con tu PIN personal.'
            : 'Ingreso verificado correctamente.'
      );
    } catch (err) {
      console.error('[Cultura SENA] Error en paso 2 de acceso aprendiz:', err);
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'ANONYMOUS_AUTH_DISABLED') {
        setAnonDisabledHint(true);
        setApprenticeError(
          'El proveedor Anónimo aún no está activado en Firebase Authentication para este proyecto. Habilítalo para permitir el ingreso de aprendices.'
        );
      } else if (msg.toLowerCase().includes('failed to fetch')) {
        setApprenticeError(
          'No pudimos comunicarnos con el servidor de verificación en este momento. Verifica tu conexión e intenta nuevamente.'
        );
      } else {
        setApprenticeError(msg);
      }
    } finally {
      setApprenticeBusy(false);
    }
  };

  const handleInstructorPinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInstructorError(null);
    setInstructorBusy(true);
    try {
      if (pinStatusMode === 'unclaimed') {
        if (instructorPinInput.trim().length < 4) {
          throw new Error('Define un PIN institucional de al menos 4 caracteres.');
        }
        if (instructorPinInput !== instructorPinConfirm) {
          throw new Error('La confirmación del PIN no coincide.');
        }
        await onSetupInstructorPin(instructorPinInput.trim());
        setPinStatusMode('claimed');
      } else {
        await onVerifyInstructorPin(instructorPinInput.trim());
      }
      setInstructorPinInput('');
      setInstructorPinConfirm('');
    } catch (err) {
      setInstructorError(
        err instanceof Error ? err.message : 'No se pudo validar el PIN de instructor.'
      );
    } finally {
      setInstructorBusy(false);
    }
  };

  const needsAulaAndName =
    inspectedAccess?.status === 'new_registration' ||
    inspectedAccess?.status === 'pin_reset' ||
    (inspectedAccess?.status === 'cross_session_pin' && crossSessionResetMode);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E2E6E3] dark:border-[#24342B] pb-6">
        <div className="flex items-start gap-3.5">
          <img
            src={SENA_LOGO_DATA_URI}
            alt="Logo SENA"
            className="w-10 h-10 shrink-0 object-contain mt-0.5"
          />
          <div>
            <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
              Acceso Verificado · Roles y Protección Multificha
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111815] dark:text-[#F1F5F2]">
              Portal de acceso verificado
            </h1>
            <p className="mt-1.5 text-sm text-[#4A5550] dark:text-[#A7B5AD] max-w-2xl">
              Ingreso simplificado por ficha, documento ficticio y PIN personal para aprendices, y
              acceso verificado con PIN institucional para instructores.
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Seleccionar rol de ingreso"
          className="flex items-center gap-1 p-1 bg-[#F0F2F0] dark:bg-[#17231C] rounded-lg self-start shrink-0"
        >
          <button
            type="button"
            aria-pressed={roleTab === 'aprendiz'}
            onClick={() => setRoleTab('aprendiz')}
            className={`min-h-[40px] px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              roleTab === 'aprendiz'
                ? 'bg-white dark:bg-[#24342B] text-[#111815] dark:text-[#F1F5F2] shadow-xs'
                : 'text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2]'
            }`}
          >
            Soy Aprendiz
          </button>
          <button
            type="button"
            aria-pressed={roleTab === 'instructor'}
            onClick={() => setRoleTab('instructor')}
            className={`min-h-[40px] px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              roleTab === 'instructor'
                ? 'bg-white dark:bg-[#24342B] text-[#111815] dark:text-[#F1F5F2] shadow-xs'
                : 'text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2]'
            }`}
          >
            Soy Instructor
          </button>
        </div>
      </div>

      {/* Role Tab 1: Aprendiz */}
      {roleTab === 'aprendiz' && (
        <div className="space-y-6">
          {apprenticeSession ? (
            <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 sm:p-8 space-y-6">
              {apprenticeSuccess && (
                <div className="p-3.5 rounded-lg bg-[#ECFDF5] dark:bg-[#12261C] border border-[#1B6B00]/30 text-xs text-[#1B6B00] dark:text-[#4ED10A]">
                  {apprenticeSuccess}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E6E3] dark:border-[#24342B]">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#1B6B00] dark:text-[#4ED10A] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                      Sesión de Aprendiz verificada · Ficha {apprenticeSession.fichaCodigo}
                    </p>
                    <h2 className="mt-0.5 font-display text-xl font-bold text-[#111815] dark:text-[#F1F5F2]">
                      {apprenticeSession.nombreCompleto}
                    </h2>
                    <p className="text-sm text-[#4A5550] dark:text-[#A7B5AD]">
                      Documento ficticio {apprenticeSession.documentId} ·{' '}
                      {cleanProgramLabel(apprenticeSession.nombrePrograma)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClearApprenticeSession}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg cursor-pointer self-start"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Cerrar sesión de aprendiz
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B]">
                  <p className="text-xs text-[#6B7670] dark:text-[#87968E]">Centro / Jornada</p>
                  <p className="mt-1 text-sm font-semibold text-[#111815] dark:text-[#F1F5F2]">
                    {apprenticeSession.centroFormacion}
                  </p>
                  <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                    Jornada {apprenticeSession.jornada}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B]">
                  <p className="text-xs text-[#6B7670] dark:text-[#87968E]">
                    Instructor responsable
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#111815] dark:text-[#F1F5F2]">
                    {apprenticeSession.instructorName}
                  </p>
                  <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                    Evaluación:{' '}
                    {apprenticeSession.evaluacionAbierta ? 'Abierta' : 'Cerrada por instructor'}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B]">
                  <p className="text-xs text-[#6B7670] dark:text-[#87968E]">
                    Protección de progreso
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#111815] dark:text-[#F1F5F2]">
                    {apprenticeSession.puntosTotales} pts · Racha {apprenticeSession.mejorRacha}
                  </p>
                  <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                    Integridad protegida por reglas
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onGoToSection('evaluacion')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg transition-colors cursor-pointer"
                >
                  Presentar Evaluación Diagnóstica
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onGoToSection('identidad')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#111815] dark:text-[#F1F5F2] bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg cursor-pointer"
                >
                  Explorar Identidad SENA
                </button>
                <button
                  type="button"
                  onClick={() => onGoToSection('sala')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#111815] dark:text-[#F1F5F2] bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg cursor-pointer"
                >
                  Entrar a Sala en Vivo
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 sm:p-7 space-y-5">

                <div className="space-y-4 pb-4 border-b border-[#E2E6E3] dark:border-[#24342B]">
                  <div>
                    <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                      {!inspectedAccess
                        ? 'Paso 1 de 2 · Modalidad de ingreso e identificación'
                        : 'Paso 2 de 2 · Verificación de credenciales'}
                    </p>
                    <h2 className="mt-0.5 font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                      Ingreso de aprendiz (datos ficticios)
                    </h2>
                    <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                      {!inspectedAccess
                        ? 'Selecciona si es tu primer ingreso o si ya tienes PIN; el sistema validará automáticamente tu estado real en la ficha.'
                        : `Ficha ${inspectedAccess.fichaCodigo} · ${formatProgramWithCenter(
                            inspectedAccess.nombrePrograma,
                            inspectedAccess.centroFormacion
                          )}`}
                    </p>
                  </div>

                  {/* Two differentiated apprentice entry options */}
                  <div
                    role="group"
                    aria-label="Tipo de acceso del aprendiz"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                  >
                    <button
                      type="button"
                      aria-pressed={entryMode === 'register'}
                      onClick={() => handleSelectEntryMode('register')}
                      className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                        entryMode === 'register'
                          ? 'bg-[var(--sena-soft)] border-[var(--sena-primary)] ring-1 ring-[var(--sena-primary)]'
                          : 'bg-[#F7F8F7] dark:bg-[#17231C] border-[#E2E6E3] dark:border-[#24342B] hover:border-[#B8C2BC] dark:hover:border-[#344A3D]'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          entryMode === 'register'
                            ? 'bg-[var(--sena-primary)] text-[var(--sena-primary-fg)]'
                            : 'bg-white dark:bg-[#111A15] text-[#4A5550] dark:text-[#A7B5AD] border border-[#E2E6E3] dark:border-[#24342B]'
                        }`}
                      >
                        <UserPlus className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#111815] dark:text-[#F1F5F2]">
                          Soy nuevo / Registrarme
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#4A5550] dark:text-[#A7B5AD] leading-snug">
                          Primer ingreso con Código de Aula y creación de PIN personal.
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-pressed={entryMode === 'login'}
                      onClick={() => handleSelectEntryMode('login')}
                      className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                        entryMode === 'login'
                          ? 'bg-[var(--sena-soft)] border-[var(--sena-primary)] ring-1 ring-[var(--sena-primary)]'
                          : 'bg-[#F7F8F7] dark:bg-[#17231C] border-[#E2E6E3] dark:border-[#24342B] hover:border-[#B8C2BC] dark:hover:border-[#344A3D]'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          entryMode === 'login'
                            ? 'bg-[var(--sena-primary)] text-[var(--sena-primary-fg)]'
                            : 'bg-white dark:bg-[#111A15] text-[#4A5550] dark:text-[#A7B5AD] border border-[#E2E6E3] dark:border-[#24342B]'
                        }`}
                      >
                        <LogIn className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#111815] dark:text-[#F1F5F2]">
                          Ya estoy registrado / Iniciar sesión
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#4A5550] dark:text-[#A7B5AD] leading-snug">
                          Reingreso directo con tu ficha, documento ficticio y PIN existente.
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                {!inspectedAccess ? (
                  <form onSubmit={handleInspectSubmit} autoComplete="off" className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="acc-ficha"
                          className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                        >
                          Número de ficha
                        </label>
                        <input
                          id="acc-ficha"
                          name="fichaCodigo"
                          type="text"
                          required
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="characters"
                          spellCheck={false}
                          value={fichaCodigo}
                          onChange={(e) => setFichaCodigo(e.target.value)}
                          placeholder="Ej. 2894512"
                          className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="acc-doc"
                          className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                        >
                          Documento ficticio
                        </label>
                        <input
                          id="acc-doc"
                          name="documentId"
                          type="text"
                          required
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="off"
                          spellCheck={false}
                          value={documentId}
                          onChange={(e) => setDocumentId(e.target.value)}
                          placeholder="Ej. 900100199"
                          className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                        />
                      </div>
                    </div>

                    <p className="text-[11px] text-[#6B7670] dark:text-[#87968E]">
                      {entryMode === 'register'
                        ? 'En el siguiente paso te pediremos el Código de Aula, tu nombre ficticio y la creación de tu PIN personal de 4 dígitos.'
                        : 'En el siguiente paso te pediremos únicamente tu PIN personal de 4 dígitos (salvo si el instructor habilitó recuperación de PIN).'}
                    </p>

                    {unregisteredLoginDoc && (
                      <div
                        role="status"
                        className="p-4 rounded-xl bg-[#FFFBEB] dark:bg-[#2A2010] border border-[#D97706]/40 text-xs text-[#92400E] dark:text-[#FCD34D] space-y-3"
                      >
                        <div>
                          <p className="font-bold">
                            No encontramos un registro previo para el documento{' '}
                            <span className="font-mono">{unregisteredLoginDoc.documentId}</span> en
                            la ficha{' '}
                            <span className="font-mono">{unregisteredLoginDoc.fichaCodigo}</span>.
                          </p>
                          <p className="mt-1 leading-relaxed">
                            Verifica que el número de ficha y tu documento ficticio estén escritos
                            exactamente como los registraste antes. Si aún no te has registrado en
                            esta ficha, puedes continuar al registro por primera vez.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setUnregisteredLoginDoc(null)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-[#17231C] text-[#111815] dark:text-[#F1F5F2] border border-[#D97706]/45 cursor-pointer"
                          >
                            Corregir ficha o documento
                          </button>
                          <button
                            type="button"
                            onClick={handleConfirmSwitchToRegister}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--sena-primary)] text-[var(--sena-primary-fg)] hover:bg-[var(--sena-primary-hover)] cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            Es mi primer ingreso, registrarme ahora
                          </button>
                        </div>
                      </div>
                    )}

                    {apprenticeError && (
                      <div
                        role="alert"
                        className="p-3.5 rounded-lg bg-[#FEF2F2] dark:bg-[#2F1517] border border-[#B91C1C]/35 dark:border-[#F87171]/40 text-xs text-[#B91C1C] dark:text-[#F87171] flex items-start gap-2"
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{apprenticeError}</span>
                      </div>
                    )}

                    {anonDisabledHint && (
                      <div className="p-4 rounded-lg bg-[#FFFBEB] dark:bg-[#2A2010] border border-[#D97706]/35 text-xs text-[#92400E] dark:text-[#FCD34D] space-y-2">
                        <p className="font-semibold">
                          Cómo habilitar el ingreso rápido sin correo (Autenticación Anónima):
                        </p>
                        <ol className="list-decimal list-inside space-y-1">
                          <li>Abre Firebase Console → proyecto vital-marking-bc62s.</li>
                          <li>Entra a Authentication → Sign-in method → Agregar nuevo proveedor.</li>
                          <li>Activa Anónimo y guarda los cambios.</li>
                        </ol>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={apprenticeBusy}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {apprenticeBusy
                        ? 'Verificando estado en ficha...'
                        : entryMode === 'register'
                          ? 'Continuar al registro'
                          : 'Continuar al ingreso'}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={(e) => handleApprenticeSubmit(e, false)}
                    autoComplete="off"
                    className="space-y-4"
                  >
                    {modeNotice && (
                      <div
                        role="status"
                        className="p-3.5 rounded-lg bg-[#FFFBEB] dark:bg-[#2A2010] border border-[#D97706]/35 text-xs text-[#92400E] dark:text-[#FCD34D]"
                      >
                        {modeNotice}
                      </div>
                    )}

                    <div className="p-3.5 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs">
                        <span className="font-semibold text-[#111815] dark:text-[#F1F5F2]">
                          {inspectedAccess.status === 'new_registration' &&
                            'Registro por primera vez · Documento disponible'}
                          {inspectedAccess.status === 'pin_login' &&
                            `Inicio de sesión con PIN${inspectedAccess.existingName ? ` · ${inspectedAccess.existingName}` : ''}`}
                          {inspectedAccess.status === 'pin_reset' &&
                            'Restablecimiento de PIN habilitado por tu instructor'}
                          {inspectedAccess.status === 'cross_session_pin' &&
                            (crossSessionResetMode
                              ? 'Recuperación de PIN con Código de Aula'
                              : 'Documento registrado · Ingreso con PIN desde nueva sesión')}
                        </span>
                        <p className="text-[#6B7670] dark:text-[#87968E] font-mono mt-0.5">
                          Documento ficticio: {inspectedAccess.documentId}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleResetStep1}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2] border border-[#D4DAD6] dark:border-[#24342B] rounded-md cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" />
                        Cambiar datos
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {needsAulaAndName && (
                        <>
                          <div>
                            <label
                              htmlFor="acc-aula"
                              className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                            >
                              Código de aula de la ficha
                            </label>
                            <input
                              id="acc-aula"
                              name="aulaAccessCode"
                              type="text"
                              required
                              autoComplete="off"
                              autoCorrect="off"
                              autoCapitalize="characters"
                              spellCheck={false}
                              value={aulaCode}
                              onChange={(e) => setAulaCode(e.target.value)}
                              placeholder="Ej. AULA-2894"
                              className="w-full px-3 py-2 text-sm font-mono uppercase bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="acc-name"
                              className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                            >
                              Nombre completo ficticio
                            </label>
                            <input
                              id="acc-name"
                              name="nombreCompletoFicticio"
                              type="text"
                              required={
                                inspectedAccess.status === 'new_registration' ||
                                !inspectedAccess.existingName
                              }
                              autoComplete="off"
                              autoCorrect="off"
                              value={nombreCompleto}
                              onChange={(e) => setNombreCompleto(e.target.value)}
                              placeholder="Ej. Aprendiz Ficticio 09"
                              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                            />
                          </div>
                        </>
                      )}

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="acc-pin"
                          className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                        >
                          {inspectedAccess.status === 'new_registration'
                            ? 'Crea tu PIN personal de 4 dígitos (para futuros ingresos)'
                            : needsAulaAndName
                              ? 'Define tu nuevo PIN personal de 4 dígitos'
                              : 'Tu PIN personal de 4 dígitos (existente)'}
                        </label>
                        <input
                          id="acc-pin"
                          name="apprenticePin"
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          pattern="\d{4}"
                          required
                          autoFocus
                          autoComplete={needsAulaAndName ? 'new-password' : 'one-time-code'}
                          data-lpignore="true"
                          value={apprenticePin}
                          onChange={(e) =>
                            setApprenticePin(e.target.value.replace(/\D/g, '').slice(0, 4))
                          }
                          placeholder="••••"
                          className="w-full sm:w-56 px-3 py-2 text-sm font-mono tracking-widest bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                        />
                      </div>
                    </div>

                    {inspectedAccess.status === 'cross_session_pin' && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setCrossSessionResetMode((prev) => !prev);
                            setApprenticeError(null);
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--sena-accent-text)] hover:underline cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          {crossSessionResetMode
                            ? '← Volver a ingreso directo con PIN personal'
                            : '¿Olvidaste tu PIN o tu instructor habilitó un restablecimiento? Recuperar con Código de Aula'}
                        </button>
                      </div>
                    )}

                    {inspectedAccess.status === 'pin_login' && (
                      <p className="text-xs text-[#6B7670] dark:text-[#87968E]">
                        Si olvidaste tu PIN, solicita al instructor activar «Restablecer PIN» para
                        tu documento en Gestión Multificha y vuelve a presionar Continuar.
                      </p>
                    )}

                    {apprenticeError && (
                      <div
                        role="alert"
                        className="p-3.5 rounded-lg bg-[#FEF2F2] dark:bg-[#2F1517] border border-[#B91C1C]/35 dark:border-[#F87171]/40 text-xs text-[#B91C1C] dark:text-[#F87171] flex items-start gap-2"
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{apprenticeError}</span>
                      </div>
                    )}

                    {apprenticeSuccess && (
                      <div className="p-3.5 rounded-lg bg-[#ECFDF5] dark:bg-[#12261C] border border-[#1B6B00]/30 text-xs text-[#1B6B00] dark:text-[#4ED10A]">
                        {apprenticeSuccess}
                      </div>
                    )}

                    <div className="pt-1 flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        disabled={apprenticeBusy}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4" />
                        {apprenticeBusy
                          ? 'Verificando acceso...'
                          : inspectedAccess.status === 'new_registration'
                            ? 'Registrarme e ingresar'
                            : needsAulaAndName
                              ? 'Guardar nuevo PIN e ingresar'
                              : 'Iniciar sesión con PIN'}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              <aside className="lg:col-span-4 bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--sena-accent-text)]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Guía de credenciales y seguridad</span>
                </div>
                <ul className="space-y-3 text-xs text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed">
                  <li>
                    <strong className="text-[#111815] dark:text-[#F1F5F2]">
                      Número de ficha:
                    </strong>{' '}
                    identifica tu grupo de formación SENA (ej. 2894512).
                  </li>
                  <li>
                    <strong className="text-[#111815] dark:text-[#F1F5F2]">
                      Documento ficticio:
                    </strong>{' '}
                    tu código de identificación de prueba dentro de esa ficha.
                  </li>
                  <li>
                    <strong className="text-[#111815] dark:text-[#F1F5F2]">
                      Código de aula:
                    </strong>{' '}
                    clave secreta de la ficha entregada por el instructor; solo se pide en el{' '}
                    <strong>primer ingreso</strong> o al restablecer tu PIN.
                  </li>
                  <li>
                    <strong className="text-[#111815] dark:text-[#F1F5F2]">
                      PIN personal (4 dígitos):
                    </strong>{' '}
                    lo creas tú para reingresar después desde este u otro navegador, protegido contra
                    suplantaciones y con bloqueo tras 5 intentos fallidos.
                  </li>
                </ul>
              </aside>
            </div>
          )}
        </div>
      )}

      {/* Role Tab 2: Instructor */}
      {roleTab === 'instructor' && (
        <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E6E3] dark:border-[#24342B]">
            <div>
              <h2 className="font-display text-xl font-bold text-[#111815] dark:text-[#F1F5F2]">
                Acceso protegido de Instructor SENA
              </h2>
              <p className="mt-1 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                Requiere cuenta Google autorizada en lista blanca y verificación de PIN institucional
                en servidor.
              </p>
            </div>
            {firebaseUser && !firebaseUser.isAnonymous && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#4A5550] dark:text-[#A7B5AD] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg cursor-pointer self-start"
              >
                <LogOut className="w-3.5 h-3.5" />
                Cerrar sesión Google
              </button>
            )}
          </div>

          {/* Step 1: Google Sign-In */}
          {!firebaseUser || firebaseUser.isAnonymous ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B]">
              <div>
                <p className="text-sm font-semibold text-[#111815] dark:text-[#F1F5F2]">
                  Paso 1: Conecta tu cuenta Google institucional autorizada
                </p>
                <p className="mt-1 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                  Solo los correos habilitados en Firestore pueden gestionar fichas y consultar
                  analíticas de cohorte.
                </p>
              </div>
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Conectar con Google
              </button>
            </div>
          ) : instructorAuthLoading ? (
            <div className="p-5 rounded-xl bg-[#F7F8F7] dark:bg-[#17231C] text-sm text-[#4A5550] dark:text-[#A7B5AD]">
              Verificando autorización de instructor en Firestore...
            </div>
          ) : !instructorSession?.authorized ? (
            <div className="p-5 rounded-xl bg-[#FEF2F2] dark:bg-[#2F1517] border border-[#B91C1C]/35 text-sm text-[#B91C1C] dark:text-[#F87171] flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">
                  Cuenta no autorizada para rol de Instructor ({firebaseUser.email})
                </p>
                <p className="text-xs leading-relaxed">
                  Por seguridad, las reglas de Firestore bloquean la creación de perfiles o fichas a
                  cuentas fuera de la lista blanca. Solicita al administrador principal que autorice
                  tu correo o ingresa desde la pestaña «Soy Aprendiz».
                </p>
              </div>
            </div>
          ) : !instructorSession.pinVerified ? (
            /* Step 2: Server PIN Verification or First-Run Setup */
            <form
              onSubmit={handleInstructorPinSubmit}
              className="p-6 rounded-xl bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] space-y-4 max-w-lg"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--sena-accent-text)]">
                <KeyRound className="w-4 h-4" />
                <span>
                  Cuenta autorizada: {instructorSession.email}
                  {instructorSession.isAdmin ? ' (Administrador principal)' : ''}
                </span>
              </div>

              <div>
                <h3 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                  {pinStatusMode === 'unclaimed'
                    ? 'Configura el PIN institucional de Instructor (primera vez)'
                    : 'Paso 2: Ingresa el PIN institucional de Instructor'}
                </h3>
                <p className="mt-1 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                  {pinStatusMode === 'unclaimed'
                    ? 'Este PIN se guardará cifrado en el servidor para validar futuros ingresos de instructores autorizados.'
                    : 'Segundo factor verificado en el servidor con bloqueo automático tras 5 intentos fallidos.'}
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="inst-pin"
                    className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                  >
                    PIN de instructor (4 a 24 caracteres)
                  </label>
                  <input
                    id="inst-pin"
                    name="instructorPin"
                    type="password"
                    required
                    minLength={4}
                    maxLength={24}
                    autoComplete={pinStatusMode === 'unclaimed' ? 'new-password' : 'current-password'}
                    value={instructorPinInput}
                    onChange={(e) => setInstructorPinInput(e.target.value)}
                    placeholder="Ingresa el PIN institucional"
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                  />
                </div>

                {pinStatusMode === 'unclaimed' && (
                  <div>
                    <label
                      htmlFor="inst-pin-confirm"
                      className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                    >
                      Confirma el PIN institucional
                    </label>
                    <input
                      id="inst-pin-confirm"
                      name="instructorPinConfirm"
                      type="password"
                      required
                      minLength={4}
                      maxLength={24}
                      autoComplete="new-password"
                      value={instructorPinConfirm}
                      onChange={(e) => setInstructorPinConfirm(e.target.value)}
                      placeholder="Repite el PIN"
                      className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                    />
                  </div>
                )}
              </div>

              {instructorError && (
                <div className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#2F1517] border border-[#B91C1C]/35 text-xs text-[#B91C1C] dark:text-[#F87171]">
                  {instructorError}
                </div>
              )}

              <button
                type="submit"
                disabled={instructorBusy}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                {instructorBusy
                  ? 'Validando...'
                  : pinStatusMode === 'unclaimed'
                    ? 'Guardar PIN y activar consola'
                    : 'Desbloquear panel de Instructor'}
              </button>
            </form>
          ) : (
            /* Verified Instructor Summary */
            <div className="space-y-5">
              <div className="p-5 rounded-xl bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#1B6B00] dark:text-[#4ED10A] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                    {instructorSession.isAdmin
                      ? 'Administrador Principal Verificado'
                      : 'Instructor Autorizado Verificado'}
                  </p>
                  <p className="mt-0.5 text-base font-bold text-[#111815] dark:text-[#F1F5F2]">
                    {instructorSession.displayName} ({instructorSession.email})
                  </p>
                  <p className="mt-1 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                    Tienes acceso exclusivo a las fichas bajo tu responsabilidad, sus códigos de
                    aula y los resultados diagnósticos de tus aprendices.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onGoToSection('fichas')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg transition-colors cursor-pointer"
                >
                  Abrir Gestión Multificha
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onGoToSection('evaluacion')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#111815] dark:text-[#F1F5F2] bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg cursor-pointer"
                >
                  Ver Analítica de Cohorte
                </button>
                <button
                  type="button"
                  onClick={() => onGoToSection('sala')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#111815] dark:text-[#F1F5F2] bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg cursor-pointer"
                >
                  Dirigir Sala en Vivo
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
