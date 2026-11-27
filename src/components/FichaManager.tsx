import type { User } from 'firebase/auth';
import {
  Calendar,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Filter,
  FolderPlus,
  Image as ImageIcon,
  KeyRound,
  PencilLine,
  PlayCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  buildYouTubeWatchUrl,
  isValidGoogleDriveUrl,
  isValidYouTubeVideoId,
  validateGoogleDriveResourceUrl,
} from '../lib/security';
import {
  addAuthorizedInstructor,
  createFicha,
  deleteApprenticeManualConfig,
  deleteInstitutionalAsset,
  fetchFichaApprentices,
  INSTITUTIONAL_SYMBOL_META,
  listAuthorizedInstructors,
  resetApprenticePin,
  saveApprenticeManualConfig,
  saveInstitutionalAsset,
  syncFichaRankingBoardSnapshot,
  toggleAuthorizedInstructor,
  updateFichaConfig,
} from '../services/firestoreService';
import type {
  ApprenticeManualConfigRecord,
  ApprenticeMemberRecord,
  AuthorizedInstructorRecord,
  FichaRecord,
  InstitutionalAssetRecord,
  InstitutionalSymbolId,
  InstructorSessionState,
} from '../types/app';

const SYMBOL_IDS: InstitutionalSymbolId[] = ['escudo', 'bandera', 'logosimbolo'];

