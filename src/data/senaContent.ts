export type CompetencyAxis =
  | 'identidad'
  | 'derechos'
  | 'deberes'
  | 'debido_proceso';

export const AXIS_LABELS: Record<CompetencyAxis, string> = {
  identidad: 'Identidad y Símbolos SENA',
  derechos: 'Derechos y Bienestar',
  deberes: 'Deberes y Prohibiciones',
  debido_proceso: 'Faltas y Debido Proceso',
};

export const DEFAULT_APPROPRIATION_THRESHOLD = 70;

export interface SenaSymbolItem {
  id: 'pinon' | 'caduceo' | 'cafe' | 'logosimbolo' | 'bandera';
  name: string;
  category: string;
  meaning: string;
  apprenticeConnection: string;
  svgRegionLabel: string;
}

export const SENA_SYMBOLS: SenaSymbolItem[] = [
  {
    id: 'pinon',
    name: 'El Piñón Dentado',
    category: 'Escudo SENA · Sector Industria',
    meaning:
      'Representa al sector industrial y manufacturero del país. Simboliza la precisión técnica, la transformación productiva y la fuerza de la formación para el trabajo.',
    apprenticeConnection:
      'En tu ambiente de formación, significa rigor técnico, cuidado de maquinaria y cultura de calidad desde el primer día.',
    svgRegionLabel: 'Sector Industria',
  },
  {
    id: 'caduceo',
    name: 'El Caduceo',
    category: 'Escudo SENA · Sector Comercio y Servicios',
    meaning:
      'Asociado históricamente al comercio, la gestión y los servicios. Refleja la articulación entre el conocimiento técnico, la ética profesional y el intercambio económico.',
    apprenticeConnection:
      'Te recuerda que toda competencia técnica debe ir acompañada de comunicación asertiva, servicio y honestidad.',
    svgRegionLabel: 'Comercio y Servicios',
  },
  {
    id: 'cafe',
    name: 'El Ramo de Café',
    category: 'Escudo SENA · Sector Primario y Extractivo',
    meaning:
      'Honra al sector agropecuario, rural y extractivo de Colombia. Simboliza el arraigo territorial, la sostenibilidad ambiental y el desarrollo regional.',
    apprenticeConnection:
      'Representa el respeto por los recursos naturales del centro de formación y la responsabilidad socioambiental.',
    svgRegionLabel: 'Sector Primario',
  },
  {
    id: 'logosimbolo',
    name: 'Logosímbolo Institucional',
    category: 'Identidad Visual · El Aprendiz hacia el futuro',
    meaning:
      'Muestra de forma gráfica los senderos que confluyen hacia una figura humana proyectada hacia arriba: el aprendiz como protagonista de su proyecto de vida.',
    apprenticeConnection:
      'Eres el centro de la Formación Profesional Integral: aprender a aprender, aprender a hacer y aprender a ser.',
    svgRegionLabel: 'Logosímbolo',
  },
  {
    id: 'bandera',
    name: 'La Bandera Blanca y Verde',
    category: 'Símbolo Patrio SENA · Paz y Esperanza',
    meaning:
      'Fondo blanco que representa la paz, la transparencia y la convivencia pacífica; en el centro, el escudo SENA en verde institucional que simboliza libertad, vida y productividad.',
    apprenticeConnection:
      'Expresa el pacto de convivencia pacífica dentro del centro de formación y el respeto mutuo entre instructores y aprendices.',
    svgRegionLabel: 'Bandera SENA',
  },
];

export interface HimnoStanza {
  id: string;
  title: string;
  excerpt: string;
  pedagogicalMeaning: string;
  reflectionQuestion: string;
}

export const SENA_HIMNO_STANZAS: HimnoStanza[] = [
  {
    id: 'coro',
    title: 'Coro · Vocación de Transformación',
    excerpt:
      'Estudiantes del SENA adelante, por Colombia luchad con amor, con el ánimo noble y radiante transformémosla en mundo mejor.',
    pedagogicalMeaning:
      'La formación gratuita y de calidad del SENA es una herramienta de transformación social y regional, no solo un título individual.',
    reflectionQuestion:
      '¿Qué problema real de tu comunidad o sector productivo te gustaría ayudar a resolver con lo que aprendes aquí?',
  },
  {
    id: 'estrofa1',
    title: 'Estrofa I · Ciencia, Técnica y Patria',
    excerpt:
      'De la patria el futuro destino, en las manos del joven está; el trabajo es seguro camino que el progreso a Colombia dará.',
    pedagogicalMeaning:
      'Dignifica el trabajo técnico y tecnológico como motor de movilidad social y soberanía productiva para Colombia.',
    reflectionQuestion:
      '¿Cómo proyectas tu disciplina diaria de estudio hacia tu próxima etapa productiva?',
  },
  {
    id: 'estrofa2',
    title: 'Estrofa II · Aprender Haciendo',
    excerpt:
      'En la forja del SENA se forman hombres libres que anhelan triunfar, con la ciencia y la técnica unidas, nuevos rumbos de paz trazarán.',
    pedagogicalMeaning:
      'Resume el modelo pedagógico SENA: unir conocimiento científico-tecnológico con práctica real en ambientes productivos.',
    reflectionQuestion:
      '¿Qué valor ético consideras indispensable cuando trabajas en equipo dentro del taller o laboratorio?',
  },
];

export const SENA_VALUES = [
  {
    title: 'Honestidad',
    description:
      'Actúo con verdad en mis evidencias de aprendizaje, evitando el fraude y el plagio académico.',
  },
  {
    title: 'Respeto',
    description:
      'Reconozco la dignidad de instructores, compañeros y personal administrativo en todo ambiente presencial o virtual.',
  },
  {
    title: 'Compromiso',
    description:
      'Asumo con puntualidad y constancia mi ruta de aprendizaje, tanto en etapa lectiva como productiva.',
  },
  {
    title: 'Diligencia',
    description:
      'Cuido los equipos, herramientas, insumos y ambientes de formación como patrimonio público de todos los colombianos.',
  },
  {
    title: 'Justicia',
    description:
      'Cumplo los acuerdos de convivencia y defiendo el debido proceso con objetividad y transparencia.',
  },
  {
    title: 'Solidaridad',
    description:
      'Colaboro activamente en los proyectos formativos y apoyo a mis compañeros frente a dificultades académicas.',
  },
];

