import fs from 'fs';
import path from 'path';

export type CompetencyAxis =
  | 'identidad'
  | 'derechos'
  | 'deberes'
  | 'debido_proceso';

export interface AxisScore {
  correct: number;
  total: number;
  percentage: number;
}

export interface EvaluationRecord {
  id: string;
  apprenticeName: string;
  documentId: string;
  ficha: string;
  program: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  axisBreakdown: Record<CompetencyAxis, AxisScore>;
  createdAt: string;
}

export interface ActiveLivePrompt {
  id: string;
  title: string;
  topic: string;
  articleRef: string;
  scenario: string;
  question: string;
  options: string[];
  recommendedIndex: number | null;
  institutionalTakeaway: string;
  reflectionPrompt: string;
}

export interface RoomParticipant {
  id: string;
  name: string;
  role: 'instructor' | 'aprendiz';
  ficha: string;
  joinedAt: string;
}

export interface RoomReflection {
  id: string;
  participantId: string;
  participantName: string;
  ficha: string;
  text: string;
  createdAt: string;
}

export interface LiveRoomState {
  roomCode: string;
  ficha: string;
  instructorName: string;
  status: 'waiting' | 'voting' | 'revealed';
  roundNumber: number;
  activePrompt: ActiveLivePrompt | null;
  participants: RoomParticipant[];
  votes: Record<string, number>;
  reflections: RoomReflection[];
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'evaluations.json');

const INITIAL_EVALUATIONS: EvaluationRecord[] = [
  {
    id: 'eval-base-1',
    apprenticeName: 'Valentina Rojas Méndez',
    documentId: '1023481920',
    ficha: '2894512',
    program: 'Análisis y Desarrollo de Software',
    score: 9,
    totalQuestions: 10,
    percentage: 90,
    axisBreakdown: {
      identidad: { correct: 3, total: 3, percentage: 100 },
      derechos: { correct: 2, total: 2, percentage: 100 },
      deberes: { correct: 2, total: 3, percentage: 67 },
      debido_proceso: { correct: 2, total: 2, percentage: 100 },
    },
    createdAt: '2026-11-23T09:15:00.000Z',
  },
  {
    id: 'eval-base-2',
    apprenticeName: 'Brayan Stiven Ortiz',
    documentId: '1007542198',
    ficha: '2894512',
    program: 'Análisis y Desarrollo de Software',
    score: 6,
    totalQuestions: 10,
    percentage: 60,
    axisBreakdown: {
      identidad: { correct: 2, total: 3, percentage: 67 },
      derechos: { correct: 2, total: 2, percentage: 100 },
      deberes: { correct: 1, total: 3, percentage: 33 },
      debido_proceso: { correct: 1, total: 2, percentage: 50 },
    },
    createdAt: '2026-11-23T09:24:00.000Z',
  },
  {
    id: 'eval-base-3',
    apprenticeName: 'Laura Camila Pineda',
    documentId: '1031654890',
    ficha: '2894512',
    program: 'Análisis y Desarrollo de Software',
    score: 8,
    totalQuestions: 10,
    percentage: 80,
    axisBreakdown: {
      identidad: { correct: 3, total: 3, percentage: 100 },
      derechos: { correct: 2, total: 2, percentage: 100 },
      deberes: { correct: 2, total: 3, percentage: 67 },
      debido_proceso: { correct: 1, total: 2, percentage: 50 },
    },
    createdAt: '2026-11-23T09:40:00.000Z',
  },
  {
    id: 'eval-base-4',
    apprenticeName: 'Johan Sebastián Herrera',
    documentId: '1014289712',
    ficha: '2894512',
    program: 'Análisis y Desarrollo de Software',
    score: 5,
    totalQuestions: 10,
    percentage: 50,
    axisBreakdown: {
      identidad: { correct: 2, total: 3, percentage: 67 },
      derechos: { correct: 1, total: 2, percentage: 50 },
      deberes: { correct: 1, total: 3, percentage: 33 },
      debido_proceso: { correct: 1, total: 2, percentage: 50 },
    },
    createdAt: '2026-11-23T10:05:00.000Z',
  },
  {
    id: 'eval-base-5',
    apprenticeName: 'Mariana Gómez Castaño',
    documentId: '1054872310',
    ficha: '2901844',
    program: 'Gestión Administrativa',
    score: 9,
    totalQuestions: 10,
    percentage: 90,
    axisBreakdown: {
      identidad: { correct: 3, total: 3, percentage: 100 },
      derechos: { correct: 2, total: 2, percentage: 100 },
      deberes: { correct: 3, total: 3, percentage: 100 },
      debido_proceso: { correct: 1, total: 2, percentage: 50 },
    },
    createdAt: '2026-11-24T08:12:00.000Z',
  },
];