async function compressInstitutionalImageToDataUrl(file: File): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Formato no admitido. Usa una imagen oficial en PNG, JPG o WebP.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo leer el archivo de imagen seleccionado.'));
      el.src = objectUrl;
    });

    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Tu navegador no permite procesar imágenes en lienzo.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    if (file.type === 'image/png') {
      const pngUrl = canvas.toDataURL('image/png');
      if (pngUrl.length <= 480000) return pngUrl;
    }

    const webpHigh = canvas.toDataURL('image/webp', 0.9);
    if (webpHigh.length <= 480000) return webpHigh;

    const webpMed = canvas.toDataURL('image/webp', 0.78);
    if (webpMed.length <= 480000) return webpMed;

    const jpegFallback = canvas.toDataURL('image/jpeg', 0.82);
    if (jpegFallback.length <= 550000) return jpegFallback;

    throw new Error('La imagen excede el tamaño máximo permitido incluso tras compresión.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

interface FichaManagerProps {
  firebaseUser: User;
  instructorSession: InstructorSessionState;
  fichas: FichaRecord[];
  selectedFicha: string;
  institutionalAssets?: Partial<Record<InstitutionalSymbolId, InstitutionalAssetRecord>>;
  apprenticeManualConfig?: ApprenticeManualConfigRecord | null;
  onSelectFicha: (ficha: string) => void;
  onRefreshCloud: () => Promise<void>;
  onRefreshInstitutionalAssets?: () => Promise<void>;
  onRefreshApprenticeManualConfig?: () => Promise<void>;
}

export function FichaManager({
  firebaseUser,
  instructorSession,
  fichas,
  selectedFicha,
  institutionalAssets = {},
  apprenticeManualConfig = null,
  onSelectFicha,
  onRefreshCloud,
  onRefreshInstitutionalAssets,
  onRefreshApprenticeManualConfig,
}: FichaManagerProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newCodigo, setNewCodigo] = useState('');
  const [newPrograma, setNewPrograma] = useState('');
  const [newRegional, setNewRegional] = useState('Regional Antioquia');
  const [newCentro, setNewCentro] = useState('Centro de Servicios y Gestión Empresarial');
  const [newModalidad, setNewModalidad] = useState<FichaRecord['modalidad']>('Presencial');
  const [newJornada, setNewJornada] = useState<FichaRecord['jornada']>('Diurna');
  const [newFechaInicio, setNewFechaInicio] = useState('');
  const [newFechaFin, setNewFechaFin] = useState('');
  const [newUmbralApropiacion, setNewUmbralApropiacion] = useState(70);
  const [newAulaCode, setNewAulaCode] = useState('');
  const [newRankingMode, setNewRankingMode] =
    useState<FichaRecord['rankingMode']>('completo');
  const [newVideoPresentacionUrl, setNewVideoPresentacionUrl] = useState('');
  const [newVideoHimnoUrl, setNewVideoHimnoUrl] = useState('');
  const [newEvalAbierta, setNewEvalAbierta] = useState(true);
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Search & multificha filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterModalidad, setFilterModalidad] = useState<string>('todas');
  const [filterRegional, setFilterRegional] = useState<string>('todas');
  const [filterEstado, setFilterEstado] = useState<string>('todas');

  const [revealedCodes, setRevealedCodes] = useState<Record<string, boolean>>({});
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [editingCodeFicha, setEditingCodeFicha] = useState<string | null>(null);
  const [nextAulaCodeInput, setNextAulaCodeInput] = useState('');
  const [editingVideosFicha, setEditingVideosFicha] = useState<string | null>(null);
  const [videoPresentacionInput, setVideoPresentacionInput] = useState('');
  const [videoHimnoInput, setVideoHimnoInput] = useState('');
  const [savingVideosFicha, setSavingVideosFicha] = useState<string | null>(null);

  // Inline full metadata editor per ficha
  const [editingMetaFicha, setEditingMetaFicha] = useState<string | null>(null);
  const [editPrograma, setEditPrograma] = useState('');
  const [editRegional, setEditRegional] = useState('');
  const [editCentro, setEditCentro] = useState('');
  const [editModalidad, setEditModalidad] = useState<FichaRecord['modalidad']>('Presencial');
  const [editJornada, setEditJornada] = useState<FichaRecord['jornada']>('Diurna');
  const [editFechaInicio, setEditFechaInicio] = useState('');
  const [editFechaFin, setEditFechaFin] = useState('');
  const [editUmbral, setEditUmbral] = useState(70);
  const [savingMetaFicha, setSavingMetaFicha] = useState<string | null>(null);

  // Apprentices inside inspected ficha
  const [inspectedFicha, setInspectedFicha] = useState<string>(
    selectedFicha !== 'todas' ? selectedFicha : fichas[0]?.codigoFicha || ''
  );
  const [apprentices, setApprentices] = useState<ApprenticeMemberRecord[]>([]);
  const [loadingApprentices, setLoadingApprentices] = useState(false);

  // Admin-only allowlist management
  const [authorizedList, setAuthorizedList] = useState<AuthorizedInstructorRecord[]>([]);
  const [newInstEmail, setNewInstEmail] = useState('');
  const [newInstName, setNewInstName] = useState('');
  const [savingInst, setSavingInst] = useState(false);

  // Admin-only official SENA institutional symbol images
  const [symbolSourceNotes, setSymbolSourceNotes] = useState<
    Record<InstitutionalSymbolId, string>
  >({
    escudo: institutionalAssets.escudo?.sourceNote || 'Manual de Identidad Visual SENA',
    bandera: institutionalAssets.bandera?.sourceNote || 'Manual de Identidad Visual SENA',
    logosimbolo:
      institutionalAssets.logosimbolo?.sourceNote || 'Manual de Identidad Visual SENA',
  });
  const [savingSymbolId, setSavingSymbolId] = useState<InstitutionalSymbolId | null>(null);

  // Admin-only apprentice audiovisual manual (Google Drive link)
  const [manualDriveUrlInput, setManualDriveUrlInput] = useState<string>(
    apprenticeManualConfig?.driveUrl || ''
  );
  const [savingManualUrl, setSavingManualUrl] = useState(false);

  useEffect(() => {
    setManualDriveUrlInput(apprenticeManualConfig?.driveUrl || '');
  }, [apprenticeManualConfig?.driveUrl]);

  useEffect(() => {
    setSymbolSourceNotes((prev) => ({
      escudo: institutionalAssets.escudo?.sourceNote || prev.escudo,
      bandera: institutionalAssets.bandera?.sourceNote || prev.bandera,
      logosimbolo: institutionalAssets.logosimbolo?.sourceNote || prev.logosimbolo,
    }));
  }, [institutionalAssets]);

  useEffect(() => {
    if (!inspectedFicha && fichas.length > 0) {
      setInspectedFicha(fichas[0].codigoFicha);
    }
  }, [fichas, inspectedFicha]);

  const loadApprentices = async (fichaCode: string) => {
    if (!fichaCode) return;
    setLoadingApprentices(true);
    try {
      const list = await fetchFichaApprentices(firebaseUser, fichaCode);
      setApprentices(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudieron cargar los aprendices de la ficha.'
      );
    } finally {
      setLoadingApprentices(false);
    }
  };

  useEffect(() => {
    if (inspectedFicha) {
      void loadApprentices(inspectedFicha);
    }
  }, [inspectedFicha]);

  const loadAuthorizedInstructors = async () => {
    if (!instructorSession.isAdmin) return;
    try {
      const list = await listAuthorizedInstructors();
      setAuthorizedList(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo cargar la lista de instructores.'
      );
    }
  };

  useEffect(() => {
    if (instructorSession.isAdmin) {
      void loadAuthorizedInstructors();
    }
  }, [instructorSession.isAdmin]);

  const uniqueRegionals = useMemo(() => {
    const set = new Set<string>();
    for (const f of fichas) {
      const reg = (f.regional || '').trim();
      if (reg) set.add(reg);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [fichas]);

  const filteredFichas = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return fichas.filter((f) => {
      const modalidad = f.modalidad || 'Presencial';
      const regional = (f.regional || '').trim();
      if (filterModalidad !== 'todas' && modalidad !== filterModalidad) return false;
      if (filterEstado !== 'todas' && f.estado !== filterEstado) return false;
      if (filterRegional === '__sin_regional__' && regional !== '') return false;
      if (
        filterRegional !== 'todas' &&
        filterRegional !== '__sin_regional__' &&
        regional !== filterRegional
      ) {
        return false;
      }
      if (q) {
        const hay = `${f.codigoFicha} ${f.nombrePrograma} ${f.centroFormacion} ${regional}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [fichas, searchTerm, filterModalidad, filterRegional, filterEstado]);

  const activeCount = useMemo(
    () => fichas.filter((f) => f.estado === 'activa').length,
    [fichas]
  );
  const closedCount = fichas.length - activeCount;

  const handleCreateFicha = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    setCreating(true);
    try {
      const created = await createFicha(firebaseUser, {
        codigoFicha: newCodigo,
        nombrePrograma: newPrograma,
        centroFormacion: newCentro,
        regional: newRegional,
        modalidad: newModalidad,
        jornada: newJornada,
        fechaInicio: newFechaInicio,
        fechaFin: newFechaFin,
        aulaAccessCode: newAulaCode,
        rankingMode: newRankingMode,
        videoPresentacionUrl: newVideoPresentacionUrl,
        videoHimnoUrl: newVideoHimnoUrl,
        evaluacionAbierta: newEvalAbierta,
        umbralApropiacion: newUmbralApropiacion,
      });
      setNewCodigo('');
      setNewPrograma('');
      setNewFechaInicio('');
      setNewFechaFin('');
      setNewAulaCode('');
      setNewVideoPresentacionUrl('');
      setNewVideoHimnoUrl('');
      setShowCreateForm(false);
      setInspectedFicha(created.codigoFicha);
      onSelectFicha(created.codigoFicha);
      await onRefreshCloud();
      setFeedback(
        `Ficha ${created.codigoFicha} (${created.modalidad}) creada correctamente con código de aula protegido.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al crear la ficha.');
    } finally {
      setCreating(false);
    }
  };

  const handleOpenMetaEditor = (ficha: FichaRecord) => {
    setErrorMsg(null);
    setFeedback(null);
    if (editingMetaFicha === ficha.codigoFicha) {
      setEditingMetaFicha(null);
      return;
    }
    setEditingMetaFicha(ficha.codigoFicha);
    setEditPrograma(ficha.nombrePrograma);
    setEditRegional(ficha.regional || '');
    setEditCentro(ficha.centroFormacion);
    setEditModalidad(ficha.modalidad || 'Presencial');
    setEditJornada(ficha.jornada || 'Diurna');
    setEditFechaInicio(ficha.fechaInicio || '');
    setEditFechaFin(ficha.fechaFin || '');
    setEditUmbral(ficha.umbralApropiacion ?? 70);
  };

  const handleSaveMetaEdit = async (ficha: FichaRecord) => {
    setErrorMsg(null);
    setFeedback(null);
    setSavingMetaFicha(ficha.codigoFicha);
    try {
      await updateFichaConfig(ficha, {
        nombrePrograma: editPrograma,
        regional: editRegional,
        centroFormacion: editCentro,
        modalidad: editModalidad,
        jornada: editJornada,
        fechaInicio: editFechaInicio,
        fechaFin: editFechaFin,
        umbralApropiacion: editUmbral,
      });
      setEditingMetaFicha(null);
      await onRefreshCloud();
      setFeedback(`Datos generales actualizados para la ficha ${ficha.codigoFicha}.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudieron actualizar los datos de la ficha.'
      );
    } finally {
      setSavingMetaFicha(null);
    }
  };

  const handleToggleEstado = async (ficha: FichaRecord) => {
    setErrorMsg(null);
    setFeedback(null);
    const nextEstado = ficha.estado === 'activa' ? 'cerrada' : 'activa';
    try {
      await updateFichaConfig(ficha, { estado: nextEstado });
      await onRefreshCloud();
      setFeedback(
        nextEstado === 'cerrada'
          ? `Ficha ${ficha.codigoFicha} cerrada. Su histórico de evaluaciones y trazabilidad se conserva intacto.`
          : `Ficha ${ficha.codigoFicha} reactivada para nuevos ingresos y seguimiento.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo actualizar la ficha.');
    }
  };

  const handleToggleEvaluacion = async (ficha: FichaRecord) => {
    setErrorMsg(null);
    try {
      await updateFichaConfig(ficha, {
        evaluacionAbierta: !ficha.evaluacionAbierta,
      });
      await onRefreshCloud();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo cambiar el estado de evaluación.'
      );
    }
  };

  const handleUpdateAulaCode = async (ficha: FichaRecord) => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await updateFichaConfig(ficha, { aulaAccessCode: nextAulaCodeInput });
      setEditingCodeFicha(null);
      setNextAulaCodeInput('');
      await onRefreshCloud();
      setFeedback(`Código de aula actualizado para la ficha ${ficha.codigoFicha}.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo actualizar el código de aula.'
      );
    }
  };

  const handleChangeRankingMode = async (
    ficha: FichaRecord,
    nextMode: FichaRecord['rankingMode']
  ) => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await updateFichaConfig(ficha, { rankingMode: nextMode });
      const members =
        inspectedFicha === ficha.codigoFicha
          ? apprentices
          : await fetchFichaApprentices(firebaseUser, ficha.codigoFicha);
      await syncFichaRankingBoardSnapshot(
        { ...ficha, rankingMode: nextMode },
        members,
        instructorSession.sessionToken
      );
      await onRefreshCloud();
      const modeLabel =
        nextMode === 'completo'
          ? 'Ranking completo'
          : nextMode === 'solo_top3'
            ? 'Solo Top 3'
            : 'Oculto (solo progreso propio)';
      setFeedback(`Visibilidad de ranking en ficha ${ficha.codigoFicha}: ${modeLabel}.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo cambiar la configuración del ranking.'
      );
    }
  };

  const handleOpenVideoEditor = (ficha: FichaRecord) => {
    setErrorMsg(null);
    setFeedback(null);
    if (editingVideosFicha === ficha.codigoFicha) {
      setEditingVideosFicha(null);
      return;
    }
    setEditingVideosFicha(ficha.codigoFicha);
    setVideoPresentacionInput(
      isValidYouTubeVideoId(ficha.videoPresentacionId)
        ? buildYouTubeWatchUrl(ficha.videoPresentacionId)
        : ''
    );
    setVideoHimnoInput(
      isValidYouTubeVideoId(ficha.videoHimnoId)
        ? buildYouTubeWatchUrl(ficha.videoHimnoId)
        : ''
    );
  };

  const handleSaveVideos = async (ficha: FichaRecord) => {
    setErrorMsg(null);
    setFeedback(null);
    setSavingVideosFicha(ficha.codigoFicha);
    try {
      await updateFichaConfig(ficha, {
        videoPresentacionUrl: videoPresentacionInput,
        videoHimnoUrl: videoHimnoInput,
      });
      setEditingVideosFicha(null);
      await onRefreshCloud();
      onSelectFicha(ficha.codigoFicha);
      setFeedback(
        `Recursos audiovisuales actualizados y sincronizados para la ficha ${ficha.codigoFicha}.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudieron guardar los enlaces audiovisuales.'
      );
    } finally {
      setSavingVideosFicha(null);
    }
  };

  const handleUploadSymbolImage = async (
    symbolId: InstitutionalSymbolId,
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setFeedback(null);
    setSavingSymbolId(symbolId);
    try {
      const imageDataUrl = await compressInstitutionalImageToDataUrl(file);
      await saveInstitutionalAsset(firebaseUser, {
        symbolId,
        imageDataUrl,
        sourceNote: symbolSourceNotes[symbolId],
      });
      if (onRefreshInstitutionalAssets) {
        await onRefreshInstitutionalAssets();
      }
      setFeedback(
        `Imagen oficial «${INSTITUTIONAL_SYMBOL_META[symbolId].title}» guardada en Firestore.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la imagen institucional oficial.'
      );
    } finally {
      setSavingSymbolId(null);
    }
  };

  const handleDeleteSymbolImage = async (symbolId: InstitutionalSymbolId) => {
    setErrorMsg(null);
    setFeedback(null);
    setSavingSymbolId(symbolId);
    try {
      await deleteInstitutionalAsset(symbolId);
      if (onRefreshInstitutionalAssets) {
        await onRefreshInstitutionalAssets();
      }
      setFeedback(
        `Se retiró la imagen oficial de «${INSTITUTIONAL_SYMBOL_META[symbolId].title}».`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo retirar la imagen institucional.'
      );
    } finally {
      setSavingSymbolId(null);
    }
  };

  const handleResetPin = async (member: ApprenticeMemberRecord) => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await resetApprenticePin(member.fichaCodigo, member.docKey);
      await loadApprentices(member.fichaCodigo);
      setFeedback(
        `Se habilitó el restablecimiento de PIN para ${member.nombreCompleto} (${member.documentId}).`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo restablecer el PIN del aprendiz.'
      );
    }
  };

  const handleCopyAulaCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleAddInstructor = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    setSavingInst(true);
    try {
      await addAuthorizedInstructor(firebaseUser, newInstEmail, newInstName);
      setNewInstEmail('');
      setNewInstName('');
      await loadAuthorizedInstructors();
      setFeedback('Instructor autorizado añadido a la lista blanca.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo autorizar el correo.');
    } finally {
      setSavingInst(false);
    }
  };

  const handleToggleInstructor = async (item: AuthorizedInstructorRecord) => {
    setErrorMsg(null);
    try {
      await toggleAuthorizedInstructor(item.email, !item.active);
      await loadAuthorizedInstructors();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al actualizar instructor.');
    }
  };

  const handleSaveApprenticeManualUrl = async (e: FormEvent) => {
    e.preventDefault();
    if (!instructorSession.isAdmin) return;
    setErrorMsg(null);
    setFeedback(null);
    setSavingManualUrl(true);
    try {
      const cleanUrl = validateGoogleDriveResourceUrl(manualDriveUrlInput);
      await saveApprenticeManualConfig(firebaseUser, cleanUrl);
      if (onRefreshApprenticeManualConfig) {
        await onRefreshApprenticeManualConfig();
      }
      setFeedback(
        'Enlace del manual audiovisual del aprendiz guardado y publicado en la Landing Page.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el enlace del manual audiovisual.'
      );
    } finally {
      setSavingManualUrl(false);
    }
  };

  const handleDeleteApprenticeManualUrl = async () => {
    if (!instructorSession.isAdmin) return;
    setErrorMsg(null);
    setFeedback(null);
    setSavingManualUrl(true);
    try {
      await deleteApprenticeManualConfig();
      setManualDriveUrlInput('');
      if (onRefreshApprenticeManualConfig) {
        await onRefreshApprenticeManualConfig();
      }
      setFeedback('Se retiró el enlace del manual audiovisual del aprendiz.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo retirar el enlace del manual audiovisual.'
      );
    } finally {
      setSavingManualUrl(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E6E3] dark:border-[#24342B] pb-6">
        <div>
          <p className="text-xs font-semibold text-[var(--sena-accent-text)] mb-1">
            Panel de Instructor · Gestión Multificha y Control de Acceso
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111815] dark:text-[#F1F5F2]">
            Tus fichas bajo responsabilidad
          </h1>
          <p className="mt-1.5 text-sm text-[#4A5550] dark:text-[#A7B5AD] max-w-3xl">
            Crea grupos de formación, administra códigos de aula privados para validar pertenencia,
            abre o cierra evaluaciones y autoriza restablecimientos de PIN a tus aprendices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void onRefreshCloud()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#111815] dark:text-[#F1F5F2] bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Actualizar
          </button>
          <button
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" />
            {showCreateForm ? 'Cerrar formulario' : 'Nueva ficha'}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#ECFDF5] dark:bg-[#12261C] border border-[#1B6B00]/30 text-xs text-[#1B6B00] dark:text-[#4ED10A]">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-[#FEF2F2] dark:bg-[#2F1517] border border-[#B91C1C]/35 text-xs text-[#B91C1C] dark:text-[#F87171]">
          {errorMsg}
        </div>
      )}

      {/* Create Ficha Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateFicha}
          className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 space-y-5"
        >
          <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
            Registrar nueva ficha (datos ficticios de prueba)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="ficha-code"
                className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
              >
                Código de ficha
              </label>
              <input
                id="ficha-code"
                type="text"
                required
                value={newCodigo}
                onChange={(e) => setNewCodigo(e.target.value)}
                placeholder="Ej. 2954321"
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
              />
            </div>

            <div>
              <label
                htmlFor="ficha-prog"
                className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
              >
                Programa de formación
              </label>
              <input
                id="ficha-prog"
                type="text"
                required
                value={newPrograma}
                onChange={(e) => setNewPrograma(e.target.value)}
                placeholder="Ej. Coordinación de Procesos Logísticos"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
              />
            </div>

            <div>
              <label
                htmlFor="ficha-regional"
                className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
              >
                Regional SENA
              </label>
              <input
                id="ficha-regional"
                type="text"
                value={newRegional}
                onChange={(e) => setNewRegional(e.target.value)}
                placeholder="Ej. Regional Antioquia"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
              />
            </div>

            <div>
              <label
                htmlFor="ficha-centro"
                className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
              >
                Centro de formación
              </label>
              <input
                id="ficha-centro"
                type="text"
                required
                value={newCentro}
                onChange={(e) => setNewCentro(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
              />
            </div>

            <div>
              <label
                htmlFor="ficha-modalidad"
                className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
              >
                Modalidad de formación
              </label>
              <select
                id="ficha-modalidad"
                value={newModalidad}
                onChange={(e) => {
                  const nextMod = e.target.value as FichaRecord['modalidad'];
                  setNewModalidad(nextMod);
                  if (nextMod === 'Virtual') {
                    setNewJornada('No aplica');
                  } else if (newJornada === 'No aplica') {
                    setNewJornada('Diurna');
                  }
                }}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
              >
                <option value="Presencial">Presencial</option>
                <option value="Virtual">Virtual</option>
                <option value="A distancia">A distancia</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="ficha-jornada"
                className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
              >
                Jornada
              </label>
              <select
                id="ficha-jornada"
                value={newJornada}
                onChange={(e) => setNewJornada(e.target.value as FichaRecord['jornada'])}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
              >
                <option value="Diurna">Diurna</option>
                <option value="Nocturna">Nocturna</option>
                <option value="Mixta">Mixta</option>
                <option value="Fines de Semana">Fines de Semana</option>
                <option value="No aplica">No aplica</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="ficha-inicio"
                className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
              >
                Fecha de inicio (opcional)
              </label>
              <input
                id="ficha-inicio"
                type="date"
                value={newFechaInicio}
                onChange={(e) => setNewFechaInicio(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
              />
            </div>

            <div>
              <label
                htmlFor="ficha-fin"
                className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
              >
                Fecha de finalización (opcional)
              </label>
              <input
                id="ficha-fin"
                type="date"
                value={newFechaFin}
                onChange={(e) => setNewFechaFin(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
              />
            </div>

            <div>
              <label
                htmlFor="ficha-aula"
                className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
              >
                Código de aula privado (mín. 4 caracteres)
              </label>
              <input
                id="ficha-aula"
                type="text"
                required
                minLength={4}
                maxLength={20}
                value={newAulaCode}
                onChange={(e) => setNewAulaCode(e.target.value)}
                placeholder="Ej. AULA-2954"
                className="w-full px-3 py-2 text-sm font-mono uppercase bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
              />
            </div>

            <div>
              <label
                htmlFor="ficha-ranking"
                className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
              >
                Visibilidad de ranking por ficha
              </label>
              <select
                id="ficha-ranking"
                value={newRankingMode}
                onChange={(e) => setNewRankingMode(e.target.value as FichaRecord['rankingMode'])}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
              >
                <option value="completo">Ranking completo por ficha</option>
                <option value="solo_top3">Solo Top 3 visible</option>
                <option value="oculto">Ranking oculto (solo progreso propio)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="ficha-umbral"
                className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
              >
                Umbral de apropiación diagnóstica (%)
              </label>
              <input
                id="ficha-umbral"
                type="number"
                min={50}
                max={95}
                step={5}
                value={newUmbralApropiacion}
                onChange={(e) => setNewUmbralApropiacion(Number(e.target.value) || 70)}
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
              />
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] space-y-3">
            <div>
              <p className="text-xs font-semibold text-[#111815] dark:text-[#F1F5F2]">
                Recursos audiovisuales de YouTube por ficha (opcional)
              </p>
              <p className="text-[11px] text-[#4A5550] dark:text-[#A7B5AD]">
                Pega enlaces oficiales verificados de youtube.com o youtu.be, o déjalos vacíos para configurarlos después.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ficha-video-pres"
                  className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                >
                  Enlace Presentación Institucional SENA
                </label>
                <input
                  id="ficha-video-pres"
                  type="url"
                  value={newVideoPresentacionUrl}
                  onChange={(e) => setNewVideoPresentacionUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
                />
              </div>
              <div>
                <label
                  htmlFor="ficha-video-himno"
                  className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                >
                  Enlace Himno del SENA
                </label>
                <input
                  id="ficha-video-himno"
                  type="url"
                  value={newVideoHimnoUrl}
                  onChange={(e) => setNewVideoHimnoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
                />
              </div>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#4A5550] dark:text-[#A7B5AD] cursor-pointer">
            <input
              type="checkbox"
              checked={newEvalAbierta}
              onChange={(e) => setNewEvalAbierta(e.target.checked)}
              className="accent-[var(--sena-primary)]"
            />
            Habilitar inmediatamente la presentación de evaluación diagnóstica en esta ficha
          </label>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2 text-xs font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg disabled:opacity-50 cursor-pointer"
            >
              {creating ? 'Creando en Firestore...' : 'Guardar nueva ficha'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Multi-Filters */}
      <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="inline-flex items-center gap-2 font-semibold text-[#111815] dark:text-[#F1F5F2]">
            <Filter className="w-3.5 h-3.5 text-[var(--sena-accent-text)]" />
            <span>Búsqueda y filtros multificha</span>
          </div>
          <p className="text-[#4A5550] dark:text-[#A7B5AD]">
            Mostrando <strong className="text-[#111815] dark:text-[#F1F5F2]">{filteredFichas.length}</strong> de{' '}
            <strong className="text-[#111815] dark:text-[#F1F5F2]">{fichas.length}</strong> fichas ·{' '}
            <span>{activeCount} activas</span> · <span>{closedCount} cerradas (histórico)</span>
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6B7670] dark:text-[#87968E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Buscar por número de ficha o programa"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar ficha o programa..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
            />
          </div>

          <select
            aria-label="Filtrar por modalidad"
            value={filterModalidad}
            onChange={(e) => setFilterModalidad(e.target.value)}
            className="px-3 py-2 text-xs bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
          >
            <option value="todas">Modalidad: Todas</option>
            <option value="Presencial">Modalidad: Presencial</option>
            <option value="Virtual">Modalidad: Virtual</option>
            <option value="A distancia">Modalidad: A distancia</option>
          </select>

          <select
            aria-label="Filtrar por regional"
            value={filterRegional}
            onChange={(e) => setFilterRegional(e.target.value)}
            className="px-3 py-2 text-xs bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
          >
            <option value="todas">Regional: Todas</option>
            {uniqueRegionals.map((reg) => (
              <option key={reg} value={reg}>
                {reg}
              </option>
            ))}
            <option value="__sin_regional__">Sin regional registrada</option>
          </select>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filtrar por estado"
              value={filterEstado}
              onChange={(e) => setFilterEstado(e.target.value)}
              className="flex-1 px-3 py-2 text-xs bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
            >
              <option value="todas">Estado: Activas y cerradas</option>
              <option value="activa">Solo fichas activas</option>
              <option value="cerrada">Solo fichas cerradas (histórico)</option>
            </select>
            {(searchTerm ||
              filterModalidad !== 'todas' ||
              filterRegional !== 'todas' ||
              filterEstado !== 'todas') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setFilterModalidad('todas');
                  setFilterRegional('todas');
                  setFilterEstado('todas');
                }}
                title="Limpiar filtros"
                className="p-2 text-xs border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Fichas List */}
      {filteredFichas.length === 0 ? (
        <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-8 text-center text-sm text-[#4A5550] dark:text-[#A7B5AD]">
          No hay fichas que coincidan con los filtros seleccionados. Ajusta la búsqueda para visualizar tus grupos históricos o activos.
        </div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filteredFichas.map((f) => {
          const isCodeVisible = Boolean(revealedCodes[f.codigoFicha]);
          const isInspected = inspectedFicha === f.codigoFicha;
          const isEditingMeta = editingMetaFicha === f.codigoFicha;
          const modalidadLabel = f.modalidad || 'Presencial';
          const regionalLabel = (f.regional || '').trim() || 'Regional por definir';
          const linkedCount = Number(f.aprendicesCount ?? 0);
          return (
            <div
              key={f.codigoFicha}
              className={`bg-white dark:bg-[#111A15] border rounded-xl p-5 space-y-4 transition-colors ${
                isInspected
                  ? 'border-[var(--sena-primary)]'
                  : 'border-[#E2E6E3] dark:border-[#24342B]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-semibold text-[var(--sena-accent-text)]">
                    Ficha {f.codigoFicha} · {modalidadLabel} · Jornada: {f.jornada}
                  </p>
                  <h3 className="mt-0.5 font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                    {f.nombrePrograma}
                  </h3>
                  <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                    {regionalLabel} · {f.centroFormacion}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1.5 text-xs shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-md font-semibold border ${
                      f.estado === 'activa'
                        ? 'bg-[#ECFDF5] dark:bg-[#12261C] border-[#1B6B00]/30 text-[#1B6B00] dark:text-[#4ED10A]'
                        : 'bg-[#FEF2F2] dark:bg-[#2F1517] border-[#B91C1C]/35 text-[#B91C1C] dark:text-[#F87171]'
                    }`}
                  >
                    {f.estado === 'activa' ? 'Activa' : 'Cerrada (histórico)'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleToggleEstado(f)}
                    className="text-xs font-semibold text-[var(--sena-accent-text)] hover:underline cursor-pointer"
                  >
                    {f.estado === 'activa' ? 'Cerrar ficha' : 'Reactivar ficha'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleEvaluacion(f)}
                    className="text-xs text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2] underline cursor-pointer"
                  >
                    Evaluación: {f.evaluacionAbierta ? 'Abierta' : 'Cerrada'}
                  </button>
                </div>
              </div>

              {/* Ficha Structural Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] rounded-lg p-3">
                <div>
                  <p className="text-[11px] text-[#6B7670] dark:text-[#87968E]">
                    Aprendices vinculados
                  </p>
                  <p className="font-mono font-bold text-[#111815] dark:text-[#F1F5F2] tabular-nums">
                    {linkedCount} {linkedCount === 1 ? 'aprendiz' : 'aprendices'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#6B7670] dark:text-[#87968E] inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Fechas
                  </p>
                  <p className="font-mono text-[11px] font-medium text-[#111815] dark:text-[#F1F5F2]">
                    {f.fechaInicio || f.fechaFin
                      ? `${f.fechaInicio || '—'} a ${f.fechaFin || '—'}`
                      : 'Sin definir'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#6B7670] dark:text-[#87968E]">
                    Umbral apropiación
                  </p>
                  <p className="font-mono font-bold text-[#111815] dark:text-[#F1F5F2]">
                    {f.umbralApropiacion ?? 70}%
                  </p>
                </div>
              </div>

              {f.estado === 'cerrada' && (
                <p className="text-[11px] text-[#B45309] dark:text-[#FBBF24] bg-[#FFFBEB] dark:bg-[#271F0E] border border-[#B45309]/25 rounded-lg px-3 py-2">
                  Ficha cerrada: el histórico de evaluaciones y trazabilidad permanece intacto; no se admiten nuevos ingresos hasta reactivarla.
                </p>
              )}

              {/* Inline Full Ficha Metadata Editor */}
              {isEditingMeta && (
                <div className="p-4 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[var(--sena-soft-border)] space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#111815] dark:text-[#F1F5F2]">
                      Editar datos de la ficha {f.codigoFicha}
                    </p>
                    <button
                      type="button"
                      onClick={() => setEditingMetaFicha(null)}
                      className="text-xs text-[#4A5550] dark:text-[#A7B5AD] hover:underline cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`edit-prog-${f.codigoFicha}`}
                        className="block text-[11px] font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                      >
                        Programa de formación
                      </label>
                      <input
                        id={`edit-prog-${f.codigoFicha}`}
                        type="text"
                        value={editPrograma}
                        onChange={(e) => setEditPrograma(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-md text-[#111815] dark:text-[#F1F5F2]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-reg-${f.codigoFicha}`}
                        className="block text-[11px] font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                      >
                        Regional
                      </label>
                      <input
                        id={`edit-reg-${f.codigoFicha}`}
                        type="text"
                        value={editRegional}
                        onChange={(e) => setEditRegional(e.target.value)}
                        placeholder="Ej. Regional Antioquia"
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-md text-[#111815] dark:text-[#F1F5F2]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-centro-${f.codigoFicha}`}
                        className="block text-[11px] font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                      >
                        Centro de formación
                      </label>
                      <input
                        id={`edit-centro-${f.codigoFicha}`}
                        type="text"
                        value={editCentro}
                        onChange={(e) => setEditCentro(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-md text-[#111815] dark:text-[#F1F5F2]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-mod-${f.codigoFicha}`}
                        className="block text-[11px] font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                      >
                        Modalidad
                      </label>
                      <select
                        id={`edit-mod-${f.codigoFicha}`}
                        value={editModalidad}
                        onChange={(e) => {
                          const nextMod = e.target.value as FichaRecord['modalidad'];
                          setEditModalidad(nextMod);
                          if (nextMod === 'Virtual') {
                            setEditJornada('No aplica');
                          }
                        }}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-md text-[#111815] dark:text-[#F1F5F2]"
                      >
                        <option value="Presencial">Presencial</option>
                        <option value="Virtual">Virtual</option>
                        <option value="A distancia">A distancia</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-jornada-${f.codigoFicha}`}
                        className="block text-[11px] font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                      >
                        Jornada
                      </label>
                      <select
                        id={`edit-jornada-${f.codigoFicha}`}
                        value={editJornada}
                        onChange={(e) => setEditJornada(e.target.value as FichaRecord['jornada'])}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-md text-[#111815] dark:text-[#F1F5F2]"
                      >
                        <option value="Diurna">Diurna</option>
                        <option value="Nocturna">Nocturna</option>
                        <option value="Mixta">Mixta</option>
                        <option value="Fines de Semana">Fines de Semana</option>
                        <option value="No aplica">No aplica</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-inicio-${f.codigoFicha}`}
                        className="block text-[11px] font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                      >
                        Fecha de inicio
                      </label>
                      <input
                        id={`edit-inicio-${f.codigoFicha}`}
                        type="date"
                        value={editFechaInicio}
                        onChange={(e) => setEditFechaInicio(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-md text-[#111815] dark:text-[#F1F5F2]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-fin-${f.codigoFicha}`}
                        className="block text-[11px] font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                      >
                        Fecha de finalización
                      </label>
                      <input
                        id={`edit-fin-${f.codigoFicha}`}
                        type="date"
                        value={editFechaFin}
                        onChange={(e) => setEditFechaFin(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-md text-[#111815] dark:text-[#F1F5F2]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-umbral-${f.codigoFicha}`}
                        className="block text-[11px] font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                      >
                        Umbral apropiación (%)
                      </label>
                      <input
                        id={`edit-umbral-${f.codigoFicha}`}
                        type="number"
                        min={50}
                        max={95}
                        step={5}
                        value={editUmbral}
                        onChange={(e) => setEditUmbral(Number(e.target.value) || 70)}
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-md text-[#111815] dark:text-[#F1F5F2]"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={savingMetaFicha === f.codigoFicha}
                      onClick={() => void handleSaveMetaEdit(f)}
                      className="px-3.5 py-1.5 text-xs font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-md disabled:opacity-50 cursor-pointer"
                    >
                      {savingMetaFicha === f.codigoFicha ? 'Guardando...' : 'Guardar cambios de ficha'}
                    </button>
                  </div>
                </div>
              )}

              {/* Private Aula Access Code */}
              <div className="p-3.5 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium text-[#6B7670] dark:text-[#87968E]">
                    Código de aula privado (solo visible para ti)
                  </p>
                  {editingCodeFicha === f.codigoFicha ? (
                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        type="text"
                        value={nextAulaCodeInput}
                        onChange={(e) => setNextAulaCodeInput(e.target.value)}
                        placeholder="Nuevo código"
                        className="px-2.5 py-1 text-xs font-mono uppercase bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded"
                      />
                      <button
                        type="button"
                        onClick={() => void handleUpdateAulaCode(f)}
                        className="px-2.5 py-1 text-xs font-semibold bg-[var(--sena-primary)] text-[var(--sena-primary-fg)] rounded cursor-pointer"
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCodeFicha(null)}
                        className="px-2 py-1 text-xs text-[#4A5550] dark:text-[#A7B5AD] cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <p className="mt-0.5 font-mono text-sm font-bold text-[#111815] dark:text-[#F1F5F2]">
                      {isCodeVisible ? f.aulaAccessCode : '••••••••'}
                    </p>
                  )}
                </div>

                {editingCodeFicha !== f.codigoFicha && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedCodes((prev) => ({
                          ...prev,
                          [f.codigoFicha]: !isCodeVisible,
                        }))
                      }
                      className="p-1.5 text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2] rounded cursor-pointer"
                      title={isCodeVisible ? 'Ocultar código' : 'Mostrar código'}
                    >
                      {isCodeVisible ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyAulaCode(f.aulaAccessCode)}
                      className="p-1.5 text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2] rounded cursor-pointer"
                      title="Copiar código de aula"
                    >
                      {copiedCode === f.aulaAccessCode ? (
                        <Check className="w-4 h-4 text-[#1B6B00] dark:text-[#4ED10A]" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCodeFicha(f.codigoFicha);
                        setNextAulaCodeInput(f.aulaAccessCode);
                      }}
                      className="text-xs font-medium text-[var(--sena-accent-text)] hover:underline cursor-pointer"
                    >
                      Cambiar
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor={`ranking-mode-${f.codigoFicha}`}
                    className="text-xs text-[#6B7670] dark:text-[#87968E]"
                  >
                    Ranking:
                  </label>
                  <select
                    id={`ranking-mode-${f.codigoFicha}`}
                    value={f.rankingMode}
                    onChange={(e) =>
                      void handleChangeRankingMode(
                        f,
                        e.target.value as FichaRecord['rankingMode']
                      )
                    }
                    className="px-2.5 py-1 text-xs font-medium bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-md text-[#111815] dark:text-[#F1F5F2]"
                  >
                    <option value="completo">Completo por ficha</option>
                    <option value="solo_top3">Solo Top 3 visible</option>
                    <option value="oculto">Oculto (solo progreso propio)</option>
                  </select>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleOpenMetaEditor(f)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2] cursor-pointer"
                  >
                    <PencilLine className="w-3.5 h-3.5" />
                    {isEditingMeta ? 'Cerrar edición' : 'Editar ficha'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInspectedFicha(f.codigoFicha);
                      onSelectFicha(f.codigoFicha);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--sena-accent-text)] hover:underline cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    {isInspected ? 'Viendo aprendices abajo' : 'Gestionar aprendices y PINs'}
                  </button>
                </div>
              </div>

              {/* Audiovisual Configuration Per Ficha */}
              <div className="p-3.5 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Video className="w-4 h-4 text-[var(--sena-accent-text)] shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-[#111815] dark:text-[#F1F5F2]">
                        Recursos audiovisuales (YouTube)
                      </p>
                      <p className="text-[11px] text-[#4A5550] dark:text-[#A7B5AD]">
                        Presentación:{' '}
                        <span className="font-semibold text-[#111815] dark:text-[#F1F5F2]">
                          {isValidYouTubeVideoId(f.videoPresentacionId)
                            ? 'Configurada'
                            : 'Sin enlace'}
                        </span>
                        {' · '}Himno SENA:{' '}
                        <span className="font-semibold text-[#111815] dark:text-[#F1F5F2]">
                          {isValidYouTubeVideoId(f.videoHimnoId)
                            ? 'Configurado'
                            : 'Sin enlace'}
                        </span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenVideoEditor(f)}
                    className="px-3 py-1.5 text-xs font-semibold text-[var(--sena-accent-text)] border border-[var(--sena-soft-border)] bg-[var(--sena-soft)] rounded-md hover:opacity-90 cursor-pointer"
                  >
                    {editingVideosFicha === f.codigoFicha
                      ? 'Cerrar editor'
                      : 'Configurar videos'}
                  </button>
                </div>

                {editingVideosFicha === f.codigoFicha && (
                  <div className="pt-3 border-t border-[#E2E6E3] dark:border-[#24342B] space-y-3">
                    <div>
                      <label
                        htmlFor={`video-pres-${f.codigoFicha}`}
                        className="block text-[11px] font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                      >
                        Enlace YouTube · Presentación Institucional SENA
                      </label>
                      <div className="flex gap-2">
                        <input
                          id={`video-pres-${f.codigoFicha}`}
                          type="url"
                          value={videoPresentacionInput}
                          onChange={(e) => setVideoPresentacionInput(e.target.value)}
                          placeholder="https://www.youtube.com/watch?v=... (o vacío)"
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-md text-[#111815] dark:text-[#F1F5F2]"
                        />
                        {videoPresentacionInput && (
                          <button
                            type="button"
                            onClick={() => setVideoPresentacionInput('')}
                            className="px-2.5 py-1.5 text-[11px] font-medium border border-[#D4DAD6] dark:border-[#24342B] rounded-md text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2] cursor-pointer"
                          >
                            Limpiar
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={`video-himno-${f.codigoFicha}`}
                        className="block text-[11px] font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                      >
                        Enlace YouTube · Himno del SENA
                      </label>
                      <div className="flex gap-2">
                        <input
                          id={`video-himno-${f.codigoFicha}`}
                          type="url"
                          value={videoHimnoInput}
                          onChange={(e) => setVideoHimnoInput(e.target.value)}
                          placeholder="https://www.youtube.com/watch?v=... (o vacío)"
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-md text-[#111815] dark:text-[#F1F5F2]"
                        />
                        {videoHimnoInput && (
                          <button
                            type="button"
                            onClick={() => setVideoHimnoInput('')}
                            className="px-2.5 py-1.5 text-[11px] font-medium border border-[#D4DAD6] dark:border-[#24342B] rounded-md text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2] cursor-pointer"
                          >
                            Limpiar
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-[#6B7670] dark:text-[#87968E]">
                        Solo se admiten enlaces oficiales de youtube.com o youtu.be.
                      </span>
                      <button
                        type="button"
                        disabled={savingVideosFicha === f.codigoFicha}
                        onClick={() => void handleSaveVideos(f)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-md disabled:opacity-50 cursor-pointer"
                      >
                        {savingVideosFicha === f.codigoFicha
                          ? 'Guardando...'
                          : 'Guardar enlaces de video'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Registered Apprentices & PIN Reset for Inspected Ficha */}
      {inspectedFicha && (
        <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E6E3] dark:border-[#24342B] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                Aprendices vinculados · Ficha {inspectedFicha}
              </h2>
              <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                Si un aprendiz cambia de dispositivo o olvida su PIN personal, habilita el
                restablecimiento aquí.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadApprentices(inspectedFicha)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D4DAD6] dark:border-[#24342B] rounded-lg cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingApprentices ? 'animate-spin' : ''}`} />
              Recargar lista
            </button>
          </div>

          {loadingApprentices ? (
            <div className="p-6 text-sm text-[#4A5550] dark:text-[#A7B5AD]">
              Cargando aprendices de la ficha...
            </div>
          ) : apprentices.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4A5550] dark:text-[#A7B5AD]">
              Aún no hay aprendices autenticados por PIN en la ficha {inspectedFicha}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E6E3] dark:border-[#24342B] bg-[#F7F8F7] dark:bg-[#17231C] text-xs font-semibold text-[#4A5550] dark:text-[#A7B5AD]">
                    <th className="py-3 px-4">Aprendiz (ficticio)</th>
                    <th className="py-3 px-4">Documento</th>
                    <th className="py-3 px-4">Estado de acceso</th>
                    <th className="py-3 px-4 text-right">Puntos / Racha</th>
                    <th className="py-3 px-4 text-right">Insignias</th>
                    <th className="py-3 px-4 text-right">Acción de soporte</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E6E3] dark:divide-[#24342B] text-sm">
                  {apprentices.map((member) => (
                    <tr key={member.uid}>
                      <td className="py-3 px-4 font-medium text-[#111815] dark:text-[#F1F5F2]">
                        {member.nombreCompleto}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                        {member.documentId}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {member.pinResetRequired ? (
                          <span className="text-[#B45309] dark:text-[#FBBF24] font-semibold">
                            Restablecimiento pendiente
                          </span>
                        ) : (
                          <span className="text-[#1B6B00] dark:text-[#4ED10A] font-semibold">
                            Vínculo PIN activo
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {member.puntosTotales} pts · x{member.mejorRacha}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#4A5550] dark:text-[#A7B5AD]">
                        {member.insignias.length}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={member.pinResetRequired}
                          onClick={() => void handleResetPin(member)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold border border-[#D4DAD6] dark:border-[#24342B] rounded-md hover:bg-[#F7F8F7] dark:hover:bg-[#17231C] disabled:opacity-45 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          {member.pinResetRequired ? 'Habilitado' : 'Restablecer PIN'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Admin Only: Authorized Instructors Allowlist */}
      {instructorSession.isAdmin && (
        <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-2.5 pb-4 border-b border-[#E2E6E3] dark:border-[#24342B]">
            <ShieldCheck className="w-5 h-5 text-[var(--sena-accent-text)] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                Administración de Instructores Autorizados
              </h2>
              <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                Solo tu cuenta administradora principal puede habilitar o suspender correos Google
                para asumir el rol de instructor y crear sus propias fichas.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleAddInstructor}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div>
              <label
                htmlFor="inst-email-allow"
                className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
              >
                Correo Google del instructor
              </label>
              <input
                id="inst-email-allow"
                type="email"
                required
                value={newInstEmail}
                onChange={(e) => setNewInstEmail(e.target.value)}
                placeholder="instructor.prueba@gmail.com"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
              />
            </div>

            <div>
              <label
                htmlFor="inst-name-allow"
                className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
              >
                Nombre del instructor
              </label>
              <input
                id="inst-name-allow"
                type="text"
                required
                value={newInstName}
                onChange={(e) => setNewInstName(e.target.value)}
                placeholder="Ej. Instructor Ficticio SENA"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
              />
            </div>

            <button
              type="submit"
              disabled={savingInst}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              {savingInst ? 'Autorizando...' : 'Autorizar instructor'}
            </button>
          </form>

          {authorizedList.length > 0 && (
            <div className="divide-y divide-[#E2E6E3] dark:divide-[#24342B] border-t border-[#E2E6E3] dark:border-[#24342B]">
              {authorizedList.map((item) => (
                <div
                  key={item.email}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-[#111815] dark:text-[#F1F5F2]">
                      {item.displayName}
                    </p>
                    <p className="font-mono text-xs text-[#6B7670] dark:text-[#87968E]">
                      {item.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleInstructor(item)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md border cursor-pointer ${
                      item.active
                        ? 'bg-[#ECFDF5] dark:bg-[#12261C] border-[#1B6B00]/30 text-[#1B6B00] dark:text-[#4ED10A]'
                        : 'bg-[#FEF2F2] dark:bg-[#2F1517] border-[#B91C1C]/35 text-[#B91C1C] dark:text-[#F87171]'
                    }`}
                  >
                    {item.active ? 'Habilitado' : 'Suspendido'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Admin Only: Official SENA Symbols Image Management */}
      {instructorSession.isAdmin && (
        <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-2.5 pb-4 border-b border-[#E2E6E3] dark:border-[#24342B]">
            <ImageIcon className="w-5 h-5 text-[var(--sena-accent-text)] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                Administración de Imágenes Institucionales Oficiales SENA
              </h2>
              <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                Solo tu cuenta administradora puede cargar, reemplazar o retirar las imágenes
                oficiales verificadas del Escudo, Bandera y Logosímbolo del SENA (PNG, JPG o
                WebP). Se almacenan en Firestore y se muestran en el módulo Identidad SENA.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {SYMBOL_IDS.map((symbolId) => {
              const meta = INSTITUTIONAL_SYMBOL_META[symbolId];
              const existingAsset = institutionalAssets[symbolId];
              const isBusy = savingSymbolId === symbolId;

              return (
                <div
                  key={symbolId}
                  className="bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[#111815] dark:text-[#F1F5F2]">
                          {meta.title}
                        </h3>
                        <p className="text-[11px] text-[#4A5550] dark:text-[#A7B5AD] mt-0.5">
                          {meta.subtitle}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                          existingAsset
                            ? 'bg-[#ECFDF5] dark:bg-[#12261C] text-[#1B6B00] dark:text-[#4ED10A]'
                            : 'bg-white dark:bg-[#111A15] text-[#6B7670] dark:text-[#87968E] border border-[#E2E6E3] dark:border-[#24342B]'
                        }`}
                      >
                        {existingAsset ? 'Cargada' : 'Pendiente'}
                      </span>
                    </div>

                    <div className="h-36 rounded-lg border border-[#E2E6E3] dark:border-[#24342B] bg-white dark:bg-[#111A15] flex items-center justify-center p-3 overflow-hidden">
                      {existingAsset ? (
                        <img
                          src={existingAsset.imageDataUrl}
                          alt={meta.title}
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <p className="text-xs text-center text-[#6B7670] dark:text-[#87968E]">
                          {meta.officialHint}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`symbol-note-${symbolId}`}
                        className="block text-[11px] font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
                      >
                        Referencia o fuente oficial
                      </label>
                      <input
                        id={`symbol-note-${symbolId}`}
                        type="text"
                        value={symbolSourceNotes[symbolId]}
                        onChange={(e) =>
                          setSymbolSourceNotes((prev) => ({
                            ...prev,
                            [symbolId]: e.target.value,
                          }))
                        }
                        maxLength={200}
                        placeholder="Ej. Manual de Identidad Visual SENA"
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-md text-[#111815] dark:text-[#F1F5F2]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E6E3] dark:border-[#24342B]">
                    <label
                      htmlFor={`symbol-file-${symbolId}`}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                        isBusy
                          ? 'opacity-50 pointer-events-none bg-[#D4DAD6] text-[#4A5550]'
                          : 'bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] text-[var(--sena-primary-fg)]'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {isBusy
                        ? 'Procesando...'
                        : existingAsset
                          ? 'Reemplazar'
                          : 'Cargar imagen'}
                    </label>
                    <input
                      id={`symbol-file-${symbolId}`}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={isBusy}
                      onChange={(e) => void handleUploadSymbolImage(symbolId, e)}
                      className="sr-only"
                    />
                    {existingAsset && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDeleteSymbolImage(symbolId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] border border-[#B91C1C]/35 rounded-md hover:bg-[#FEF2F2] dark:hover:bg-[#2F1517] cursor-pointer disabled:opacity-45"
                        title={`Retirar ${meta.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Retirar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Admin Only: Apprentice Audiovisual Manual Link (Google Drive) */}
      {instructorSession.isAdmin && (
        <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E2E6E3] dark:border-[#24342B]">
            <div className="flex items-start gap-2.5">
              <PlayCircle className="w-5 h-5 text-[var(--sena-accent-text)] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                  Manual Audiovisual del Aprendiz (Landing Page · Google Drive)
                </h2>
                <p className="text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                  Solo tu cuenta administradora puede definir o actualizar el enlace oficial en
                  Google Drive del botón «Ver manual del aprendiz» en la pantalla inicial.
                  Cualquier visitante puede abrirlo sin iniciar sesión.
                </p>
              </div>
            </div>
            <span
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-md shrink-0 ${
                apprenticeManualConfig && isValidGoogleDriveUrl(apprenticeManualConfig.driveUrl)
                  ? 'bg-[#ECFDF5] dark:bg-[#12261C] text-[#1B6B00] dark:text-[#4ED10A]'
                  : 'bg-[#F7F8F7] dark:bg-[#17231C] text-[#6B7670] dark:text-[#87968E] border border-[#E2E6E3] dark:border-[#24342B]'
              }`}
            >
              {apprenticeManualConfig && isValidGoogleDriveUrl(apprenticeManualConfig.driveUrl)
                ? 'Configurado'
                : 'Pendiente'}
            </span>
          </div>

          <form onSubmit={handleSaveApprenticeManualUrl} className="space-y-3">
            <div>
              <label
                htmlFor="admin-apprentice-manual-url"
                className="block text-xs font-medium text-[#4A5550] dark:text-[#A7B5AD] mb-1"
              >
                Enlace permitido de Google Drive (archivo de video compartido)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="admin-apprentice-manual-url"
                  type="url"
                  value={manualDriveUrlInput}
                  onChange={(e) => setManualDriveUrlInput(e.target.value)}
                  placeholder="https://drive.google.com/file/d/.../view"
                  maxLength={512}
                  className="flex-1 min-w-0 px-3 py-2 text-sm font-mono bg-white dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2]"
                />
                {manualDriveUrlInput && (
                  <button
                    type="button"
                    onClick={() => setManualDriveUrlInput('')}
                    className="px-3 py-2 text-xs font-medium border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2] cursor-pointer shrink-0"
                  >
                    Limpiar
                  </button>
                )}
              </div>
              <p className="mt-1.5 text-[11px] text-[#6B7670] dark:text-[#87968E]">
                Solo se admiten enlaces HTTPS de Google Drive (drive.google.com/file/d/...,
                drive.google.com/open?id=... o carpetas compartidas en drive.google.com).
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E6E3] dark:border-[#24342B]">
              <div className="flex flex-wrap items-center gap-2">
                {apprenticeManualConfig && isValidGoogleDriveUrl(apprenticeManualConfig.driveUrl) && (
                  <a
                    href={apprenticeManualConfig.driveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#111815] dark:text-[#F1F5F2] bg-[#F7F8F7] dark:bg-[#17231C] border border-[#D4DAD6] dark:border-[#24342B] hover:bg-white dark:hover:bg-[#1D2C23] rounded-lg transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[var(--sena-accent-text)]" />
                    Probar enlace en nueva pestaña
                  </a>
                )}
                {apprenticeManualConfig && (
                  <button
                    type="button"
                    disabled={savingManualUrl}
                    onClick={() => void handleDeleteApprenticeManualUrl()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] border border-[#B91C1C]/35 rounded-lg hover:bg-[#FEF2F2] dark:hover:bg-[#2F1517] cursor-pointer disabled:opacity-45"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Retirar enlace
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={savingManualUrl}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg cursor-pointer disabled:opacity-50"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                {savingManualUrl
                  ? 'Guardando...'
                  : apprenticeManualConfig
                    ? 'Actualizar enlace del manual'
                    : 'Guardar enlace del manual'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
