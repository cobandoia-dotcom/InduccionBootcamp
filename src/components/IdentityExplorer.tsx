import {
  CheckCircle2,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Music,
  PlayCircle,
  Settings2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SENA_HIMNO_STANZAS,
  SENA_SYMBOLS,
  SENA_VALUES,
  type SenaSymbolItem,
} from '../data/senaContent';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeWatchUrl,
  isValidYouTubeVideoId,
} from '../lib/security';
import { INSTITUTIONAL_SYMBOL_META } from '../services/firestoreService';
import type {
  ApprenticeSession,
  AppSection,
  FichaRecord,
  InstitutionalAssetRecord,
  InstitutionalSymbolId,
  TraceabilityEventRecord,
  TraceabilityEventType,
} from '../types/app';

const OFFICIAL_SYMBOL_ORDER: InstitutionalSymbolId[] = [
  'escudo',
  'bandera',
  'logosimbolo',
];

interface IdentityExplorerProps {
  isDark?: boolean;
  apprenticeSession?: ApprenticeSession | null;
  apprenticeTraceability?: TraceabilityEventRecord[];
  fichas?: FichaRecord[];
  selectedFicha?: string;
  isInstructorVerified?: boolean;
  isAdmin?: boolean;
  institutionalAssets?: Partial<Record<InstitutionalSymbolId, InstitutionalAssetRecord>>;
  onSelectFicha?: (ficha: string) => void;
  onNavigate?: (section: AppSection) => void;
  onTrackActivity?: (
    tipoEvento: TraceabilityEventType,
    detalle: string,
    dedupeKey: string
  ) => void;
}