function ensureStoreFile(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(INITIAL_EVALUATIONS, null, 2), 'utf-8');
  }
}

export function readEvaluations(): EvaluationRecord[] {
  ensureStoreFile();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_EVALUATIONS;
  } catch {
    return INITIAL_EVALUATIONS;
  }
}

export function saveEvaluation(record: EvaluationRecord): EvaluationRecord[] {
  const existing = readEvaluations();
  const next = [record, ...existing];
  ensureStoreFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(next, null, 2), 'utf-8');
  return next;
}

export function deleteEvaluation(id: string): EvaluationRecord[] {
  const existing = readEvaluations();
  const next = existing.filter((item) => item.id !== id);
  ensureStoreFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(next, null, 2), 'utf-8');
  return next;
}

export interface CohortAnalytics {
  totalApprentices: number;
  averagePercentage: number;
  passRatePercentage: number;
  appropriationThreshold?: number;
  fichas: string[];
  axisAverages: Record<CompetencyAxis, number>;
  weakestAxis: CompetencyAxis;
  pedagogicalRecommendations: {
    axis: CompetencyAxis;
    priority: 'Alta' | 'Media' | 'Consolidado';
    title: string;
    action: string;
  }[];
}

function clampThreshold(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 70;
  return Math.max(50, Math.min(95, Math.round(num)));
}

export function computeAnalytics(
  records: EvaluationRecord[],
  threshold = 70
): CohortAnalytics {
  const safeThreshold = clampThreshold(threshold);
  const allRecords = readEvaluations();
  const fichas = Array.from(new Set(allRecords.map((r) => r.ficha))).sort();

  const axes: CompetencyAxis[] = ['identidad', 'derechos', 'deberes', 'debido_proceso'];
  const axisAverages: Record<CompetencyAxis, number> = {
    identidad: 0,
    derechos: 0,
    deberes: 0,
    debido_proceso: 0,
  };

  if (records.length === 0) {
    return {
      totalApprentices: 0,
      averagePercentage: 0,
      passRatePercentage: 0,
      appropriationThreshold: safeThreshold,
      fichas,
      axisAverages,
      weakestAxis: 'debido_proceso',
      pedagogicalRecommendations: [],
    };
  }

  const averagePercentage = Math.round(
    records.reduce((acc, r) => acc + r.percentage, 0) / records.length
  );
  const passingCount = records.filter((r) => r.percentage >= safeThreshold).length;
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
    appropriationThreshold: safeThreshold,
    fichas,
    axisAverages,
    weakestAxis,
    pedagogicalRecommendations,
  };
}

// ============================================================================
// PII-Free Per-Ficha Ranking Store (data/rankings.json)
// ============================================================================

export type RankingVisibilityMode = 'completo' | 'solo_top3' | 'oculto';

export interface StoredRankingEntry {
  uid: string;
  aliasPublico: string;
  puntosTotales: number;
  mejorRacha: number;
  insignias: string[];
}

export interface StoredFichaRanking {
  fichaCodigo: string;
  rankingMode: RankingVisibilityMode;
  entries: StoredRankingEntry[];
  updatedAt: string;
}

const RANKINGS_FILE = path.join(DATA_DIR, 'rankings.json');