export type RegulationCategory =
  | 'todos'
  | 'derechos'
  | 'deberes'
  | 'prohibiciones'
  | 'faltas'
  | 'etapa_productiva';

export interface RegulationItem {
  id: string;
  category: Exclude<RegulationCategory, 'todos'>;
  articleRef: string;
  title: string;
  summary: string;
  practicalExample: string;
}

export const REGULATION_ITEMS: RegulationItem[] = [
  {
    id: 'der-1',
    category: 'derechos',
    articleRef: 'Acuerdo 009 de 2024 · Derechos en Formación Integral',
    title: 'Recibir formación profesional integral de calidad',
    summary:
      'Acceder gratuitamente a ambientes dotados, orientación de instructores, materiales de formación y evaluación objetiva según el diseño curricular.',
    practicalExample:
      'Conocer desde el inicio las guías de aprendizaje, criterios de evaluación y cronograma de tu programa.',
  },
  {
    id: 'der-2',
    category: 'derechos',
    articleRef: 'Acuerdo 009 de 2024 · Bienestar al Aprendiz',
    title: 'Acceder a programas de Bienestar y apoyo socioeconómico',
    summary:
      'Participar en actividades culturales, deportivas, acompañamiento psicosocial y postularse a apoyos de sostenimiento o monitorías según convocatoria.',
    practicalExample:
      'Solicitar orientación en Bienestar al Aprendiz si atraviesas una situación personal que afecte tu permanencia.',
  },
  {
    id: 'der-3',
    category: 'derechos',
    articleRef: 'Acuerdo 009 de 2024 · Garantías y Debido Proceso',
    title: 'Ser escuchado y ejercer el derecho a la defensa',
    summary:
      'Ante cualquier presunto incumplimiento o falta, recibir notificación formal, presentar descargos y aportar pruebas antes de una decisión.',
    practicalExample:
      'Si eres citado a Comité de Evaluación y Seguimiento, tienes derecho a conocer las pruebas y presentar tu versión.',
  },
  {
    id: 'deb-1',
    category: 'deberes',
    articleRef: 'Acuerdo 009 de 2024 · Asistencia y Puntualidad',
    title: 'Cumplir con las actividades y justificar inasistencias',
    summary:
      'Asistir puntualmente a sesiones presenciales y sincrónicas, entregar evidencias en la plataforma LMS y reportar oportunamente cualquier ausencia.',
    practicalExample:
      'Si tienes una incapacidad médica o calamidad, avisa a tu instructor y radica el soporte dentro de los tiempos institucionales.',
  },
  {
    id: 'deb-2',
    category: 'deberes',
    articleRef: 'Acuerdo 009 de 2024 · Seguridad y EPP',
    title: 'Usar elementos de protección personal e identificación',
    summary:
      'Portar el carné institucional en lugar visible y utilizar obligatoriamente los Elementos de Protección Personal (EPP) en talleres y laboratorios.',
    practicalExample:
      'No operar máquinas ni ingresar a prácticas eléctricas o químicas sin gafas, botas dieléctricas o guantes asignados.',
  },
  {
    id: 'deb-3',
    category: 'deberes',
    articleRef: 'Acuerdo 009 de 2024 · Patrimonio Público',
    title: 'Cuidar los ambientes, equipos y recursos de aprendizaje',
    summary:
      'Hacer uso racional y responsable de computadores, maquinaria, software, conectividad y espacios físicos del Centro de Formación.',
    practicalExample:
      'Dejar tu puesto de trabajo limpio, reportar fallas técnicas al instructor y no instalar software sin autorización.',
  },
  {
    id: 'pro-1',
    category: 'prohibiciones',
    articleRef: 'Acuerdo 009 de 2024 · Integridad Académica',
    title: 'Plagiar o suplantar evidencias de aprendizaje',
    summary:
      'Está prohibido copiar trabajos de terceros, presentar evidencias generadas sin autoría propia ni suplantar a otro aprendiz en evaluaciones o asistencia.',
    practicalExample:
      'Entregar el código o informe de otro compañero cambiando únicamente el nombre constituye falta disciplinaria y académica.',
  },
  {
    id: 'pro-2',
    category: 'prohibiciones',
    articleRef: 'Acuerdo 009 de 2024 · Convivencia Segura',
    title: 'Ingresar o consumir sustancias psicoactivas o armas',
    summary:
      'Se prohíbe ingresar, portar, distribuir o permanecer bajo efectos de alcohol o sustancias psicoactivas, así como portar armas en el centro o prácticas.',
    practicalExample:
      'Aplica tanto en la sede del SENA como en salidas pedagógicas, empresas patrocinadoras y eventos institucionales.',
  },
  {
    id: 'fal-1',
    category: 'faltas',
    articleRef: 'Acuerdo 009 de 2024 · Clasificación de Faltas',
    title: 'Diferencia entre faltas académicas y disciplinarias',
    summary:
      'Las faltas académicas se relacionan con el cumplimiento del proceso de aprendizaje; las disciplinarias afectan la convivencia, ética, seguridad o bienes institucionales.',
    practicalExample:
      'No aprobar un resultado de aprendizaje genera un Plan de Mejoramiento; agredir a un compañero o adulterar un documento activa proceso disciplinario.',
  },
  {
    id: 'eta-1',
    category: 'etapa_productiva',
    articleRef: 'Acuerdo 009 de 2024 · Etapa Productiva',
    title: 'Opciones válidas y seguimiento en Etapa Productiva',
    summary:
      'Puede desarrollarse mediante contrato de aprendizaje, vinculación laboral, pasantía, proyecto productivo o monitoría, siempre con registro y seguimiento en plataforma.',
    practicalExample:
      'Tienes un plazo reglamentario al finalizar tu etapa lectiva para gestionar y registrar tu etapa productiva con bitácoras quincenales.',
  },
];

