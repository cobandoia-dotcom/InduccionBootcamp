import type { CompetencyAxis } from '../data/senaContent';

export type ThemeMode = 'light' | 'dark';

export type SenaPalette = 'verde' | 'azul' | 'naranja';

export type UserRole = 'instructor' | 'aprendiz' | null;

export type AppSection =
  | 'inicio'
  | 'acceso'
  | 'identidad'
  | 'reglamento'
  | 'evaluacion'
  | 'fichas'
  | 'trazabilidad'
  | 'sala';

export type TraceabilityEventType =
  | 'ingreso_plataforma'
  | 'modulo_identidad'
  | 'video_abierto'
  | 'video_visto'
  | 'caso_reglamento'
  | 'evaluacion_completada'
  | 'participacion_sala';

export type InstitutionalSymbolId = 'escudo' | 'bandera' | 'logosimbolo';

export interface InstitutionalAssetRecord {
  symbolId: InstitutionalSymbolId;
  title: string;
  imageDataUrl: string;
  sourceNote: string;
  updatedByUid: string;
  updatedAt: string;
}

export interface ApprenticeManualConfigRecord {
  configId: 'manual_audiovisual_aprendiz';
  driveUrl: string;
  updatedByUid: string;
  updatedAt: string;
}

export interface TraceabilityEventRecord {
  id: string;
  uid: string;
  instructorUid: string;
  fichaCodigo: string;
  documentId: string;
  nombreAprendiz: string;
  tipoEvento: TraceabilityEventType;
  detalle: string;
  createdAt: string;
}

export type FichaModalidad = 'Presencial' | 'Virtual' | 'A distancia';

export type FichaJornada =
  | 'Diurna'
  | 'Nocturna'
  | 'Mixta'
  | 'Fines de Semana'
  | 'No aplica';

export interface FichaRecord {
  codigoFicha: string;
  nombrePrograma: string;
  centroFormacion: string;
  regional?: string;
  modalidad?: FichaModalidad;
  jornada: FichaJornada;
  fechaInicio?: string;
  fechaFin?: string;
  estado: 'activa' | 'cerrada';
  instructorUid: string;
  instructorName: string;
  aulaAccessCode: string;
  rankingMode: 'completo' | 'solo_top3' | 'oculto';
  videoPresentacionId?: string;
  videoHimnoId?: string;
  evaluacionAbierta: boolean;
  umbralApropiacion?: number;
  aprendicesCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthorizedInstructorRecord {
  email: string;
  displayName: string;
  active: boolean;
  addedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export type SenaBadgeId =
  | 'primer_diagnostico'
  | 'embajador_identidad'
  | 'guardian_reglamento'
  | 'racha_x5'
  | 'apropiacion_total'
  | 'voz_activa';

export interface ApprenticeMemberRecord {
  uid: string;
  fichaCodigo: string;
  docKey: string;
  documentId: string;
  nombreCompleto: string;
  puntosTotales: number;
  mejorRacha: number;
  insignias: string[];
  modulosCompletados?: string[];
  lastEvalId?: string;
  pinResetRequired: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApprenticeSession {
  uid: string;
  fichaCodigo: string;
  nombrePrograma: string;
  centroFormacion: string;
  regional?: string;
  modalidad?: FichaModalidad;
  jornada: string;
  fechaInicio?: string;
  fechaFin?: string;
  estadoFicha: 'activa' | 'cerrada';
  evaluacionAbierta: boolean;
  umbralApropiacion?: number;
  rankingMode?: FichaRecord['rankingMode'];
  videoPresentacionId?: string;
  videoHimnoId?: string;
  instructorUid: string;
  instructorName: string;
  documentId: string;
  nombreCompleto: string;
  puntosTotales: number;
  mejorRacha: number;
  insignias: string[];
  modulosCompletados?: string[];
  lastEvalId?: string;
}

export interface InstructorSessionState {
  uid: string;
  email: string;
  displayName: string;
  isAdmin: boolean;
  authorized: boolean;
  pinVerified: boolean;
  sessionToken: string | null;
}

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
  rachaMaxima?: number;
  puntosGamificados?: number;
  bonoRacha?: number;
  insignias?: string[];
  axisBreakdown: Record<CompetencyAxis, AxisScore>;
  createdAt: string;
}

export interface RankingEntry {
  uid: string;
  aliasPublico: string;
  puntosTotales: number;
  mejorRacha: number;
  insignias: string[];
}

export interface RankingBoardState {
  fichaCodigo: string;
  rankingMode: FichaRecord['rankingMode'];
  entries: RankingEntry[];
  myRank: number | null;
  myEntry: RankingEntry | null;
  totalParticipants: number;
  updatedAt: string;
}

export interface DiagnosticGradeResult {
  score: number;
  totalQuestions: number;
  percentage: number;
  rachaMaxima: number;
  bonoRacha: number;
  puntosGamificados: number;
  insignias: SenaBadgeId[];
  axisBreakdown: Record<CompetencyAxis, AxisScore>;
  questionResults: {
    id: string;
    isCorrect: boolean;
    chosenIndex: number;
    correctIndex: number;
  }[];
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