const INITIAL_RANKINGS: Record<string, StoredFichaRanking> = {
  '2894512': {
    fichaCodigo: '2894512',
    rankingMode: 'completo',
    updatedAt: '2026-11-24T10:00:00.000Z',
    entries: [
      {
        uid: 'fict-2894512-1',
        aliasPublico: 'Aprendiz Ficticio 01 (Sofía V.)',
        puntosTotales: 1125,
        mejorRacha: 7,
        insignias: ['primer_diagnostico', 'embajador_identidad', 'racha_x5', 'apropiacion_total'],
      },
      {
        uid: 'fict-2894512-3',
        aliasPublico: 'Aprendiz Ficticio 03 (Daniela L.)',
        puntosTotales: 950,
        mejorRacha: 4,
        insignias: ['primer_diagnostico', 'embajador_identidad'],
      },
      {
        uid: 'fict-2894512-2',
        aliasPublico: 'Aprendiz Ficticio 02 (Mateo Q.)',
        puntosTotales: 725,
        mejorRacha: 3,
        insignias: ['primer_diagnostico'],
      },
    ],
  },
  '2901844': {
    fichaCodigo: '2901844',
    rankingMode: 'completo',
    updatedAt: '2026-11-24T10:00:00.000Z',
    entries: [
      {
        uid: 'fict-2901844-1',
        aliasPublico: 'Aprendiz Ficticio 04 (Carlos P.)',
        puntosTotales: 1100,
        mejorRacha: 6,
        insignias: ['primer_diagnostico', 'embajador_identidad', 'racha_x5', 'apropiacion_total'],
      },
    ],
  },
};

function ensureRankingsFile(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(RANKINGS_FILE)) {
    fs.writeFileSync(RANKINGS_FILE, JSON.stringify(INITIAL_RANKINGS, null, 2), 'utf-8');
  }
}

function readAllRankings(): Record<string, StoredFichaRanking> {
  ensureRankingsFile();
  try {
    const raw = fs.readFileSync(RANKINGS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Record<string, StoredFichaRanking>;
    return parsed && typeof parsed === 'object' ? parsed : { ...INITIAL_RANKINGS };
  } catch {
    return { ...INITIAL_RANKINGS };
  }
}

function writeAllRankings(map: Record<string, StoredFichaRanking>): void {
  ensureRankingsFile();
  fs.writeFileSync(RANKINGS_FILE, JSON.stringify(map, null, 2), 'utf-8');
}

function sortRankingEntries(entries: StoredRankingEntry[]): StoredRankingEntry[] {
  return entries
    .slice()
    .sort((a, b) => {
      if (b.puntosTotales !== a.puntosTotales) return b.puntosTotales - a.puntosTotales;
      if (b.mejorRacha !== a.mejorRacha) return b.mejorRacha - a.mejorRacha;
      return a.aliasPublico.localeCompare(b.aliasPublico);
    });
}

export function getFichaRankingSnapshot(
  fichaCodigo: string,
  requestedMode?: RankingVisibilityMode
): StoredFichaRanking {
  const all = readAllRankings();
  const existing = all[fichaCodigo];
  const entries = sortRankingEntries(existing?.entries || []);
  return {
    fichaCodigo,
    rankingMode: requestedMode || existing?.rankingMode || 'completo',
    entries,
    updatedAt: existing?.updatedAt || new Date().toISOString(),
  };
}

export function upsertFichaRankingEntry(
  fichaCodigo: string,
  entry: StoredRankingEntry,
  mode?: RankingVisibilityMode
): StoredFichaRanking {
  const all = readAllRankings();
  const current = all[fichaCodigo] || {
    fichaCodigo,
    rankingMode: mode || 'completo',
    entries: [],
    updatedAt: new Date().toISOString(),
  };

  const filtered = current.entries.filter((e) => e.uid !== entry.uid);
  filtered.push(entry);
  const next: StoredFichaRanking = {
    fichaCodigo,
    rankingMode: mode || current.rankingMode || 'completo',
    entries: sortRankingEntries(filtered).slice(0, 60),
    updatedAt: new Date().toISOString(),
  };
  all[fichaCodigo] = next;
  writeAllRankings(all);
  return next;
}

export function syncFichaRankingBoard(
  fichaCodigo: string,
  rankingMode: RankingVisibilityMode,
  entries: StoredRankingEntry[]
): StoredFichaRanking {
  const all = readAllRankings();
  const existing = all[fichaCodigo]?.entries || [];
  const merged = new Map<string, StoredRankingEntry>();
  for (const item of existing) {
    if (item.uid.startsWith('fict-')) {
      merged.set(item.uid, item);
    }
  }
  for (const item of entries) {
    merged.set(item.uid, item);
  }
  const next: StoredFichaRanking = {
    fichaCodigo,
    rankingMode,
    entries: sortRankingEntries(Array.from(merged.values())).slice(0, 60),
    updatedAt: new Date().toISOString(),
  };
  all[fichaCodigo] = next;
  writeAllRankings(all);
  return next;
}