export interface CaseOption {
  id: string;
  label: string;
  isRecommended: boolean;
  feedback: string;
}

export interface RegulationCase {
  id: string;
  title: string;
  categoryLabel: string;
  severity: 'Académica' | 'Disciplinaria Leve' | 'Disciplinaria Grave' | 'Preventiva';
  scenario: string;
  question: string;
  articleRef: string;
  dueProcessSteps: string[];
  options: CaseOption[];
}

export const REGULATION_CASES: RegulationCase[] = [
  {
    id: 'caso-inasistencia',
    title: 'Caso 1 · Inasistencia continua sin justificación',
    categoryLabel: 'Permanencia y Deserción',
    severity: 'Académica',
    articleRef: 'Acuerdo 009 de 2024 · Art. 30 (Seguimiento a la inasistencia y deserción)',
    scenario:
      'Mateo lleva tres (3) días hábiles consecutivos sin asistir a formación presencial ni responder mensajes en el LMS. Tampoco ha informado a su instructor o vocero de ficha.',
    question:
      'Según el debido proceso en el Reglamento del Aprendiz SENA (Acuerdo 009 de 2024), ¿qué ruta corresponde activar primero?',
    dueProcessSteps: [
      '1. Verificación de inasistencias por el instructor',
      '2. Requerimiento formal al aprendiz (5 días hábiles para justificar)',
      '3. Análisis con Bienestar al Aprendiz si hay dificultad',
      '4. Comité de Evaluación y Seguimiento / Deserción si no responde',
    ],
    options: [
      {
        id: 'opt-a',
        label: 'Solicitar de inmediato la cancelación de matrícula por abandono definitivo del proceso',
        isRecommended: false,
        feedback:
          'Incorrecto. Cancelar sin requerimiento previo vulnera el debido proceso y el derecho del aprendiz a presentar justificación o recibir apoyo de Bienestar.',
      },
      {
        id: 'opt-b',
        label: 'Enviar requerimiento formal con plazo reglamentario y articular apoyo con Bienestar',
        isRecommended: true,
        feedback:
          'Correcto. Primero se notifica y se otorga el plazo de cinco (5) días hábiles para justificar la ausencia o activar acompañamiento psicosocial antes de declarar deserción.',
      },
      {
        id: 'opt-c',
        label: 'Esperar hasta el cierre del trimestre académico para reportar la novedad en plataforma',
        isRecommended: false,
        feedback:
          'Incorrecto. La detección temprana evita la deserción definitiva y mantiene actualizado el registro académico oficial.',
      },
    ],
  },
  {
    id: 'caso-plagio',
    title: 'Caso 2 · Evidencia duplicada en plataforma LMS',
    categoryLabel: 'Integridad Académica',
    severity: 'Disciplinaria Grave',
    articleRef: 'Acuerdo 009 de 2024 · Prohibiciones y Faltas Disciplinarias (Fraude y plagio)',
    scenario:
      'Durante la revisión de la guía de proyecto, dos aprendices entregan exactamente el mismo archivo con las mismas capturas y solo cambian el nombre en la portada.',
    question:
      '¿Cómo debe catalogarse y tramitarse esta situación bajo el Reglamento del Aprendiz?',
    dueProcessSteps: [
      '1. Recolección de evidencias documentales por el instructor',
      '2. Informe al Coordinador Académico / Comité de Evaluación',
      '3. Citación a descargos garantizando defensa',
      '4. Medida formativa o sanción (ej. Plan de mejoramiento + llamado escrito o condicionamiento)',
    ],
    options: [
      {
        id: 'opt-a',
        label: 'Aprobar la entrega si ambos aprendices explican oralmente el contenido del informe',
        isRecommended: false,
        feedback:
          'Incorrecto. El plagio desconoce el criterio de evaluación individual y atenta contra el valor institucional de la honestidad.',
      },
      {
        id: 'opt-b',
        label: 'Retirar de manera verbal del ambiente de formación a los aprendices sin levantar acta',
        isRecommended: false,
        feedback:
          'Incorrecto. Ninguna sanción disciplinaria puede imponerse sin acta, descargos y acto administrativo motivado.',
      },
      {
        id: 'opt-c',
        label: 'Documentar la presunta falta y remitir evidencias al Comité de Evaluación y Seguimiento',
        isRecommended: true,
        feedback:
          'Correcto. El fraude o plagio en evidencias es una prohibición expresa; debe documentarse y tramitarse con respeto al debido proceso ante el Comité.',
      },
    ],
  },
  {
    id: 'caso-epp',
    title: 'Caso 3 · Ingreso a taller técnico sin EPP',
    categoryLabel: 'Seguridad y Autocuidado',
    severity: 'Preventiva',
    articleRef: 'Acuerdo 009 de 2024 · Deberes del Aprendiz y Seguridad en Ambientes',
    scenario:
      'En una práctica de soldadura y mecanizado, un aprendiz manifiesta que olvidó sus gafas de seguridad y botas dieléctricas, pero pide ingresar "solo a mirar un momento".',
    question:
      '¿Cuál es la actuación reglamentaria correcta para proteger al aprendiz y cumplir los deberes?',
    dueProcessSteps: [
      '1. Restricción preventiva del ingreso a zona de riesgo',
      '2. Sensibilización inmediata sobre deberes de autocuidado',
      '3. Asignación de actividad teórica alterna o préstamo institucional si existe',
      '4. Registro de seguimiento si la conducta es reiterativa',
    ],
    options: [
      {
        id: 'opt-a',
        label: 'Restringir el ingreso a la zona de riesgo sin EPP y asignar una actividad alterna segura',
        isRecommended: true,
        feedback:
          'Correcto. El uso de EPP es un deber obligatorio y protege la integridad física. Si se repite, puede generar llamado de atención formativo.',
      },
      {
        id: 'opt-b',
        label: 'Autorizar la entrada al área operativa siempre que mantenga distancia de las máquinas',
        isRecommended: false,
        feedback:
          'Incorrecto. Una chispa o proyección de material no respeta distancias; el deber de seguridad no admite excepciones informales.',
      },
      {
        id: 'opt-c',
        label: 'Permitir que comparta por turnos las gafas de seguridad con un compañero de mesa',
        isRecommended: false,
        feedback:
          'Incorrecto. Todos los aprendices dentro del área de taller deben contar simultáneamente con sus elementos completos.',
      },
    ],
  },
  {
    id: 'caso-etapa-productiva',
    title: 'Caso 4 · Incumplimiento en contrato de aprendizaje',
    categoryLabel: 'Etapa Productiva',
    severity: 'Disciplinaria Grave',
    articleRef: 'Acuerdo 009 de 2024 · Etapa Productiva y Seguimiento Empresarial',
    scenario:
      'Sofía inició su etapa productiva mediante contrato de aprendizaje, pero ha faltado reiteradamente a la empresa sin excusa y dejó de subir las bitácoras quincenales al seguimiento SENA.',
    question:
      '¿Qué consecuencia reglamentaria puede derivarse si no corrige su desempeño oportunamente?',
    dueProcessSteps: [
      '1. Reporte del coformador empresarial e instructor de seguimiento',
      '2. Plan de mejoramiento o llamado de atención concertado',
      '3. Análisis en Comité de Evaluación y Seguimiento',
      '4. Posible terminación del contrato por justa causa y condicionamiento o cancelación de matrícula',
    ],
    options: [
      {
        id: 'opt-a',
        label: 'No genera efectos académicos porque las competencias de la etapa lectiva ya cerraron',
        isRecommended: false,
        feedback:
          'Incorrecto. La etapa productiva es parte integral del proceso formativo y está regida por el Reglamento del Aprendiz SENA.',
      },
      {
        id: 'opt-b',
        label: 'Activa plan de seguimiento y comité, con riesgo de terminación contractual y sanción',
        isRecommended: true,
        feedback:
          'Correcto. En etapa productiva representas la imagen institucional del SENA y debes cumplir horario, funciones y bitácoras de seguimiento.',
      },
      {
        id: 'opt-c',
        label: 'Puede finalizar el vínculo unilateralmente y cambiar de empresa sin informar al centro',
        isRecommended: false,
        feedback:
          'Incorrecto. Abandonar unilateralmente un contrato de aprendizaje sin aval del SENA genera bloqueo o cancelación del proceso.',
      },
    ],
  },
];