export function IdentityExplorer({
  isDark = false,
  apprenticeSession = null,
  apprenticeTraceability = [],
  fichas = [],
  selectedFicha = 'todas',
  isInstructorVerified = false,
  isAdmin = false,
  institutionalAssets = {},
  onSelectFicha,
  onNavigate,
  onTrackActivity,
}: IdentityExplorerProps) {
  const [selectedSymbolId, setSelectedSymbolId] =
    useState<SenaSymbolItem['id']>('logosimbolo');
  const [selectedStanzaId, setSelectedStanzaId] = useState<string>(
    SENA_HIMNO_STANZAS[0].id
  );
  const [previewFichaCode, setPreviewFichaCode] = useState<string>(() => {
    if (selectedFicha !== 'todas' && fichas.some((f) => f.codigoFicha === selectedFicha)) {
      return selectedFicha;
    }
    return (
      fichas.find(
        (f) =>
          isValidYouTubeVideoId(f.videoPresentacionId) ||
          isValidYouTubeVideoId(f.videoHimnoId)
      )?.codigoFicha ||
      fichas[0]?.codigoFicha ||
      ''
    );
  });
  const [localOpenedVideos, setLocalOpenedVideos] = useState<Record<string, boolean>>({});
  const [localWatchedVideos, setLocalWatchedVideos] = useState<Record<string, boolean>>({});
  const presentacionIframeRef = useRef<HTMLIFrameElement | null>(null);
  const himnoIframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (selectedFicha !== 'todas' && fichas.some((f) => f.codigoFicha === selectedFicha)) {
      setPreviewFichaCode(selectedFicha);
      return;
    }
    if (
      fichas.length > 0 &&
      (!previewFichaCode || !fichas.some((f) => f.codigoFicha === previewFichaCode))
    ) {
      const preferred =
        fichas.find(
          (f) =>
            isValidYouTubeVideoId(f.videoPresentacionId) ||
            isValidYouTubeVideoId(f.videoHimnoId)
        ) ?? fichas[0];
      setPreviewFichaCode(preferred.codigoFicha);
    }
  }, [selectedFicha, fichas, previewFichaCode]);

  const activeInstructorFicha = useMemo(() => {
    if (!isInstructorVerified || fichas.length === 0) return null;
    if (selectedFicha !== 'todas') {
      const direct = fichas.find((f) => f.codigoFicha === selectedFicha);
      if (direct) return direct;
    }
    return fichas.find((f) => f.codigoFicha === previewFichaCode) ?? fichas[0];
  }, [isInstructorVerified, fichas, selectedFicha, previewFichaCode]);

  const activeFichaCode = apprenticeSession
    ? apprenticeSession.fichaCodigo
    : activeInstructorFicha?.codigoFicha || '';
  const activePrograma = apprenticeSession
    ? apprenticeSession.nombrePrograma
    : activeInstructorFicha?.nombrePrograma || '';
  const presentacionVideoId = apprenticeSession
    ? apprenticeSession.videoPresentacionId || ''
    : activeInstructorFicha?.videoPresentacionId || '';
  const himnoVideoId = apprenticeSession
    ? apprenticeSession.videoHimnoId || ''
    : activeInstructorFicha?.videoHimnoId || '';

  const openedVideos = useMemo(() => {
    const presTracked = apprenticeTraceability.some(
      (evt) =>
        evt.tipoEvento === 'video_abierto' &&
        evt.detalle.toLowerCase().includes('presentaci')
    );
    const himnoTracked = apprenticeTraceability.some(
      (evt) =>
        evt.tipoEvento === 'video_abierto' &&
        evt.detalle.toLowerCase().includes('himno')
    );
    return {
      presentacion: Boolean(localOpenedVideos.presentacion || presTracked),
      himno: Boolean(localOpenedVideos.himno || himnoTracked),
    };
  }, [apprenticeTraceability, localOpenedVideos]);

  const watchedVideos = useMemo(() => {
    const presTracked = apprenticeTraceability.some(
      (evt) =>
        evt.tipoEvento === 'video_visto' &&
        evt.detalle.toLowerCase().includes('presentaci')
    );
    const himnoTracked = apprenticeTraceability.some(
      (evt) =>
        evt.tipoEvento === 'video_visto' &&
        evt.detalle.toLowerCase().includes('himno')
    );
    return {
      presentacion: Boolean(localWatchedVideos.presentacion || presTracked),
      himno: Boolean(localWatchedVideos.himno || himnoTracked),
    };
  }, [apprenticeTraceability, localWatchedVideos]);

  const handleMarkVideoOpened = useCallback(
    (kind: 'presentacion' | 'himno', label: string, channel: 'youtube' | 'reproductor') => {
      setLocalOpenedVideos((prev) => ({ ...prev, [kind]: true }));
      if (onTrackActivity) {
        onTrackActivity(
          'video_abierto',
          `Apertura de recurso audiovisual (${
            channel === 'youtube' ? 'enlace YouTube' : 'reproductor integrado'
          }): ${label} (Ficha ${activeFichaCode || 'general'}).`,
          `video-open-${kind}-${activeFichaCode || 'general'}`
        );
      }
    },
    [onTrackActivity, activeFichaCode]
  );

  const handleMarkVideoWatched = (kind: 'presentacion' | 'himno', label: string) => {
    setLocalOpenedVideos((prev) => ({ ...prev, [kind]: true }));
    setLocalWatchedVideos((prev) => ({ ...prev, [kind]: true }));
    if (onTrackActivity) {
      onTrackActivity(
        'video_visto',
        `Visualización efectiva confirmada: ${label} (Ficha ${activeFichaCode || 'general'}).`,
        `video-${kind}-${activeFichaCode || 'general'}`
      );
    }
  };

  useEffect(() => {
    if (!apprenticeSession) return;
    const handleWindowBlur = () => {
      window.setTimeout(() => {
        const activeEl = document.activeElement;
        if (activeEl && activeEl === presentacionIframeRef.current) {
          handleMarkVideoOpened(
            'presentacion',
            'Presentación Institucional SENA',
            'reproductor'
          );
        } else if (activeEl && activeEl === himnoIframeRef.current) {
          handleMarkVideoOpened('himno', 'Himno del SENA', 'reproductor');
        }
      }, 0);
    };
    window.addEventListener('blur', handleWindowBlur);
    return () => window.removeEventListener('blur', handleWindowBlur);
  }, [apprenticeSession, handleMarkVideoOpened]);

  const handleSelectSymbol = (symbolId: SenaSymbolItem['id']) => {
    setSelectedSymbolId(symbolId);
    const matched = SENA_SYMBOLS.find((s) => s.id === symbolId);
    if (onTrackActivity && matched) {
      onTrackActivity(
        'modulo_identidad',
        `Exploró símbolo SENA: ${matched.name}.`,
        `identidad-symbol-${symbolId}`
      );
    }
  };

  const handleSelectStanza = (stanzaId: string) => {
    setSelectedStanzaId(stanzaId);
    const matched = SENA_HIMNO_STANZAS.find((h) => h.id === stanzaId);
    if (onTrackActivity && matched) {
      onTrackActivity(
        'modulo_identidad',
        `Leyó bloque del Himno del SENA: ${matched.title}.`,
        `identidad-stanza-${stanzaId}`
      );
    }
  };

  const activeSymbol =
    SENA_SYMBOLS.find((s) => s.id === selectedSymbolId) ?? SENA_SYMBOLS[0];
  const activeStanza =
    SENA_HIMNO_STANZAS.find((h) => h.id === selectedStanzaId) ??
    SENA_HIMNO_STANZAS[0];

  const svgCardBg = isDark ? '#111A15' : '#FFFFFF';
  const svgStageGrid = isDark ? '#213228' : '#E2E6E3';
  const svgShieldBg = isDark ? '#17231C' : '#F7F8F7';
  const svgStrokeMuted = isDark ? '#32483B' : '#C8D0CB';
  const svgTextPrimary = isDark ? '#F1F5F2' : '#111815';
  const svgTextMuted = isDark ? '#A7B5AD' : '#4A5550';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-12">
      {/* Header */}
      <div className="border-b border-[#E2E6E3] dark:border-[#24342B] pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4 transition-colors duration-300">
        <div>
          <p className="text-xs font-semibold text-[var(--sena-accent-text)] mb-1">
            Módulo 01 · Identidad Institucional SENA
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111815] dark:text-[#F1F5F2]">
            Símbolos, historia y propósito formativo
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#4A5550] dark:text-[#A7B5AD] max-w-3xl">
            Fundado en 1957 por iniciativa de Rodolfo Martínez Tono, el SENA articula formación
            técnica, tecnológica y valores ciudadanos. Haz clic sobre cada elemento del diagrama para
            comprender su significado en tu vida como aprendiz.
          </p>
        </div>

        {activeFichaCode && (
          <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-lg px-4 py-2.5 text-xs shrink-0">
            <p className="text-[#6B7670] dark:text-[#87968E]">
              {isInstructorVerified ? 'Ficha activa en revisión' : 'Ficha vinculada'}
            </p>
            <p className="font-mono font-bold text-[#111815] dark:text-[#F1F5F2]">
              {activeFichaCode}
              {activePrograma ? (
                <span className="font-sans font-normal text-[#4A5550] dark:text-[#A7B5AD]">
                  {' · '}
                  {activePrograma}
                </span>
              ) : null}
            </p>
          </div>
        )}
      </div>

      {/* Two-Zone Interactive Sandbox: Symbols Stage + Concept Deck */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Zone: Interactive Diagram Stage */}
        <div className="lg:col-span-7 bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 flex flex-col justify-between transition-colors duration-300">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E2E6E3] dark:border-[#24342B]">
              <h2 className="font-display text-lg font-semibold text-[#111815] dark:text-[#F1F5F2]">
                Diagrama interactivo de símbolos SENA
              </h2>
              <span className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                Selecciona una región para inspeccionar
              </span>
            </div>

            {/* Interactive SVG Architecture */}
            <div className="mt-5 bg-[#F7F8F7] dark:bg-[#0D1510] border border-[#E2E6E3] dark:border-[#24342B] rounded-lg p-4 sm:p-6 transition-colors duration-300">
              <svg
                viewBox="0 0 640 340"
                className="w-full h-auto"
                role="img"
                aria-label="Diagrama interactivo de símbolos institucionales del SENA"
              >
                <defs>
                  <pattern
                    id="sena-grid"
                    width="32"
                    height="32"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 32 0 L 0 0 0 32"
                      fill="none"
                      stroke={svgStageGrid}
                      strokeWidth="0.7"
                    />
                  </pattern>
                </defs>
                <rect width="640" height="340" fill="url(#sena-grid)" rx="8" />

                {/* Region 1: Bandera SENA (Top Right) */}
                <g
                  onClick={() => handleSelectSymbol('bandera')}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label="Inspeccionar Bandera Blanca y Verde del SENA"
                  aria-pressed={selectedSymbolId === 'bandera'}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectSymbol('bandera');
                    }
                  }}
                >
                  <rect
                    x="410"
                    y="32"
                    width="196"
                    height="122"
                    rx="8"
                    fill={selectedSymbolId === 'bandera' ? 'var(--sena-soft)' : svgCardBg}
                    stroke={selectedSymbolId === 'bandera' ? 'var(--sena-primary)' : svgStrokeMuted}
                    strokeWidth={selectedSymbolId === 'bandera' ? 2.5 : 1.5}
                  />
                  <line
                    x1="428"
                    y1="44"
                    x2="428"
                    y2="144"
                    stroke={svgTextMuted}
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <rect
                    x="432"
                    y="48"
                    width="150"
                    height="78"
                    rx="3"
                    fill="#FFFFFF"
                    stroke={svgStrokeMuted}
                    strokeWidth="1.2"
                  />
                  <circle
                    cx="507"
                    cy="87"
                    r="21"
                    fill="none"
                    stroke="#39A900"
                    strokeWidth="2.5"
                  />
                  <circle cx="507" cy="87" r="7" fill="#1B6B00" />
                  <text
                    x="508"
                    y="142"
                    textAnchor="middle"
                    fill={svgTextMuted}
                    className="text-[11px] font-medium"
                  >
                    Bandera Blanca y Verde
                  </text>
                </g>

                {/* Region 2: Logosímbolo (Bottom Right) */}
                <g
                  onClick={() => handleSelectSymbol('logosimbolo')}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label="Inspeccionar Logosímbolo del SENA"
                  aria-pressed={selectedSymbolId === 'logosimbolo'}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectSymbol('logosimbolo');
                    }
                  }}
                >
                  <rect
                    x="410"
                    y="174"
                    width="196"
                    height="134"
                    rx="8"
                    fill={selectedSymbolId === 'logosimbolo' ? 'var(--sena-soft)' : svgCardBg}
                    stroke={
                      selectedSymbolId === 'logosimbolo' ? 'var(--sena-primary)' : svgStrokeMuted
                    }
                    strokeWidth={selectedSymbolId === 'logosimbolo' ? 2.5 : 1.5}
                  />
                  <circle cx="508" cy="204" r="10" fill="var(--sena-brand)" />
                  <path
                    d="M 468 258 L 496 224 M 508 266 L 508 224 M 548 258 L 520 224"
                    stroke="var(--sena-primary)"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 476 232 L 508 220 L 540 232"
                    fill="none"
                    stroke="var(--sena-brand)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <text
                    x="508"
                    y="293"
                    textAnchor="middle"
                    fill={svgTextPrimary}
                    className="text-[11px] font-semibold"
                  >
                    Logosímbolo · El Aprendiz
                  </text>
                </g>

                {/* Escudo SENA Container (Left) */}
                <g>
                  <rect
                    x="32"
                    y="32"
                    width="348"
                    height="276"
                    rx="10"
                    fill={svgCardBg}
                    stroke={svgStrokeMuted}
                    strokeWidth="1.5"
                  />
                  <text
                    x="206"
                    y="58"
                    textAnchor="middle"
                    fill={svgTextMuted}
                    className="text-[11px] font-semibold"
                  >
                    Escudo Institucional · Tres Sectores Económicos
                  </text>

                  {/* Escudo Outer Shield */}
                  <path
                    d="M 116 78 L 296 78 L 296 196 C 296 244 206 286 206 286 C 206 286 116 244 116 196 Z"
                    fill={svgShieldBg}
                    stroke="var(--sena-primary)"
                    strokeWidth="2.5"
                  />

                  {/* Sub-region: Piñón Dentado (Industria) */}
                  <g
                    onClick={() => handleSelectSymbol('pinon')}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label="Inspeccionar Piñón Dentado del Escudo SENA"
                    aria-pressed={selectedSymbolId === 'pinon'}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectSymbol('pinon');
                      }
                    }}
                  >
                    <circle
                      cx="166"
                      cy="142"
                      r="36"
                      fill={selectedSymbolId === 'pinon' ? 'var(--sena-soft)' : svgCardBg}
                      stroke={
                        selectedSymbolId === 'pinon' ? 'var(--sena-primary)' : svgStrokeMuted
                      }
                      strokeWidth={selectedSymbolId === 'pinon' ? 2.5 : 1.5}
                      strokeDasharray="6 4"
                    />
                    <circle
                      cx="166"
                      cy="142"
                      r="14"
                      fill="none"
                      stroke="var(--sena-primary)"
                      strokeWidth="3.5"
                    />
                    <text
                      x="166"
                      y="194"
                      textAnchor="middle"
                      fill={svgTextPrimary}
                      className="text-[10px] font-semibold"
                    >
                      1. Piñón
                    </text>
                  </g>

                  {/* Sub-region: Caduceo (Comercio y Servicios) */}
                  <g
                    onClick={() => handleSelectSymbol('caduceo')}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label="Inspeccionar Caduceo del Escudo SENA"
                    aria-pressed={selectedSymbolId === 'caduceo'}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectSymbol('caduceo');
                      }
                    }}
                  >
                    <circle
                      cx="246"
                      cy="142"
                      r="36"
                      fill={selectedSymbolId === 'caduceo' ? 'var(--sena-soft)' : svgCardBg}
                      stroke={
                        selectedSymbolId === 'caduceo' ? 'var(--sena-primary)' : svgStrokeMuted
                      }
                      strokeWidth={selectedSymbolId === 'caduceo' ? 2.5 : 1.5}
                    />
                    <line
                      x1="246"
                      y1="118"
                      x2="246"
                      y2="166"
                      stroke="var(--sena-primary)"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 234 128 C 246 122, 246 122, 258 128 M 236 144 C 246 136, 246 152, 256 144"
                      fill="none"
                      stroke="var(--sena-brand)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <text
                      x="246"
                      y="194"
                      textAnchor="middle"
                      fill={svgTextPrimary}
                      className="text-[10px] font-semibold"
                    >
                      2. Caduceo
                    </text>
                  </g>

                  {/* Sub-region: Ramo de Café (Sector Primario) */}
                  <g
                    onClick={() => handleSelectSymbol('cafe')}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label="Inspeccionar Ramo de Café del Escudo SENA"
                    aria-pressed={selectedSymbolId === 'cafe'}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectSymbol('cafe');
                      }
                    }}
                  >
                    <rect
                      x="148"
                      y="206"
                      width="116"
                      height="52"
                      rx="22"
                      fill={selectedSymbolId === 'cafe' ? 'var(--sena-soft)' : svgCardBg}
                      stroke={selectedSymbolId === 'cafe' ? 'var(--sena-primary)' : svgStrokeMuted}
                      strokeWidth={selectedSymbolId === 'cafe' ? 2.5 : 1.5}
                    />
                    <path
                      d="M 178 232 Q 206 212 234 232"
                      fill="none"
                      stroke="var(--sena-primary)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <circle cx="192" cy="227" r="4" fill="var(--sena-brand)" />
                    <circle cx="206" cy="223" r="4" fill="var(--sena-brand)" />
                    <circle cx="220" cy="227" r="4" fill="var(--sena-brand)" />
                    <text
                      x="206"
                      y="249"
                      textAnchor="middle"
                      fill={svgTextPrimary}
                      className="text-[10px] font-semibold"
                    >
                      3. Ramo de Café
                    </text>
                  </g>
                </g>
              </svg>
            </div>
          </div>

          {/* Selector Buttons below diagram */}
          <div className="mt-4 flex flex-wrap gap-2">
            {SENA_SYMBOLS.map((item) => {
              const active = item.id === selectedSymbolId;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectSymbol(item.id)}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--sena-primary)] text-[var(--sena-primary-fg)] border-[var(--sena-primary)]'
                      : 'bg-[#F7F8F7] dark:bg-[#17231C] text-[#4A5550] dark:text-[#A7B5AD] border-[#E2E6E3] dark:border-[#24342B] hover:text-[#111815] dark:hover:text-[#F1F5F2] hover:bg-white dark:hover:bg-[#1D2C23]'
                  }`}
                >
                  {item.svgRegionLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Zone: Concept Deck */}
        <div className="lg:col-span-5 bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 flex flex-col justify-between transition-colors duration-300">
          <div>
            <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
              {activeSymbol.category}
            </p>
            <h3 className="mt-2 font-display text-2xl font-bold text-[#111815] dark:text-[#F1F5F2]">
              {activeSymbol.name}
            </h3>

            <div className="mt-5 space-y-5">
              <div>
                <h4 className="text-xs font-semibold text-[#4A5550] dark:text-[#A7B5AD] uppercase tracking-wider">
                  Significado institucional
                </h4>
                <p className="mt-1.5 text-sm text-[#111815] dark:text-[#F1F5F2] leading-relaxed">
                  {activeSymbol.meaning}
                </p>
              </div>

              <div className="pt-4 border-t border-[#E2E6E3] dark:border-[#24342B]">
                <h4 className="text-xs font-semibold text-[var(--sena-accent-text)] uppercase tracking-wider">
                  Aplicación en tu vida como aprendiz
                </h4>
                <p className="mt-1.5 text-sm text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed">
                  {activeSymbol.apprenticeConnection}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-[#E2E6E3] dark:border-[#24342B] grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-[#6B7670] dark:text-[#87968E]">Creación del SENA</p>
              <p className="font-mono text-base font-semibold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                21 jun 1957
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B7670] dark:text-[#87968E]">Principio pedagógico</p>
              <p className="font-display text-base font-semibold text-[#111815] dark:text-[#F1F5F2]">
                Aprender haciendo
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Imágenes Oficiales Verificadas del SENA */}
      <section
        aria-labelledby="titulo-imagenes-oficiales"
        className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-5 sm:p-8 space-y-6 transition-colors duration-300"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#E2E6E3] dark:border-[#24342B]">
          <div>
            <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
              Identidad visual oficial SENA
            </p>
            <h2
              id="titulo-imagenes-oficiales"
              className="mt-1 font-display text-xl font-bold text-[#111815] dark:text-[#F1F5F2]"
            >
              Escudo, Bandera y Logosímbolo institucionales
            </h2>
            <p className="mt-1 text-sm text-[#4A5550] dark:text-[#A7B5AD]">
              Espacio reservado exclusivamente para las imágenes oficiales verificadas del Manual
              de Identidad Visual del SENA cargadas por el administrador.
            </p>
          </div>
          {isAdmin && onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('fichas')}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--sena-accent-text)] bg-[var(--sena-soft)] border border-[var(--sena-soft-border)] rounded-lg hover:opacity-90 cursor-pointer shrink-0"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Gestionar imágenes oficiales
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {OFFICIAL_SYMBOL_ORDER.map((symbolId) => {
            const meta = INSTITUTIONAL_SYMBOL_META[symbolId];
            const asset = institutionalAssets[symbolId];

            return (
              <article
                key={symbolId}
                className="bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#111815] dark:text-[#F1F5F2]">
                      {meta.title}
                    </h3>
                    <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD] mt-0.5">
                      {meta.subtitle}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                      asset
                        ? 'bg-[#ECFDF5] dark:bg-[#12261C] text-[#1B6B00] dark:text-[#4ED10A]'
                        : 'bg-white dark:bg-[#111A15] text-[#6B7670] dark:text-[#87968E] border border-[#E2E6E3] dark:border-[#24342B]'
                    }`}
                  >
                    {asset ? 'Oficial verificada' : 'Pendiente'}
                  </span>
                </div>

                {asset ? (
                  <div className="space-y-2">
                    <div className="h-44 rounded-lg border border-[#E2E6E3] dark:border-[#24342B] bg-white dark:bg-[#111A15] flex items-center justify-center p-3 overflow-hidden">
                      <img
                        src={asset.imageDataUrl}
                        alt={meta.title}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    {asset.sourceNote && (
                      <p className="text-[11px] text-[#6B7670] dark:text-[#87968E]">
                        Fuente: {asset.sourceNote}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="h-44 rounded-lg border border-dashed border-[#D4DAD6] dark:border-[#2E4237] bg-white dark:bg-[#111A15] p-4 flex flex-col items-center justify-center text-center gap-2">
                    <ImageIcon
                      className="w-6 h-6 text-[#6B7670] dark:text-[#87968E]"
                      aria-hidden="true"
                    />
                    <p className="text-xs font-semibold text-[#111815] dark:text-[#F1F5F2]">
                      Imagen oficial pendiente de carga por el administrador
                    </p>
                    <p className="text-[11px] text-[#4A5550] dark:text-[#A7B5AD]">
                      No se muestran emblemas simulados para garantizar autenticidad institucional.
                    </p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Recursos Audiovisuales Configurables por Ficha */}
      <section
        aria-labelledby="titulo-recursos-audiovisuales"
        className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-5 sm:p-8 space-y-6 transition-colors duration-300"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#E2E6E3] dark:border-[#24342B]">
          <div>
            <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
              Recursos audiovisuales por ficha
            </p>
            <h2
              id="titulo-recursos-audiovisuales"
              className="mt-1 font-display text-xl font-bold text-[#111815] dark:text-[#F1F5F2]"
            >
              Presentación institucional e Himno del SENA
            </h2>
            <p className="mt-1 text-sm text-[#4A5550] dark:text-[#A7B5AD]">
              {activeFichaCode
                ? `Visualizando enlaces configurados para la ficha ${activeFichaCode}${
                    activePrograma ? ` · ${activePrograma}` : ''
                  }.`
                : 'Ingresa con tu ficha o como instructor para cargar los enlaces de YouTube configurados por grupo.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isInstructorVerified && fichas.length > 0 && (
              <div className="flex items-center gap-2">
                <label
                  htmlFor="identity-ficha-select"
                  className="text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD]"
                >
                  Ficha:
                </label>
                <select
                  id="identity-ficha-select"
                  value={activeFichaCode}
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    setPreviewFichaCode(nextCode);
                    if (onSelectFicha) {
                      onSelectFicha(nextCode);
                    }
                  }}
                  className="min-h-[40px] px-3 py-1.5 text-xs font-mono font-semibold bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
                >
                  {fichas.map((f) => {
                    const hasAnyVideo =
                      isValidYouTubeVideoId(f.videoPresentacionId) ||
                      isValidYouTubeVideoId(f.videoHimnoId);
                    return (
                      <option key={f.codigoFicha} value={f.codigoFicha}>
                        {f.codigoFicha} · {f.jornada} ({hasAnyVideo ? 'Con videos' : 'Sin enlaces'})
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {isInstructorVerified && onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('fichas')}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--sena-accent-text)] bg-[var(--sena-soft)] border border-[var(--sena-soft-border)] rounded-lg hover:opacity-90 cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" />
                Configurar videos en Fichas
              </button>
            )}

            {!activeFichaCode && onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('acceso')}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg cursor-pointer"
              >
                Ingresar con ficha
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card 1: Presentación Institucional */}
          <article className="bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[var(--sena-soft)] border border-[var(--sena-soft-border)] flex items-center justify-center shrink-0">
                  <Film className="w-4 h-4 text-[var(--sena-accent-text)]" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#111815] dark:text-[#F1F5F2]">
                    Presentación Institucional SENA
                  </h3>
                  <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                    Video oficial de bienvenida y misión institucional
                  </p>
                </div>
              </div>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                  isValidYouTubeVideoId(presentacionVideoId)
                    ? 'bg-[#ECFDF5] dark:bg-[#12261C] text-[#1B6B00] dark:text-[#4ED10A]'
                    : 'bg-white dark:bg-[#111A15] text-[#6B7670] dark:text-[#87968E] border border-[#E2E6E3] dark:border-[#24342B]'
                }`}
              >
                {isValidYouTubeVideoId(presentacionVideoId) ? 'Disponible' : 'Sin configurar'}
              </span>
            </div>

            {isValidYouTubeVideoId(presentacionVideoId) ? (
              <div className="space-y-3">
                <div className="aspect-video w-full rounded-lg overflow-hidden bg-black border border-[#E2E6E3] dark:border-[#24342B]">
                  <iframe
                    ref={presentacionIframeRef}
                    className="w-full h-full"
                    src={buildYouTubeEmbedUrl(presentacionVideoId)}
                    title={`Video de Presentación Institucional SENA - Ficha ${activeFichaCode}`}
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                {apprenticeSession && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div
                      className={`px-2.5 py-1.5 rounded-md border flex items-center gap-1.5 ${
                        openedVideos.presentacion
                          ? 'bg-white dark:bg-[#111A15] border-[var(--sena-soft-border)] text-[var(--sena-accent-text)] font-semibold'
                          : 'bg-white/70 dark:bg-[#111A15]/60 border-[#E2E6E3] dark:border-[#24342B] text-[#6B7670] dark:text-[#87968E]'
                      }`}
                    >
                      <PlayCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Apertura:{' '}
                        {openedVideos.presentacion ? 'Registrada' : 'Pendiente (al abrir video)'}
                      </span>
                    </div>
                    <div
                      className={`px-2.5 py-1.5 rounded-md border flex items-center gap-1.5 ${
                        watchedVideos.presentacion
                          ? 'bg-[#ECFDF5] dark:bg-[#12261C] border-[#1B6B00]/30 text-[#1B6B00] dark:text-[#4ED10A] font-semibold'
                          : 'bg-white/70 dark:bg-[#111A15]/60 border-[#E2E6E3] dark:border-[#24342B] text-[#6B7670] dark:text-[#87968E]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Visualización efectiva:{' '}
                        {watchedVideos.presentacion ? 'Confirmada' : 'Por confirmar'}
                      </span>
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {apprenticeSession ? (
                    <button
                      type="button"
                      onClick={() =>
                        handleMarkVideoWatched('presentacion', 'Presentación Institucional SENA')
                      }
                      className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                        watchedVideos.presentacion
                          ? 'bg-[#ECFDF5] dark:bg-[#12261C] border-[#1B6B00]/30 text-[#1B6B00] dark:text-[#4ED10A]'
                          : 'bg-white dark:bg-[#111A15] border-[#D4DAD6] dark:border-[#24342B] text-[#111815] dark:text-[#F1F5F2] hover:border-[var(--sena-primary)]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {watchedVideos.presentacion
                        ? 'Visualización efectiva confirmada'
                        : 'Confirmar visualización efectiva'}
                    </button>
                  ) : (
                    <span className="text-xs text-[#6B7670] dark:text-[#87968E] font-mono">
                      ID: {presentacionVideoId}
                    </span>
                  )}
                  <a
                    href={buildYouTubeWatchUrl(presentacionVideoId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      if (apprenticeSession) {
                        handleMarkVideoOpened(
                          'presentacion',
                          'Presentación Institucional SENA',
                          'youtube'
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--sena-accent-text)] hover:underline"
                  >
                    Abrir en YouTube
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="aspect-video w-full rounded-lg border border-dashed border-[#D4DAD6] dark:border-[#2E4237] bg-white dark:bg-[#111A15] p-6 flex flex-col items-center justify-center text-center gap-2">
                <Film className="w-7 h-7 text-[#6B7670] dark:text-[#87968E]" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#111815] dark:text-[#F1F5F2]">
                  Enlace aún no configurado para la ficha {activeFichaCode || 'seleccionada'}
                </p>
                <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD] max-w-sm">
                  El instructor puede pegar el enlace verificado de YouTube desde el panel de
                  Fichas cuando esté disponible.
                </p>
              </div>
            )}
          </article>

          {/* Card 2: Himno del SENA */}
          <article className="bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[var(--sena-soft)] border border-[var(--sena-soft-border)] flex items-center justify-center shrink-0">
                  <Music className="w-4 h-4 text-[var(--sena-accent-text)]" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#111815] dark:text-[#F1F5F2]">
                    Video · Himno del SENA
                  </h3>
                  <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                    Interpretación audiovisual institucional configurable por ficha
                  </p>
                </div>
              </div>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                  isValidYouTubeVideoId(himnoVideoId)
                    ? 'bg-[#ECFDF5] dark:bg-[#12261C] text-[#1B6B00] dark:text-[#4ED10A]'
                    : 'bg-white dark:bg-[#111A15] text-[#6B7670] dark:text-[#87968E] border border-[#E2E6E3] dark:border-[#24342B]'
                }`}
              >
                {isValidYouTubeVideoId(himnoVideoId) ? 'Disponible' : 'Sin configurar'}
              </span>
            </div>

            {isValidYouTubeVideoId(himnoVideoId) ? (
              <div className="space-y-3">
                <div className="aspect-video w-full rounded-lg overflow-hidden bg-black border border-[#E2E6E3] dark:border-[#24342B]">
                  <iframe
                    ref={himnoIframeRef}
                    className="w-full h-full"
                    src={buildYouTubeEmbedUrl(himnoVideoId)}
                    title={`Video del Himno del SENA - Ficha ${activeFichaCode}`}
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                {apprenticeSession && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div
                      className={`px-2.5 py-1.5 rounded-md border flex items-center gap-1.5 ${
                        openedVideos.himno
                          ? 'bg-white dark:bg-[#111A15] border-[var(--sena-soft-border)] text-[var(--sena-accent-text)] font-semibold'
                          : 'bg-white/70 dark:bg-[#111A15]/60 border-[#E2E6E3] dark:border-[#24342B] text-[#6B7670] dark:text-[#87968E]'
                      }`}
                    >
                      <PlayCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Apertura:{' '}
                        {openedVideos.himno ? 'Registrada' : 'Pendiente (al abrir video)'}
                      </span>
                    </div>
                    <div
                      className={`px-2.5 py-1.5 rounded-md border flex items-center gap-1.5 ${
                        watchedVideos.himno
                          ? 'bg-[#ECFDF5] dark:bg-[#12261C] border-[#1B6B00]/30 text-[#1B6B00] dark:text-[#4ED10A] font-semibold'
                          : 'bg-white/70 dark:bg-[#111A15]/60 border-[#E2E6E3] dark:border-[#24342B] text-[#6B7670] dark:text-[#87968E]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Visualización efectiva:{' '}
                        {watchedVideos.himno ? 'Confirmada' : 'Por confirmar'}
                      </span>
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {apprenticeSession ? (
                    <button
                      type="button"
                      onClick={() => handleMarkVideoWatched('himno', 'Himno del SENA')}
                      className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                        watchedVideos.himno
                          ? 'bg-[#ECFDF5] dark:bg-[#12261C] border-[#1B6B00]/30 text-[#1B6B00] dark:text-[#4ED10A]'
                          : 'bg-white dark:bg-[#111A15] border-[#D4DAD6] dark:border-[#24342B] text-[#111815] dark:text-[#F1F5F2] hover:border-[var(--sena-primary)]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {watchedVideos.himno
                        ? 'Visualización efectiva confirmada'
                        : 'Confirmar visualización efectiva'}
                    </button>
                  ) : (
                    <span className="text-xs text-[#6B7670] dark:text-[#87968E] font-mono">
                      ID: {himnoVideoId}
                    </span>
                  )}
                  <a
                    href={buildYouTubeWatchUrl(himnoVideoId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      if (apprenticeSession) {
                        handleMarkVideoOpened('himno', 'Himno del SENA', 'youtube');
                      }
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--sena-accent-text)] hover:underline"
                  >
                    Abrir en YouTube
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="aspect-video w-full rounded-lg border border-dashed border-[#D4DAD6] dark:border-[#2E4237] bg-white dark:bg-[#111A15] p-6 flex flex-col items-center justify-center text-center gap-2">
                <Music className="w-7 h-7 text-[#6B7670] dark:text-[#87968E]" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#111815] dark:text-[#F1F5F2]">
                  Enlace del himno pendiente por configurar en ficha {activeFichaCode || 'seleccionada'}
                </p>
                <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD] max-w-sm">
                  Mientras el instructor vincula el video oficial de YouTube para esta ficha,
                  puedes explorar la letra y reflexión pedagógica por bloques a continuación.
                </p>
              </div>
            )}
          </article>
        </div>
      </section>

      {/* Himno del SENA Interactive Reflection */}
      <section className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 sm:p-8 transition-colors duration-300">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#E2E6E3] dark:border-[#24342B]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#111815] dark:text-[#F1F5F2]">
              Himno del SENA · Lectura reflexiva por bloques
            </h2>
            <p className="mt-1 text-sm text-[#4A5550] dark:text-[#A7B5AD]">
              Selecciona cada sección del himno para trabajar su sentido social durante la inducción.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F0F2F0] dark:bg-[#17231C] rounded-lg self-start max-w-full">
            {SENA_HIMNO_STANZAS.map((stanza, index) => {
              const active = stanza.id === selectedStanzaId;
              return (
                <button
                  key={stanza.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectStanza(stanza.id)}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#24342B] text-[#111815] dark:text-[#F1F5F2] shadow-xs'
                      : 'text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2]'
                  }`}
                >
                  {index === 0 ? 'Coro' : `Estrofa ${index}`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] rounded-lg p-5 transition-colors duration-300">
            <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
              {activeStanza.title}
            </p>
            <blockquote className="mt-3 font-display text-lg font-medium text-[#111815] dark:text-[#F1F5F2] leading-relaxed italic">
              “{activeStanza.excerpt}”
            </blockquote>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#111815] dark:text-[#F1F5F2]">
                Sentido para la Formación Profesional Integral
              </h3>
              <p className="mt-1 text-sm text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed">
                {activeStanza.pedagogicalMeaning}
              </p>
            </div>
            <div className="pt-4 border-t border-[#E2E6E3] dark:border-[#24342B]">
              <h3 className="text-sm font-semibold text-[var(--sena-accent-text)]">
                Pregunta detonante para sensibilización en clase
              </h3>
              <p className="mt-1 text-sm text-[#111815] dark:text-[#F1F5F2] leading-relaxed">
                {activeStanza.reflectionQuestion}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Valores Institucionales */}
      <section>
        <h2 className="font-display text-xl font-bold text-[#111815] dark:text-[#F1F5F2]">
          Valores de integridad y compromiso SENA
        </h2>
        <p className="mt-1 text-sm text-[#4A5550] dark:text-[#A7B5AD]">
          Referentes éticos que orientan la conducta del aprendiz en etapa lectiva y productiva.
        </p>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {SENA_VALUES.map((val, idx) => (
            <div
              key={val.title}
              className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-5 transition-colors duration-300"
            >
              <div className="flex items-center justify-between text-xs text-[#6B7670] dark:text-[#87968E] font-mono">
                <span>0{idx + 1}</span>
                <span>Valor SENA</span>
              </div>
              <h3 className="mt-2 font-display text-lg font-semibold text-[#111815] dark:text-[#F1F5F2]">
                {val.title}
              </h3>
              <p className="mt-1.5 text-sm text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed">
                {val.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
