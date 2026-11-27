import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Plus,
  RotateCcw,
  Send,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  LIVE_PROMPTS_BANK,
  type CompetencyAxis,
  type LiveSensibilizacionPrompt,
} from '../data/senaContent';
import type { ActiveLivePrompt, LiveRoomState, TraceabilityEventType } from '../types/app';

interface LiveSensibilizacionProps {
  initialRoomCode?: string;
  initialRole?: 'instructor' | 'aprendiz';
  suggestedAxis?: CompetencyAxis | null;
  lockedApprentice?: { name: string; ficha: string } | null;
  verifiedInstructor?: { name: string; ficha: string } | null;
  onTrackActivity?: (
    tipoEvento: TraceabilityEventType,
    detalle: string,
    dedupeKey: string
  ) => void;
}

function getParticipantId(): string {
  const key = 'cultura_sena_participant_id';
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = `usr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    sessionStorage.setItem(key, id);
  }
  return id;
}

export function LiveSensibilizacion({
  initialRoomCode = 'SENA-2026',
  initialRole = 'aprendiz',
  suggestedAxis = null,
  lockedApprentice = null,
  verifiedInstructor = null,
  onTrackActivity,
}: LiveSensibilizacionProps) {
  const canUseInstructorView = Boolean(verifiedInstructor);
  const [role, setRole] = useState<'instructor' | 'aprendiz'>(
    lockedApprentice
      ? 'aprendiz'
      : verifiedInstructor
        ? 'instructor'
        : canUseInstructorView
          ? initialRole
          : 'aprendiz'
  );
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [ficha, setFicha] = useState(
    lockedApprentice?.ficha || verifiedInstructor?.ficha || '2894512'
  );
  const [participantName, setParticipantName] = useState(
    lockedApprentice?.name || verifiedInstructor?.name || ''
  );
  const [hasJoined, setHasJoined] = useState(
    Boolean(lockedApprentice || verifiedInstructor)
  );

  const [wsConnected, setWsConnected] = useState(false);
  const [roomState, setRoomState] = useState<LiveRoomState | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const defaultPromptId = useMemo(() => {
    if (suggestedAxis === 'deberes') return LIVE_PROMPTS_BANK[0].id;
    if (suggestedAxis === 'debido_proceso') return LIVE_PROMPTS_BANK[1].id;
    if (suggestedAxis === 'identidad') return LIVE_PROMPTS_BANK[3].id;
    if (suggestedAxis === 'derechos') return LIVE_PROMPTS_BANK[4].id;
    return LIVE_PROMPTS_BANK[0].id;
  }, [suggestedAxis]);

  const [selectedPromptId, setSelectedPromptId] = useState(defaultPromptId);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customScenario, setCustomScenario] = useState('');
  const [customQuestion, setCustomQuestion] = useState('');
  const [customOptionA, setCustomOptionA] = useState('');
  const [customOptionB, setCustomOptionB] = useState('');
  const [customOptionC, setCustomOptionC] = useState('');
  const [customTakeaway, setCustomTakeaway] = useState('');

  const [selectedVoteIndex, setSelectedVoteIndex] = useState<number | null>(null);
  const [reflectionText, setReflectionText] = useState('');
  const [responseSubmittedRound, setResponseSubmittedRound] = useState<number>(0);

  const wsRef = useRef<WebSocket | null>(null);
  const participantIdRef = useRef<string>(getParticipantId());
  const reconnectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedPromptId(defaultPromptId);
  }, [defaultPromptId]);

  useEffect(() => {
    if (!hasJoined) return;

    let cancelled = false;

    const connect = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = socket;

      socket.onopen = () => {
        if (cancelled) return;
        setWsConnected(true);
        const normalizedRoom = roomCode.trim().toUpperCase() || 'SENA-2026';
        socket.send(
          JSON.stringify({
            type: 'room:join',
            payload: {
              roomCode: normalizedRoom,
              participantId: participantIdRef.current,
              name:
                participantName.trim() ||
                (role === 'instructor' ? 'Instructor SENA' : 'Aprendiz'),
              role,
              ficha: ficha.trim() || '2894512',
            },
          })
        );
        if (role === 'aprendiz' && onTrackActivity) {
          onTrackActivity(
            'participacion_sala',
            `Ingresó a Sala en Vivo (${normalizedRoom}).`,
            `sala-join-${normalizedRoom}`
          );
        }
      };

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.type === 'room:state' && parsed.payload) {
            setRoomState(parsed.payload as LiveRoomState);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      socket.onclose = () => {
        setWsConnected(false);
        if (!cancelled) {
          reconnectTimerRef.current = window.setTimeout(connect, 1800);
        }
      };

      socket.onerror = () => {
        setWsConnected(false);
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [hasJoined, roomCode, role, participantName, ficha]);

  useEffect(() => {
    if (!roomState) return;
    const myVote = roomState.votes[participantIdRef.current];
    if (typeof myVote === 'number') {
      setSelectedVoteIndex(myVote);
      setResponseSubmittedRound(roomState.roundNumber);
    } else if (roomState.roundNumber !== responseSubmittedRound) {
      setSelectedVoteIndex(null);
      setReflectionText('');
    }
  }, [roomState, responseSubmittedRound]);

  const sendEvent = (type: string, payload?: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type, payload }));
    }
  };

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!participantName.trim()) return;
    setHasJoined(true);
  };

  const handleSwitchRole = (nextRole: 'instructor' | 'aprendiz') => {
    setRole(nextRole);
    if (nextRole === 'instructor' && !participantName.trim()) {
      setParticipantName('Instructor SENA');
      setHasJoined(true);
    }
  };

  const handleLaunchBankPrompt = (prompt: LiveSensibilizacionPrompt) => {
    sendEvent('room:launch_prompt', { prompt });
  };

  const handleLaunchCustomPrompt = (e: FormEvent) => {
    e.preventDefault();
    const options = [customOptionA, customOptionB, customOptionC]
      .map((o) => o.trim())
      .filter(Boolean);
    if (!customTitle.trim() || !customQuestion.trim() || options.length < 2) return;

    const customPrompt: ActiveLivePrompt = {
      id: `custom-${Date.now()}`,
      title: customTitle.trim(),
      topic: 'Caso en Vivo de Ficha',
      articleRef: `Sensibilización en aula · Ficha ${ficha}`,
      scenario:
        customScenario.trim() ||
        'Situación real planteada por el instructor durante la sesión de inducción.',
      question: customQuestion.trim(),
      options,
      recommendedIndex: null,
      institutionalTakeaway:
        customTakeaway.trim() ||
        'Reflexión concertada con el instructor en relación con el Reglamento del Aprendiz y la Cultura SENA.',
      reflectionPrompt:
        'Comparte en una frase tu reflexión o compromiso frente a este caso:',
    };

    sendEvent('room:launch_prompt', { prompt: customPrompt });
    setShowCustomForm(false);
  };

  const handleSubmitApprenticeResponse = (e: FormEvent) => {
    e.preventDefault();
    if (selectedVoteIndex === null || !roomState) return;
    sendEvent('room:submit_response', {
      optionIndex: selectedVoteIndex,
      reflectionText: reflectionText.trim(),
    });
    setResponseSubmittedRound(roomState.roundNumber);
    if (onTrackActivity) {
      const hasReflection = reflectionText.trim().length > 0;
      const promptTitle = roomState.activePrompt?.title || `Ronda ${roomState.roundNumber}`;
      onTrackActivity(
        'participacion_sala',
        `Participó en ronda ${roomState.roundNumber} ("${promptTitle}")${
          hasReflection ? ' con reflexión escrita' : ''
        }.`,
        `sala-round-${roomState.roomCode}-${roomState.roundNumber}`
      );
    }
  };

  const shareUrl = `${window.location.origin}/?sala=${encodeURIComponent(
    roomCode.trim().toUpperCase() || 'SENA-2026'
  )}&rol=aprendiz`;

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const voteCounts = useMemo(() => {
    if (!roomState?.activePrompt) return [];
    const counts = roomState.activePrompt.options.map(() => 0);
    Object.values(roomState.votes).forEach((idx) => {
      if (typeof idx === 'number' && idx >= 0 && idx < counts.length) {
        counts[idx] += 1;
      }
    });
    return counts;
  }, [roomState]);

  const totalVotes = voteCounts.reduce((a, b) => a + b, 0);
  const selectedBankPrompt =
    LIVE_PROMPTS_BANK.find((p) => p.id === selectedPromptId) ??
    LIVE_PROMPTS_BANK[0];
  const apprenticeParticipants = (roomState?.participants ?? []).filter(
    (p) => p.role === 'aprendiz'
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8">
      {/* Header + Connection Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E2E6E3] dark:border-[#24342B] pb-6 transition-colors duration-300">
        <div>
          <p className="text-xs font-semibold text-[var(--sena-accent-text)] mb-1">
            Módulo 04 · Sensibilización Sincrónica en Aula
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111815] dark:text-[#F1F5F2]">
            Sala de sensibilización en tiempo real
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#4A5550] dark:text-[#A7B5AD] max-w-3xl">
            Lanza dilemas y preguntas de reflexión para que los aprendices participen en vivo desde
            sus dispositivos, visualizando consensos y compromisos al instante.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {canUseInstructorView ? (
            <div className="flex items-center gap-1 p-1 bg-[#F0F2F0] dark:bg-[#17231C] rounded-lg">
              <button
                type="button"
                onClick={() => handleSwitchRole('instructor')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  role === 'instructor'
                    ? 'bg-white dark:bg-[#24342B] text-[#111815] dark:text-[#F1F5F2] shadow-xs'
                    : 'text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2]'
                }`}
              >
                Vista Instructor
              </button>
              <button
                type="button"
                onClick={() => handleSwitchRole('aprendiz')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  role === 'aprendiz'
                    ? 'bg-white dark:bg-[#24342B] text-[#111815] dark:text-[#F1F5F2] shadow-xs'
                    : 'text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2]'
                }`}
              >
                Vista Aprendiz
              </button>
            </div>
          ) : (
            <span className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#F0F2F0] dark:bg-[#17231C] text-[#4A5550] dark:text-[#A7B5AD]">
              Modo Participante (Aprendiz)
            </span>
          )}
        </div>
      </div>

      {/* Real-Time Room Status Strip */}
      <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors duration-300">
        <div className="flex flex-wrap items-center gap-5 text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                wsConnected ? 'bg-[#1B6B00] dark:bg-[#4ED10A]' : 'bg-[#B45309] dark:bg-[#FC7323]'
              }`}
              aria-hidden="true"
            />
            <span className="font-medium text-[#111815] dark:text-[#F1F5F2]">
              {wsConnected ? 'Conectado en tiempo real' : 'Conectando a sala'}
            </span>
          </div>
          <div className="text-[#4A5550] dark:text-[#A7B5AD]">
            Sala:{' '}
            <span className="font-mono font-semibold text-[#111815] dark:text-[#F1F5F2]">
              {roomCode.toUpperCase()}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[#4A5550] dark:text-[#A7B5AD] tabular-nums">
            <Users className="w-3.5 h-3.5 text-[var(--sena-accent-text)]" />
            <span>
              {roomState?.participants.length ?? 0} conectados (
              {apprenticeParticipants.length} aprendices)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111815] dark:text-[#F1F5F2] bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] hover:bg-white dark:hover:bg-[#1D2C23] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedLink ? (
              <Check className="w-3.5 h-3.5 text-[#1B6B00] dark:text-[#4ED10A]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedLink ? 'Enlace copiado' : 'Copiar enlace para aprendices'}
          </button>

          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--sena-accent-text)] bg-[var(--sena-soft)] border border-[var(--sena-soft-border)] hover:opacity-90 rounded-lg whitespace-nowrap shrink-0 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Probar vista aprendiz en otra pestaña
          </a>
        </div>
      </div>

      {/* ================================================================== */}
      {/* INSTRUCTOR CONSOLE */}
      {/* ================================================================== */}
      {role === 'instructor' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Prompt Control Deck */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 space-y-4 transition-colors duration-300">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                  Configuración de sala
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCustomForm((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--sena-accent-text)] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showCustomForm ? 'Usar banco de cápsulas' : 'Crear caso propio'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="inst-room"
                    className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                  >
                    Código de sala
                  </label>
                  <input
                    id="inst-room"
                    type="text"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-1.5 text-sm font-mono bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="inst-ficha"
                    className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                  >
                    Ficha activa
                  </label>
                  <input
                    id="inst-ficha"
                    type="text"
                    value={ficha}
                    onChange={(e) => setFicha(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm font-mono bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                  />
                </div>
              </div>
            </div>

            {showCustomForm ? (
              <form
                onSubmit={handleLaunchCustomPrompt}
                className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 space-y-3 transition-colors duration-300"
              >
                <h3 className="font-display text-base font-bold text-[#111815] dark:text-[#F1F5F2]">
                  Nueva cápsula en tiempo real
                </h3>
                <input
                  type="text"
                  required
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Título breve (ej. Puntualidad en jornada)"
                  className="w-full px-3 py-2 text-sm bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                />
                <textarea
                  rows={2}
                  value={customScenario}
                  onChange={(e) => setCustomScenario(e.target.value)}
                  placeholder="Contexto o situación real en el ambiente..."
                  className="w-full px-3 py-2 text-sm bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                />
                <input
                  type="text"
                  required
                  value={customQuestion}
                  onChange={(e) => setCustomQuestion(e.target.value)}
                  placeholder="Pregunta central para los aprendices"
                  className="w-full px-3 py-2 text-sm bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                />
                <div className="space-y-2">
                  <input
                    type="text"
                    required
                    value={customOptionA}
                    onChange={(e) => setCustomOptionA(e.target.value)}
                    placeholder="Opción 1"
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
                  />
                  <input
                    type="text"
                    required
                    value={customOptionB}
                    onChange={(e) => setCustomOptionB(e.target.value)}
                    placeholder="Opción 2"
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
                  />
                  <input
                    type="text"
                    value={customOptionC}
                    onChange={(e) => setCustomOptionC(e.target.value)}
                    placeholder="Opción 3 (opcional)"
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
                  />
                </div>
                <textarea
                  rows={2}
                  value={customTakeaway}
                  onChange={(e) => setCustomTakeaway(e.target.value)}
                  placeholder="Conclusión pedagógica al revelar resultados..."
                  className="w-full px-3 py-2 text-xs bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg cursor-pointer transition-colors"
                >
                  Lanzar caso personalizado en vivo
                </button>
              </form>
            ) : (
              <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 space-y-4 transition-colors duration-300">
                <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                  Banco de cápsulas de sensibilización
                </h2>
                <div className="space-y-2">
                  {LIVE_PROMPTS_BANK.map((item) => {
                    const selected = item.id === selectedPromptId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedPromptId(item.id)}
                        className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[var(--sena-soft)] border-[var(--sena-primary)] text-[#111815] dark:text-[#F1F5F2]'
                            : 'bg-[#F7F8F7] dark:bg-[#17231C] border-[#E2E6E3] dark:border-[#24342B] text-[#111815] dark:text-[#F1F5F2] hover:bg-white dark:hover:bg-[#1D2C23]'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                          {item.topic}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold">{item.title}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-[#E2E6E3] dark:border-[#24342B]">
                  <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD] mb-3 leading-relaxed">
                    {selectedBankPrompt.scenario}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleLaunchBankPrompt(selectedBankPrompt)}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    Lanzar cápsula a aprendices
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Live Projection Stage + Reflections */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 transition-colors duration-300">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E6E3] dark:border-[#24342B]">
                <div>
                  <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                    {roomState?.activePrompt
                      ? `Ronda #${roomState.roundNumber} · ${
                          roomState.status === 'voting'
                            ? 'Votación abierta'
                            : 'Reflexión revelada'
                        }`
                      : 'Sala en espera'}
                  </p>
                  <h2 className="mt-0.5 font-display text-xl font-bold text-[#111815] dark:text-[#F1F5F2]">
                    {roomState?.activePrompt
                      ? roomState.activePrompt.title
                      : 'Selecciona y lanza una cápsula para iniciar'}
                  </h2>
                </div>

                {roomState?.activePrompt && (
                  <div className="flex items-center gap-2">
                    {roomState.status === 'voting' && (
                      <button
                        type="button"
                        onClick={() => sendEvent('room:reveal_reflection')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Mostrar Reflexión Institucional
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => sendEvent('room:reset_round')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#111815] dark:text-[#F1F5F2] bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] hover:bg-[#F7F8F7] dark:hover:bg-[#1D2C23] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reiniciar
                    </button>
                  </div>
                )}
              </div>

              {!roomState?.activePrompt ? (
                <div className="py-12 text-center">
                  <p className="text-sm text-[#4A5550] dark:text-[#A7B5AD] max-w-md mx-auto">
                    Comparte el código{' '}
                    <span className="font-mono font-semibold text-[#111815] dark:text-[#F1F5F2]">
                      {roomCode.toUpperCase()}
                    </span>{' '}
                    o el enlace directo con tus aprendices y lanza una cápsula desde el panel
                    izquierdo.
                  </p>
                </div>
              ) : (
                <div className="mt-5 space-y-5">
                  <div className="p-4 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B]">
                    <p className="text-xs text-[#6B7670] dark:text-[#87968E]">
                      {roomState.activePrompt.articleRef}
                    </p>
                    <p className="mt-1.5 text-sm text-[#111815] dark:text-[#F1F5F2] leading-relaxed">
                      {roomState.activePrompt.scenario}
                    </p>
                    <p className="mt-3 text-sm font-semibold text-[#111815] dark:text-[#F1F5F2]">
                      {roomState.activePrompt.question}
                    </p>
                  </div>

                  {/* Real-time Vote Bars */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                      <span>Respuestas recibidas en tiempo real</span>
                      <span className="font-mono tabular-nums font-semibold text-[#111815] dark:text-[#F1F5F2]">
                        {totalVotes} votos
                      </span>
                    </div>

                    {roomState.activePrompt.options.map((opt, idx) => {
                      const count = voteCounts[idx] ?? 0;
                      const pct =
                        totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                      const isRecommended =
                        roomState.status === 'revealed' &&
                        roomState.activePrompt?.recommendedIndex === idx;

                      return (
                        <div
                          key={opt}
                          className={`p-3.5 rounded-lg border ${
                            isRecommended
                              ? 'bg-[var(--sena-soft)] border-[var(--sena-primary)]'
                              : 'bg-white dark:bg-[#17231C] border-[#E2E6E3] dark:border-[#24342B]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 text-sm">
                            <span className="font-medium text-[#111815] dark:text-[#F1F5F2]">
                              {opt}
                              {isRecommended && (
                                <span className="ml-2 text-xs font-semibold text-[var(--sena-accent-text)]">
                                  (Criterio SENA recomendado)
                                </span>
                              )}
                            </span>
                            <span className="font-mono text-xs font-semibold text-[#111815] dark:text-[#F1F5F2] tabular-nums shrink-0">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="mt-2 h-2 w-full bg-[#F0F2F0] dark:bg-[#24342B] rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: isRecommended
                                  ? 'var(--sena-primary)'
                                  : '#6B7670',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {roomState.status === 'revealed' && (
                    <div className="p-4 rounded-lg bg-[var(--sena-soft)] border border-[var(--sena-soft-border)]">
                      <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                        Mensaje clave para sensibilización del grupo
                      </p>
                      <p className="mt-1 text-sm text-[#111815] dark:text-[#F1F5F2] leading-relaxed">
                        {roomState.activePrompt.institutionalTakeaway}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Real-Time Apprentice Reflections Feed */}
            <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 transition-colors duration-300">
              <div className="flex items-center justify-between pb-3 border-b border-[#E2E6E3] dark:border-[#24342B]">
                <h3 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                  Voz del Aprendiz · Compromisos en vivo
                </h3>
                <span className="font-mono text-xs text-[#4A5550] dark:text-[#A7B5AD] tabular-nums">
                  {roomState?.reflections.length ?? 0} aportes
                </span>
              </div>

              {(roomState?.reflections.length ?? 0) === 0 ? (
                <p className="py-6 text-sm text-[#6B7670] dark:text-[#87968E] text-center">
                  Cuando los aprendices envíen su respuesta y reflexión personal, aparecerán aquí en
                  tiempo real.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-[#E2E6E3] dark:divide-[#24342B]">
                  {roomState?.reflections.map((ref) => (
                    <div key={ref.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between text-xs text-[#6B7670] dark:text-[#87968E]">
                        <span className="font-semibold text-[#111815] dark:text-[#F1F5F2]">
                          {ref.participantName}
                        </span>
                        <span className="font-mono tabular-nums">
                          Ficha {ref.ficha}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[#4A5550] dark:text-[#A7B5AD]">{ref.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* APPRENTICE PARTICIPANT VIEW */}
      {/* ================================================================== */}
      {role === 'aprendiz' && (
        <div className="max-w-3xl mx-auto">
          {!hasJoined ? (
            <form
              onSubmit={handleJoinSubmit}
              className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 sm:p-8 space-y-5 transition-colors duration-300"
            >
              <div>
                <h2 className="font-display text-xl font-bold text-[#111815] dark:text-[#F1F5F2]">
                  Ingresar a la sesión de sensibilización
                </h2>
                <p className="mt-1 text-sm text-[#4A5550] dark:text-[#A7B5AD]">
                  Digita tu nombre y el código de sala indicado por tu instructor SENA.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="apr-name"
                    className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                  >
                    Tu nombre completo
                  </label>
                  <input
                    id="apr-name"
                    type="text"
                    required
                    value={participantName}
                    onChange={(e) => setParticipantName(e.target.value)}
                    placeholder="Ej. Camila Andrea Morales"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="apr-ficha"
                    className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                  >
                    Tu ficha
                  </label>
                  <input
                    id="apr-ficha"
                    type="text"
                    required
                    value={ficha}
                    onChange={(e) => setFicha(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="apr-room"
                  className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                >
                  Código de sala
                </label>
                <input
                  id="apr-room"
                  type="text"
                  required
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg cursor-pointer transition-colors"
              >
                Conectar a la sala en vivo
              </button>
            </form>
          ) : !roomState?.activePrompt ? (
            <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-8 text-center space-y-3 transition-colors duration-300">
              <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                Conectado como {participantName} · Ficha {ficha}
              </p>
              <h2 className="font-display text-xl font-bold text-[#111815] dark:text-[#F1F5F2]">
                Esperando que el instructor lance la siguiente cápsula
              </h2>
              <p className="text-sm text-[#4A5550] dark:text-[#A7B5AD]">
                Mantén esta ventana abierta. En cuanto el instructor active un caso de
                sensibilización, aparecerá automáticamente aquí.
              </p>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 sm:p-8 space-y-6 transition-colors duration-300">
              <div>
                <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                  {roomState.activePrompt.topic} · Ronda #{roomState.roundNumber}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-[#111815] dark:text-[#F1F5F2]">
                  {roomState.activePrompt.title}
                </h2>
                <p className="mt-3 p-4 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] text-sm text-[#111815] dark:text-[#F1F5F2] leading-relaxed">
                  {roomState.activePrompt.scenario}
                </p>
              </div>

              {roomState.status === 'voting' ? (
                <form onSubmit={handleSubmitApprenticeResponse} className="space-y-4">
                  <p className="text-sm font-semibold text-[#111815] dark:text-[#F1F5F2]">
                    {roomState.activePrompt.question}
                  </p>
                  <div className="space-y-2.5">
                    {roomState.activePrompt.options.map((opt, idx) => {
                      const active = selectedVoteIndex === idx;
                      return (
                        <label
                          key={opt}
                          className={`flex items-start gap-3 p-4 rounded-lg border text-sm cursor-pointer transition-colors ${
                            active
                              ? 'bg-[var(--sena-soft)] border-[var(--sena-primary)] text-[#111815] dark:text-[#F1F5F2]'
                              : 'bg-white dark:bg-[#17231C] border-[#E2E6E3] dark:border-[#24342B] text-[#111815] dark:text-[#F1F5F2] hover:bg-[#F7F8F7] dark:hover:bg-[#1D2C23]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="live-vote"
                            checked={active}
                            onChange={() => setSelectedVoteIndex(idx)}
                            className="mt-0.5 accent-[var(--sena-primary)]"
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>

                  <div>
                    <label
                      htmlFor="apr-reflection"
                      className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1.5"
                    >
                      {roomState.activePrompt.reflectionPrompt}
                    </label>
                    <input
                      id="apr-reflection"
                      type="text"
                      value={reflectionText}
                      onChange={(e) => setReflectionText(e.target.value)}
                      placeholder="Escribe tu compromiso o reflexión breve..."
                      maxLength={200}
                      className="w-full px-3 py-2 text-sm bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] focus:outline-none focus:border-[var(--sena-primary)]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={selectedVoteIndex === null}
                    className="w-full py-2.5 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg disabled:opacity-40 cursor-pointer transition-colors"
                  >
                    {responseSubmittedRound === roomState.roundNumber
                      ? 'Actualizar mi respuesta en vivo'
                      : 'Enviar respuesta al instructor'}
                  </button>

                  {responseSubmittedRound === roomState.roundNumber && (
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--sena-accent-text)]">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        Respuesta enviada. Espera a que el instructor revele la reflexión
                        institucional.
                      </span>
                    </div>
                  )}
                </form>
              ) : (
                <div className="space-y-5">
                  <div className="p-4 rounded-lg bg-[var(--sena-soft)] border border-[var(--sena-soft-border)]">
                    <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                      Criterio SENA · Reflexión Institucional
                    </p>
                    <p className="mt-1 text-sm text-[#111815] dark:text-[#F1F5F2] leading-relaxed">
                      {roomState.activePrompt.institutionalTakeaway}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <p className="text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD]">
                      Consenso del grupo ({totalVotes} participantes)
                    </p>
                    {roomState.activePrompt.options.map((opt, idx) => {
                      const count = voteCounts[idx] ?? 0;
                      const pct =
                        totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                      const isRec = roomState.activePrompt?.recommendedIndex === idx;
                      return (
                        <div
                          key={opt}
                          className={`p-3 rounded-lg border ${
                            isRec
                              ? 'bg-[var(--sena-soft)] border-[var(--sena-primary)]'
                              : 'bg-[#F7F8F7] dark:bg-[#17231C] border-[#E2E6E3] dark:border-[#24342B]'
                          }`}
                        >
                          <div className="flex justify-between text-xs font-medium text-[#111815] dark:text-[#F1F5F2]">
                            <span>{opt}</span>
                            <span className="font-mono tabular-nums">{pct}%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