export const SENA_LOGO_DATA_URI =
  'data:image/svg+xml,%3c?xml%20version=%271.0%27%20encoding=%27utf-8%27?%3e%3csvg%20version=%271.1%27%20xmlns=%27http://www.w3.org/2000/svg%27%20viewBox=%270%200%201000%201000%27%3e%3cstyle%20type=%27text/css%27%3e.st0{fill:%2339a900;}%3c/style%3e%3cpath%20class=%27st0%27%20d=%27M504.2,20.5c-58.3,0.1-105.6,47.4-105.5,105.8c0.1,58.3,47.4,105.6,105.7,105.6c58.3,0,105.6-47.3,105.6-105.7V126C609.9,67.6,562.6,20.4,504.2,20.5z%20M155.6,264.6c-18.6,0.1-37.5,1.1-55.2,5.6c-11.7,3-23,7.8-30.3,15.4c-9.2,9.5-10.4,22.3-5.9,33.3c4,9.7,14.8,16.9,26.8,21.1c25.9,8.9,54.6,10.7,81.8,16.3c5,1.2,10.6,2.6,13.7,6c3.2,4.1,1.3,9.7-4,12.2c-8.8,4.5-20.1,4.5-30.4,4.4c-9.4-0.4-19.7-1.2-27.2-5.9c-5.5-3.4-6.5-9.1-5.2-14.1l-60.6,0c-0.2,9.2,1.6,18.9,8.4,26.8c5.6,6.8,14.8,11.5,24.6,14.4c15.7,4.6,32.7,6,49.4,6.4c22.7,0.4,45.8-0.3,67.6-5.4c13-3.2,25.8-8.3,34.1-16.6c14.8-14.8,11.3-38.3-8.3-49.8c-9.8-5.7-21.5-9.2-33.4-11.5c-17.5-3.6-35.3-6.3-52.9-9.2c-6.2-1.2-12.8-2.3-18-5.2c-5.5-2.9-5.9-9.8-0.3-12.9c7.2-4.1,16.8-4,25.4-4c9.1,0.2,19,0.7,26.5,5c4.2,2.3,5.9,6.3,5.9,10.1l57.6-0.1c-0.2-7.3-1.6-14.9-6.9-21.2c-6.2-7.8-17.1-12.7-28.3-15.5C192.8,265.6,174.1,264.7,155.6,264.6L155.6,264.6z%20M280.6,268.9l0,137.7l168.1,0l0-30H342.3v-26.7h94.9v-29.3h-94.9l0-21.9l102.6,0l-0.1-29.7L280.6,268.9z%20M557.5,269c0,0-51.9,0-77.9,0l0,137.7l59,0l0-92.7l80.8,92.6l81,0.1l0-137.7l-59.1,0l0.1,92L557.5,269z%20M805.6,269.2c0,0-63.6,91.9-95.6,137.7l61.9,0l14.9-24.8h95.7l13.9,24.9l68.8,0L874,269.2L805.6,269.2z%20M836.6,302.1l29.4,49.9l-60.7,0.1L836.6,302.1z%20M10.6,445.6l0.5,75l280.1-1c14.3,3.1,22.6,12.4,19.7,33.5L138.6,854.7l56.1,52.5l266.9-461.6L10.6,445.6z%20M545.2,446.2l262.4,459.6l58-52.1L691.3,552.9c-2.9-21.2,5.4-30.6,19.7-33.7l280.2,1l-0.1-73.7L545.2,446.2z%20M500.9,522.3L254.8,944.7l65.4,31.9L484.4,699c5.7-4.6,11.4-7.1,17.1-7.3c6-0.2,12.2,2,18.3,6.8l163.8,278.4l67.4-35.2L500.9,522.3z%27/%3e%3c/svg%3e';

export interface SenaBadgeDefinition {
  id:
    | 'primer_diagnostico'
    | 'embajador_identidad'
    | 'guardian_reglamento'
    | 'racha_x5'
    | 'apropiacion_total'
    | 'voz_activa';
  title: string;
  description: string;
  criteria: string;
}

export const SENA_BADGES: SenaBadgeDefinition[] = [
  {
    id: 'primer_diagnostico',
    title: 'Primer Diagnóstico Completado',
    description: 'Registraste tu evaluación diagnóstica y consolidaste tu punto de partida formativo.',
    criteria: 'Completar el diagnóstico integral de 10 situaciones.',
  },
  {
    id: 'embajador_identidad',
    title: 'Embajador de Identidad SENA',
    description: 'Interpretaste con precisión el escudo, el logosímbolo y el propósito histórico institucional.',
    criteria: 'Lograr 100% en el eje Identidad y Símbolos SENA.',
  },
  {
    id: 'guardian_reglamento',
    title: 'Guardián del Reglamento 009',
    description: 'Aplicaste correctamente derechos, deberes y debido proceso según el Acuerdo 009 de 2024.',
    criteria: 'Lograr 100% simultáneo en Derechos, Deberes y Debido Proceso.',
  },
  {
    id: 'racha_x5',
    title: 'Racha Continua x5',
    description: 'Demostraste consistencia argumentativa respondiendo cinco o más situaciones consecutivas.',
    criteria: 'Alcanzar una racha máxima de al menos 5 aciertos seguidos.',
  },
  {
    id: 'apropiacion_total',
    title: 'Apropiación Sobresaliente',
    description: 'Alcanzaste dominio integral superior al 90% en cultura institucional y normativa SENA.',
    criteria: 'Obtener 90% o más en la evaluación diagnóstica.',
  },
  {
    id: 'voz_activa',
    title: 'Voz Activa de Ficha',
    description: 'Participaste en espacios reflexivos o de sensibilización interactiva dentro de tu cohorte.',
    criteria: 'Participar en Sala en Vivo o completar módulos interactivos.',
  },
];

export interface QuizQuestion {
  id: string;
  axis: CompetencyAxis;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  reference: string;
}

export const DIAGNOSTIC_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    axis: 'identidad',
    prompt:
      'En una jornada de inducción, un equipo de aprendices de logística debe explicar cómo el escudo del SENA conecta la formación profesional con la economía colombiana. ¿Qué interpretación resulta institucionalmente correcta?',
    options: [
      'El piñón dentado simboliza la industria, el caduceo representa comercio y servicios, y el ramo de café evoca el sector primario y agropecuario.',
      'El piñón dentado simboliza la autonomía regional, el caduceo representa el área de bienestar, y el ramo de café evoca el sector exportador textil.',
      'El piñón dentado simboliza la educación media técnica, el caduceo representa la disciplina escolar, y el ramo de café evoca la cultura cafetera regional.',
      'El piñón dentado simboliza la innovación digital, el caduceo representa las alianzas gremiales, y el ramo de café evoca el turismo ecológico nacional.',
    ],
    correctIndex: 0,
    explanation:
      'El escudo oficial del SENA integra los tres grandes sectores económicos definidos en su origen institucional (Decreto 164 de 1957 y Ley 119 de 1994): industria (piñón dentado), comercio y servicios (caduceo) y sector primario/extractivo (ramo de café).',
    reference: 'Manual de Identidad Corporativa SENA · Ley 119 de 1994',
  },
  {
    id: 'q2',
    axis: 'identidad',
    prompt:
      'Un aprendiz consulta el Manual de Identidad Corporativa para diseñar la portada de su proyecto formativo y nota que el logosímbolo presenta tres senderos que convergen hacia una figura humana abierta hacia lo alto. ¿Qué concepto pedagógico sintetiza este símbolo?',
    options: [
      'La separación administrativa entre la etapa lectiva presencial y las convocatorias de empleo.',
      'La centralidad del aprendiz como protagonista de su formación hacia su proyecto de vida.',
      'La jerarquía normativa que ubica a las coordinaciones académicas sobre los comités locales.',
      'La distribución obligatoria de las jornadas diurna, nocturna y mixta en cada regional.',
    ],
    correctIndex: 1,
    explanation:
      'En el logosímbolo del SENA, los tres caminos convergen en la figura del aprendiz proyectado hacia adelante, reflejando la Formación Profesional Integral centrada en aprender a aprender, aprender a hacer y aprender a ser.',
    reference: 'Manual de Identidad Corporativa SENA · Logosímbolo Institucional',
  },
  {
    id: 'q3',
    axis: 'identidad',
    prompt:
      'Durante la apertura de un encuentro regional, el instructor relaciona la Bandera del SENA y el Himno institucional con el proyecto de vida de la ficha. ¿Qué síntesis refleja con mayor fidelidad el sentido de ambos símbolos?',
    options: [
      'Promueven la competencia individual entre centros para alcanzar indicadores anuales de cobertura.',
      'Subordinan la práctica técnica en taller al cumplimiento exclusivo de metas administrativas.',
      'Articulan la convivencia pacífica y la productividad con la transformación social desde el trabajo.',
      'Limitan la participación de los aprendices únicamente a ceremonias protocolarias de certificación.',
    ],
    correctIndex: 2,
    explanation:
      'La bandera blanca y verde expresa paz, transparencia, vida y productividad; en sintonía con el Himno ("con la ciencia y la técnica unidas, nuevos rumbos de paz trazarán"), ambos símbolos vinculan el trabajo digno con la transformación del país.',
    reference: 'Manual de Identidad Corporativa SENA · Bandera e Himno Institucional',
  },
  {
    id: 'q4',
    axis: 'derechos',
    prompt:
      'Una aprendiz de segundo trimestre sufre una calamidad médica familiar documentada que le impide asistir durante tres semanas continuas. Para proteger su permanencia sin afectar su historial por abandono, ¿qué ruta debe activar primero según sus derechos?',
    options: [
      'Solicitar orientación en Bienestar al Aprendiz y radicar formalmente novedad de aplazamiento o permiso.',
      'Suspender su asistencia de manera unilateral mientras presenta evidencias atrasadas al finalizar el año.',
      'Pedir al vocero de la ficha que firme la asistencia diaria en representación suya ante el instructor.',
      'Solicitar la convalidación automática de los resultados de aprendizaje pendientes sin evaluación.',
    ],
    correctIndex: 0,
    explanation:
      'El Acuerdo 009 de 2024 garantiza el derecho a recibir acompañamiento de Bienestar al Aprendiz y a tramitar oportunamente novedades académicas (como aplazamiento o justificación soportada) para salvaguardar el proceso formativo.',
    reference: 'Acuerdo 009 de 2024 · Derechos del Aprendiz y Bienestar',
  },
  {
    id: 'q5',
    axis: 'derechos',
    prompt:
      'Un aprendiz recibe un informe académico que señala una presunta falta disciplinaria cometida en el laboratorio. Antes de que la Subdirección del Centro adopte cualquier medida sancionatoria, ¿qué garantía reglamentaria debe cumplirse?',
    options: [
      'La aprobación previa del vocero estudiantil mediante votación abierta de toda la ficha.',
      'La notificación formal de los hechos, el derecho a presentar descargos y la valoración de pruebas.',
      'La firma obligatoria de un acudiente externo, independientemente de la mayoría de edad.',
      'La suspensión inmediata del acceso a la plataforma LMS mientras culmina el trimestre.',
    ],
    correctIndex: 1,
    explanation:
      'Conforme al principio del debido proceso consagrado en el Acuerdo 009 de 2024, ningún aprendiz puede ser sancionado sin comunicación formal de los hechos, oportunidad de ser escuchado en descargos y revisión objetiva de las evidencias.',
    reference: 'Acuerdo 009 de 2024 · Principio del Debido Proceso',
  },
  {
    id: 'q6',
    axis: 'deberes',
    prompt:
      'Al iniciar una práctica en el taller de mantenimiento industrial, un aprendiz argumenta que solo observará la demostración de sus compañeros y solicita ingresar sin gafas de seguridad ni botas dieléctricas. ¿Qué principio reglamentario aplica?',
    options: [
      'El uso de Elementos de Protección Personal aplica exclusivamente para quien opera la máquina principal.',
      'La exención temporal procede cuando el aprendiz manifiesta experiencia laboral previa en el área.',
      'El porte del carné y el uso integral de los EPP son deberes obligatorios en toda zona de riesgo.',
      'La exigencia de elementos de protección solo rige durante las pruebas finales de certificación.',
    ],
    correctIndex: 2,
    explanation:
      'El Reglamento del Aprendiz (Acuerdo 009 de 2024) establece como deber esencial respetar las normas de seguridad industrial, portar identificación y utilizar los EPP en talleres y laboratorios sin excepciones informales.',
    reference: 'Acuerdo 009 de 2024 · Deberes de Autocuidado y Seguridad',
  },
  {
    id: 'q7',
    axis: 'deberes',
    prompt:
      'Al revisar una evidencia grupal cargada en el LMS institucional, el instructor detecta que dos aprendices entregaron exactamente el informe técnico de otra ficha modificando solo los nombres de portada. ¿Por qué esta conducta activa un proceso reglamentario?',
    options: [
      'Porque el trabajo colaborativo entre distintas fichas requiere autorización de la empresa patrocinadora.',
      'Porque el formato institucional prohíbe reutilizar plantillas gráficas descargadas de internet.',
      'Porque entregar evidencias sin autoría genuina vulnera las prohibiciones sobre fraude y plagio.',
      'Porque la plataforma digital bloquea automáticamente archivos que superen dos entregas simultáneas.',
    ],
    correctIndex: 2,
    explanation:
      'El Acuerdo 009 de 2024 tipifica expresamente entre las prohibiciones cometer fraude o plagio en evaluaciones, guías o evidencias de aprendizaje, ya que atenta contra la honestidad y la validez de las competencias certificadas.',
    reference: 'Acuerdo 009 de 2024 · Prohibiciones e Integridad Académica',
  },
  {
    id: 'q8',
    axis: 'deberes',
    prompt:
      'En el ambiente de formación TIC, un aprendiz detecta que un equipo de cómputo presenta fallas eléctricas intermitentes en la fuente de poder. ¿Qué actuación responde adecuadamente al deber de cuidado del patrimonio institucional?',
    options: [
      'Reportar de inmediato la novedad técnica al instructor y abstenerse de intervenir internamente el equipo.',
      'Abrir el gabinete por iniciativa propia para intentar reconectar los cables antes del cierre de sesión.',
      'Continuar utilizando el equipo hasta finalizar la guía y trasladar el aviso al grupo de mensajería.',
      'Desconectar el computador sin aviso y asignar el incidente únicamente al personal de servicios generales.',
    ],
    correctIndex: 0,
    explanation:
      'Los equipos y ambientes del SENA son patrimonio público; el deber del aprendiz consiste en hacer uso responsable de los recursos, proteger la seguridad del entorno y reportar fallas oportunamente al instructor encargado.',
    reference: 'Acuerdo 009 de 2024 · Cuidado de Bienes y Ambientes de Formación',
  },
  {
    id: 'q9',
    axis: 'debido_proceso',
    prompt:
      'Un aprendiz de formación presencial acumula tres (3) días hábiles continuos de inasistencia injustificada sin comunicarse con el centro. Según el Artículo 30 del Acuerdo 009 de 2024, ¿cuál es el paso previo indispensable antes de declarar la deserción?',
    options: [
      'Expedir el mismo día el acto administrativo de cancelación de matrícula por abandono definitivo.',
      'Enviar requerimiento formal otorgando cinco (5) días hábiles para justificar su inasistencia.',
      'Reasignar automáticamente al aprendiz hacia modalidad virtual asincrónica sin consultar su ficha.',
      'Aplicar un llamado de atención verbal al finalizar el trimestre durante el cierre de competencias.',
    ],
    correctIndex: 1,
    explanation:
      'El Artículo 30 del Acuerdo 009 de 2024 dispone que, ante tres (3) días continuos o cinco (5) discontinuos de inasistencia injustificada en formación presencial, el coordinador o instructor requiere formalmente al aprendiz para que en máximo cinco (5) días hábiles presente evidencias o justificación antes de continuar el trámite.',
    reference: 'Acuerdo 009 de 2024 · Art. 30 Deserción y Requerimiento Previo',
  },
  {
    id: 'q10',
    axis: 'debido_proceso',
    prompt:
      'Durante la etapa productiva bajo contrato de aprendizaje, un aprendiz incumple reiteradamente el horario empresarial y omite cargar las bitácoras quincenales de seguimiento. ¿Qué instancia colegiada analiza el caso y recomienda las medidas correspondientes?',
    options: [
      'La asamblea ordinaria de voceros de jornada convocada al finalizar cada periodo académico.',
      'El área jurídica de la empresa patrocinadora mediante decisión unilateral sin informe del SENA.',
      'El Comité de Evaluación y Seguimiento del Centro de Formación con base en el expediente.',
      'El equipo técnico de soporte de la plataforma LMS encargado de administrar las evidencias.',
    ],
    correctIndex: 2,
    explanation:
      'El Comité de Evaluación y Seguimiento del Centro de Formación es la instancia colegiada que analiza situaciones académicas y disciplinarias complejas —incluyendo novedades en etapa productiva—, escucha al aprendiz y recomienda medidas formativas o sanciones motivadas.',
    reference: 'Acuerdo 009 de 2024 · Comité de Evaluación y Seguimiento',
  },
];

export function gradeDiagnosticAnswers(
  answers: Record<string, number>,
  existingBadges: string[] = []
) {
  const axes: CompetencyAxis[] = [
    'identidad',
    'derechos',
    'deberes',
    'debido_proceso',
  ];
  const axisBreakdown: Record<
    CompetencyAxis,
    { correct: number; total: number; percentage: number }
  > = {
    identidad: { correct: 0, total: 0, percentage: 0 },
    derechos: { correct: 0, total: 0, percentage: 0 },
    deberes: { correct: 0, total: 0, percentage: 0 },
    debido_proceso: { correct: 0, total: 0, percentage: 0 },
  };

  let score = 0;
  let currentStreak = 0;
  let rachaMaxima = 0;

  const questionResults = DIAGNOSTIC_QUESTIONS.map((q) => {
    axisBreakdown[q.axis].total += 1;
    const chosenIndex =
      typeof answers[q.id] === 'number' ? Number(answers[q.id]) : -1;
    const isCorrect = chosenIndex === q.correctIndex;
    if (isCorrect) {
      score += 1;
      axisBreakdown[q.axis].correct += 1;
      currentStreak += 1;
      if (currentStreak > rachaMaxima) {
        rachaMaxima = currentStreak;
      }
    } else {
      currentStreak = 0;
    }
    return {
      id: q.id,
      isCorrect,
      chosenIndex,
      correctIndex: q.correctIndex,
    };
  });

  for (const ax of axes) {
    const entry = axisBreakdown[ax];
    entry.percentage =
      entry.total > 0 ? Math.round((entry.correct / entry.total) * 100) : 0;
  }

  const totalQuestions = DIAGNOSTIC_QUESTIONS.length;
  const percentage = Math.round((score / totalQuestions) * 100);
  const bonoRacha = rachaMaxima >= 2 ? rachaMaxima * 25 : 0;
  const puntosGamificados = score * 100 + bonoRacha + 50;

  const badgeSet = new Set<SenaBadgeDefinition['id']>(
    existingBadges.filter((b): b is SenaBadgeDefinition['id'] =>
      SENA_BADGES.some((def) => def.id === b)
    )
  );
  badgeSet.add('primer_diagnostico');
  if (axisBreakdown.identidad.percentage === 100) {
    badgeSet.add('embajador_identidad');
  }
  if (
    axisBreakdown.derechos.percentage === 100 &&
    axisBreakdown.deberes.percentage === 100 &&
    axisBreakdown.debido_proceso.percentage === 100
  ) {
    badgeSet.add('guardian_reglamento');
  }
  if (rachaMaxima >= 5) {
    badgeSet.add('racha_x5');
  }
  if (percentage >= 90) {
    badgeSet.add('apropiacion_total');
  }

  return {
    score,
    totalQuestions,
    percentage,
    rachaMaxima,
    bonoRacha,
    puntosGamificados,
    insignias: Array.from(badgeSet),
    axisBreakdown,
    questionResults,
  };
}

export interface LiveSensibilizacionPrompt {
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

export const LIVE_PROMPTS_BANK: LiveSensibilizacionPrompt[] = [
  {
    id: 'live-epp',
    title: 'Sensibilización 1 · Cultura del Autocuidado en Taller',
    topic: 'Deberes y Seguridad',
    articleRef: 'Deberes del Aprendiz · Protección personal y prevención de riesgos',
    scenario:
      'Un compañero llega afanado al ambiente práctico y te pide que cubras su puesto mientras va por sus gafas de seguridad, o te sugiere trabajar "5 minutos sin guantes" para terminar más rápido la pieza.',
    question: '¿Qué harías en tiempo real como aprendiz SENA consciente?',
    options: [
      'Le ayudo cubriendo el turno sin avisar al instructor para que no lo regañen',
      'Detengo la maniobra, le recuerdo el riesgo real de accidente y esperamos a que tenga su EPP completo',
      'Le presto uno de mis elementos mientras yo opero sin protección',
      'Ignoro la situación porque cada quien responde por sí mismo',
    ],
    recommendedIndex: 1,
    institutionalTakeaway:
      'La seguridad en ambientes SENA es corresponsabilidad colectiva. Ninguna entrega urgente justifica exponer la integridad física propia o de un compañero.',
    reflectionPrompt:
      'Escribe en una frase un compromiso de autocuidado para tu ambiente de formación:',
  },
  {
    id: 'live-plagio',
    title: 'Sensibilización 2 · Ética Digital y Autoría Genuina',
    topic: 'Integridad Académica',
    articleRef: 'Prohibiciones · Fraude, plagio y uso ético de herramientas',
    scenario:
      'Falta una hora para cerrar la evidencia en el LMS. Un compañero comparte en el grupo su archivo resuelto diciendo: "Solo cámbienle el nombre y el color de los títulos para que no se note".',
    question: '¿Cuál es la decisión coherente con la Identidad SENA?',
    options: [
      'Usar el archivo porque lo importante es no quedarse atrasado en notas',
      'Rechazar la copia, pedir orientación al instructor o solicitar plazo concertado si falta comprensión',
      'Copiar solo la mitad para que parezca diferente',
      'Pedirle a otro compañero que lo suba primero para probar si el instructor lo detecta',
    ],
    recommendedIndex: 1,
    institutionalTakeaway:
      'En el SENA no estudiamos solo por una "A" en el sistema: certificamos competencias reales que el sector productivo exigirá en tu primer día de trabajo.',
    reflectionPrompt:
      '¿Qué le dirías a tu equipo cuando sientan presión por copiar una evidencia?',
  },
  {
    id: 'live-convivencia',
    title: 'Sensibilización 3 · Respeto en Ambientes Presenciales y Digitales',
    topic: 'Convivencia Pacífica',
    articleRef: 'Valores SENA · Respeto, solidaridad y canales de comunicación',
    scenario:
      'Durante un proyecto colaborativo surge un desacuerdo fuerte entre dos integrantes y alguien comienza a hacer burlas o comentarios despectivos en el chat del grupo.',
    question: '¿Cómo actúa un grupo con apropiación de la Cultura SENA?',
    options: [
      'Compartir memes del conflicto para bajar la tensión',
      'Frenar la burla con respeto, dialogar en espacio sereno y, si persiste, acudir al vocero o instructor',
      'Salirse del grupo de trabajo y dejar de hablarle al equipo',
      'Responder con un ataque más fuerte para defender la postura',
    ],
    recommendedIndex: 1,
    institutionalTakeaway:
      'La bandera blanca del SENA simboliza la convivencia pacífica. Saber gestionar desacuerdos técnicos sin agresión personal es una competencia laboral clave.',
    reflectionPrompt:
      'Propón una norma de oro de convivencia para el chat y las mesas de trabajo de tu ficha:',
  },
  {
    id: 'live-pertenencia',
    title: 'Sensibilización 4 · Sentido de Pertenencia y Bienes Públicos',
    topic: 'Identidad Institucional',
    articleRef: 'Deberes · Cuidado de infraestructura, equipos y sostenibilidad',
    scenario:
      'Al terminar la jornada observas que en el ambiente quedaron luces encendidas, computadores sin apagar y basura junto a las mesas de trabajo que dejó otro grupo.',
    question: '¿Qué actitud refleja verdadera apropiación de la identidad SENA?',
    options: [
      'Dejarlo así porque no fue desorden de mi equipo',
      'Apagar equipos innecesarios, disponer residuos adecuadamente y promover cultura de cuidado con el vocero',
      'Tomar foto para quejarse en redes sociales sin actuar',
      'Cerrar la puerta rápido para salir primero',
    ],
    recommendedIndex: 1,
    institutionalTakeaway:
      'Los centros de formación del SENA son patrimonio de Colombia. Cuidarlos garantiza que miles de aprendices tengan las mismas oportunidades.',
    reflectionPrompt:
      '¿Qué pequeña acción diaria puedes hacer desde hoy para cuidar tu centro de formación?',
  },
  {
    id: 'live-permanencia',
    title: 'Sensibilización 5 · Comunicación Temprana ante Dificultades',
    topic: 'Permanencia y Bienestar',
    articleRef: 'Derechos y Deberes · Ruta de retención y Bienestar al Aprendiz',
    scenario:
      'Llevas dos semanas con problemas de transporte o situación económica difícil que te impide llegar puntual y sientes tentación de dejar de asistir sin decir nada.',
    question: '¿Cuál es la ruta institucional más inteligente para evitar la deserción?',
    options: [
      'Desaparecer del centro hasta poder resolver el problema por cuenta propia',
      'Comunicar oportunamente al instructor y acudir a Bienestar al Aprendiz para explorar apoyos y acuerdos',
      'Faltar varios días seguidos esperando que nadie lleve registro',
      'Cambiar de jornada de hecho sin trámite formal',
    ],
    recommendedIndex: 1,
    institutionalTakeaway:
      'Hablar a tiempo abre puertas: Bienestar al Aprendiz, monitorías, apoyos de sostenimiento y planes concertados existen precisamente para evitar que abandones tu proyecto de vida.',
    reflectionPrompt:
      '¿Qué te motiva personalmente a culminar con éxito tu etapa lectiva y productiva en el SENA?',
  },
];
