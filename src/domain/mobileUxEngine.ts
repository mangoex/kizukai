/**
 * Motor Determinista de Experiencia Web Móvil por Rol (Mobile-First Web App / PWA)
 * Cumple con los criterios de aceptación SBD CA-MOB-01 a CA-MOB-05:
 * - CA-MOB-01: Intangibilidad de escritorio (>= 1024px) y clasificación determinista de viewport.
 * - CA-MOB-02: Simplificación progresiva por rol (5 perfiles móviles dedicados).
 * - CA-MOB-03: Wizard móvil de 3 pasos para captura K2 en Gemba sin saturación cognitiva.
 * - CA-MOB-04: Acciones rápidas de 1 toque (Thumb-Zone Sticky Action Bar / Quick Card Actions).
 * - CA-MOB-05: Paridad de invariantes de negocio (Cero Inversión, 8 semanas, Gemba 5S, RBAC).
 */

export type MobileUserRole =
  | "PARTICIPANT"
  | "MENTOR"
  | "COORDINATOR"
  | "CONSULTANT"
  | "TECH_ADMIN"
  | "EMPLOYEE"
  | "LEADER"
  | "PROGRAM_COORDINATOR"
  | "EVALUATOR";

export type CanonicalMobileRole =
  | "PARTICIPANT"
  | "MENTOR"
  | "COORDINATOR"
  | "CONSULTANT"
  | "TECH_ADMIN";

export type ViewportMode = "MOBILE" | "TABLET" | "DESKTOP";

export interface ViewportClassification {
  mode: ViewportMode;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  showBottomNav: boolean;
  useBottomSheetModals: boolean;
  useCardTables: boolean;
}

export interface MobileRoleProfile {
  role: CanonicalMobileRole;
  modeTitle: string;
  subtitle: string;
  primaryCtaLabel: string;
  quickPills: string[];
  allowQuickCardActions: boolean;
  bottomNavItems: Array<{ id: string; label: string; badgeKey?: string }>;
}

export interface MobileWizardPayload {
  title?: string;
  department?: string;
  guideline?: string;
  k0_deficient?: string;
  k1_basic_function?: string;
  k2_proactivity?: string;
  k3_expected_impact?: string;
  zero_investment_verified?: boolean;
  asDraft?: boolean;
}

export interface MobileWizardValidationResult {
  valid: boolean;
  step: 1 | 2 | 3;
  errors: string[];
  canAdvance: boolean;
}

export type MobileQuickActionCode =
  | "ENVIAR_A_REVISION_RAPIDA"
  | "REMITIR_CORRECCION_RAPIDA"
  | "NOTIFICAR_TERMINO_OBRA_RAPIDA"
  | "ENVIAR_EVIDENCIA_K3_RAPIDA"
  | "APROBAR_FILTRO_1TAP"
  | "ASIGNAR_MENTOR_RAPIDO"
  | "PUBLICAR_POE_RAPIDO"
  | "VALIDAR_PLAN_RAPIDO"
  | "EVALUAR_Y_APROBAR_K3"
  | "CONSULTAR_DETALLE_EJECUTIVO"
  | "NINGUNA_ACCION_OPERATIVA";

export interface MobileQuickActionDescriptor {
  actionCode: MobileQuickActionCode;
  label: string;
  requiresConfirmationSheet: boolean;
  isAvailable: boolean;
  thumbZonePriority: "PRIMARY" | "SECONDARY" | "READ_ONLY";
}

function normalizeRole(role: MobileUserRole | string): CanonicalMobileRole {
  switch (role) {
    case "PARTICIPANT":
    case "EMPLOYEE":
    case "LEADER":
      return "PARTICIPANT";
    case "MENTOR":
    case "EVALUATOR":
      return "MENTOR";
    case "COORDINATOR":
    case "PROGRAM_COORDINATOR":
      return "COORDINATOR";
    case "CONSULTANT":
      return "CONSULTANT";
    case "TECH_ADMIN":
      return "TECH_ADMIN";
    default:
      return "PARTICIPANT";
  }
}

/**
 * CA-MOB-01: Clasifica el ancho de pantalla garantizando intangibilidad total en Desktop (>= 1024px).
 * - `< 768`: MOBILE
 * - `768..1023`: TABLET
 * - `>= 1024`: DESKTOP (`showBottomNav: false, useBottomSheetModals: false, useCardTables: false`)
 */
export function classifyViewport(width: number): ViewportClassification {
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 1280;

  if (safeWidth < 768) {
    return {
      mode: "MOBILE",
      isMobile: true,
      isTablet: false,
      isDesktop: false,
      showBottomNav: true,
      useBottomSheetModals: true,
      useCardTables: true,
    };
  }

  if (safeWidth < 1024) {
    return {
      mode: "TABLET",
      isMobile: false,
      isTablet: true,
      isDesktop: false,
      showBottomNav: true,
      useBottomSheetModals: true,
      useCardTables: true,
    };
  }

  return {
    mode: "DESKTOP",
    isMobile: false,
    isTablet: false,
    isDesktop: true,
    showBottomNav: false,
    useBottomSheetModals: false,
    useCardTables: false,
  };
}

export interface CoordinatorQueue {
  id: string;
  label: string;
  icon: string;
  description: string;
}

export const COORDINATOR_QUEUES: CoordinatorQueue[] = [
  {
    id: "pendingTechnicalReview",
    label: "Pendientes de revisión técnica",
    icon: "clipboard-check",
    description: "Iniciativas recién enviadas que requieren validación de Cero Inversión y alineación QCDSM.",
  },
  {
    id: "pendingMentorAssignment",
    label: "Pendientes de asignar mentor",
    icon: "user-check",
    description: "Iniciativas aprobadas técnicamente que esperan asignación de mentor experto.",
  },
  {
    id: "pendingDocumentation",
    label: "Por documentar",
    icon: "file-check",
    description: "Iniciativas evaluadas y aprobadas en K3 pendientes de publicar su Procedimiento Operativo Estandarizado (POE).",
  },
  {
    id: "stagnantOver7Days",
    label: "Sin avances en más de 7 días",
    icon: "clock-alert",
    description: "Proyectos del grupo detenidos que requieren intervención de la coordinación.",
  },
  {
    id: "group2026",
    label: "Grupo 2026",
    icon: "target",
    description: "Avance global contra la meta del grupo (Meta: 15 iniciativas estandarizadas).",
  },
];

export const WORKSPACE_TABS = [
  { id: "diagnostic", label: "Diagnóstico y línea base" },
  { id: "plan", label: "Plan de trabajo" },
  { id: "evidences", label: "Evidencias" },
  {
    id: "observations",
    label: "Observaciones",
    requires5SAudit: false,
    focus: "Retroalimentación formativa y notas de campo",
  },
  { id: "history", label: "Bitácora" },
];

export function validateMentorAssignment(params: {
  mentorId?: string;
  confirmed?: boolean;
}): { valid: boolean; error?: string } {
  if (!params.mentorId || params.mentorId.trim().length === 0) {
    return {
      valid: false,
      error: "Debes seleccionar un mentor explícitamente antes de confirmar la asignación.",
    };
  }
  if (!params.confirmed) {
    return {
      valid: false,
      error: "Debes confirmar explícitamente la asignación del mentor.",
    };
  }
  return { valid: true };
}

export function formatStagnantBadge(days: number): string {
  if (days >= 7) {
    return "+7 días";
  }
  return `${days} días`;
}

export function validateWorkspaceObservation(params: {
  authorRole?: string;
  comment?: string;
  type?: string;
  [key: string]: any;
}): { valid: boolean; checklist5sRequired: boolean; errors?: string[] } {
  const errors: string[] = [];
  if (!params.comment || params.comment.trim().length === 0) {
    errors.push("El comentario u observación no puede estar vacío.");
  }
  return {
    valid: errors.length === 0,
    checklist5sRequired: false,
    ...(errors.length > 0 ? { errors } : {}),
  };
}

/**
 * CA-MOB-02: Devuelve el perfil de interfaz móvil simplificada según el rol activo.
 */
export function getMobileRoleProfile(role: MobileUserRole | string): MobileRoleProfile {
  const canonical = normalizeRole(role);

  switch (canonical) {
    case "PARTICIPANT":
      return {
        role: "PARTICIPANT",
        modeTitle: "Modo Gemba Express",
        subtitle: "Captura rápida K2 Cero Inversión y seguimiento de mis mejoras en piso",
        primaryCtaLabel: "+ Nueva Idea K2 (3 Pasos)",
        quickPills: [" Requieren Ajuste", "En Implementación", "Borradores", "Finalizadas"],
        allowQuickCardActions: true,
        bottomNavItems: [
          { id: "INBOX", label: "Mis Ideas" },
          { id: "NEW_IDEA", label: "+ Capturar K2" },
          { id: "WORKSPACE", label: "Espacio" },
          { id: "PROFILE", label: "Rol" },
        ],
      };

    case "MENTOR":
      return {
        role: "MENTOR",
        modeTitle: "Modo Gemba Walk & Evaluación",
        subtitle: "Validación de planes <= 8 semanas, seguimiento en planta y dictamen K3",
        primaryCtaLabel: "Evaluar Entregable / K3",
        quickPills: ["Entregables por Revisar", "En Seguimiento", "Por Vencer", "Finalizadas"],
        allowQuickCardActions: true,
        bottomNavItems: [
          { id: "INBOX", label: "Por Evaluar" },
          { id: "WORKSPACE", label: "Evaluar K3" },
          { id: "REPORTS", label: "Métricas" },
          { id: "PROFILE", label: "Rol" },
        ],
      };

    case "COORDINATOR":
      return {
        role: "COORDINATOR",
        modeTitle: "Modo Revisión & Asignación",
        subtitle: "Filtro técnico Cero Inversión y asignación ágil de mentores para el grupo",
        primaryCtaLabel: "Revisión y asignación de iniciativas",
        quickPills: [
          "Pendientes de revisión técnica",
          "Pendientes de asignar mentor",
          "Sin avances en más de 7 días",
          "Grupo 2026",
        ],
        allowQuickCardActions: true,
        bottomNavItems: [
          { id: "INBOX", label: "Iniciativas" },
          { id: "WORKSPACE", label: "Asignar" },
          { id: "REPORTS", label: "Reportes" },
          { id: "PROFILE", label: "Rol" },
        ],
      };

    case "CONSULTANT":
      return {
        role: "CONSULTANT",
        modeTitle: "Modo Pulso Ejecutivo",
        subtitle: "Supervisión multiempresa, ahorros K3 validados y exportación móvil",
        primaryCtaLabel: "Exportar Sabana C (.xlsx)",
        quickPills: ["Consolidado Global", "Top Prácticas K3", "Por Documentar POE", "En Riesgo"],
        allowQuickCardActions: true,
        bottomNavItems: [
          { id: "INBOX", label: "Portafolio" },
          { id: "REPORTS", label: "Sabana .XLSX" },
          { id: "WORKSPACE", label: "Detalle" },
          { id: "PROFILE", label: "Rol" },
        ],
      };

    case "TECH_ADMIN":
      return {
        role: "TECH_ADMIN",
        modeTitle: "Modo Pocket Control & RBAC",
        subtitle: "Gobernanza Multi-Tenant, verificación MFA y auditoría sin acceso a contenido",
        primaryCtaLabel: "Verificar Estado MFA & Tenants",
        quickPills: [" Estado MFA", "Aislamiento Tenant", "Logs Inmutables"],
        allowQuickCardActions: false,
        bottomNavItems: [
          { id: "INBOX", label: "Seguridad" },
          { id: "REPORTS", label: "Auditoría" },
          { id: "PROFILE", label: "Rol" },
        ],
      };
  }
}

/**
 * CA-MOB-03: Valida paso a paso el wizard móvil de 3 pasos para crear iniciativas K2.
 * - Paso 1 (Identificación en Gemba): `title`, `department`, `guideline`
 * - Paso 2 (Diagnóstico K0/K1 y Propuesta K2): `k0_deficient`, `k1_basic_function`, `k2_proactivity`
 * - Paso 3 (Impacto K3 y Declaración Cero Inversión): `k3_expected_impact`, `zero_investment_verified` (obligatorio salvo `asDraft: true`)
 */
export function validateMobileWizardStep(
  step: 1 | 2 | 3,
  payload: Partial<MobileWizardPayload>
): MobileWizardValidationResult {
  const errors: string[] = [];

  if (step === 1) {
    if (!payload.title || payload.title.trim().length < 5) {
      errors.push("El título de la mejora requiere al menos 5 caracteres.");
    }
    if (!payload.department || payload.department.trim().length === 0) {
      errors.push("Selecciona el departamento o área operativa.");
    }
    if (!payload.guideline || payload.guideline.trim().length === 0) {
      errors.push("Selecciona la directriz estratégica de impacto.");
    }
  } else if (step === 2) {
    if (!payload.k0_deficient || payload.k0_deficient.trim().length < 10) {
      errors.push("Describe la situación deficiente actual (K0) con al menos 10 caracteres.");
    }
    if (!payload.k1_basic_function || payload.k1_basic_function.trim().length < 5) {
      errors.push("Especifica la condición básica (K1) con al menos 5 caracteres.");
    }
    if (!payload.k2_proactivity || payload.k2_proactivity.trim().length < 10) {
      errors.push("Detalla la mejora creativa Cero Inversión (K2) con al menos 10 caracteres.");
    }
  } else if (step === 3) {
    if (!payload.k3_expected_impact || payload.k3_expected_impact.trim().length < 5) {
      errors.push("Indica el beneficio esperado (K3) con al menos 5 caracteres.");
    }
    if (!payload.asDraft && payload.zero_investment_verified !== true) {
      errors.push(
        "Debes confirmar explícitamente que la propuesta K2 cumple Cero Inversión (CAPEX = $0)."
      );
    }
  }

  return {
    valid: errors.length === 0,
    step,
    errors,
    canAdvance: errors.length === 0,
  };
}

/**
 * CA-MOB-04: Retorna la acción rápida de 1 toque para tarjetas móviles y la Sticky Thumb-Zone Action Bar.
 */
export function getMobileQuickActionForInitiative(
  role: MobileUserRole | string,
  state: string
): MobileQuickActionDescriptor {
  const canonical = normalizeRole(role);

  if (canonical === "TECH_ADMIN") {
    return {
      actionCode: "NINGUNA_ACCION_OPERATIVA",
      label: "Bloqueado por RBAC (Solo Metadatos)",
      requiresConfirmationSheet: false,
      isAvailable: false,
      thumbZonePriority: "READ_ONLY",
    };
  }

  if (canonical === "PARTICIPANT") {
    if (state === "BORRADOR") {
      return {
        actionCode: "ENVIAR_A_REVISION_RAPIDA",
        label: "Enviar Idea a Revisión",
        requiresConfirmationSheet: false,
        isAvailable: true,
        thumbZonePriority: "PRIMARY",
      };
    }
    if (state === "DEVUELTA_PARA_AJUSTES") {
      return {
        actionCode: "REMITIR_CORRECCION_RAPIDA",
        label: "Subir Nueva Versión y Remitir",
        requiresConfirmationSheet: true,
        isAvailable: true,
        thumbZonePriority: "PRIMARY",
      };
    }
    if (state === "EN_IMPLEMENTACION") {
      return {
        actionCode: "NOTIFICAR_TERMINO_OBRA_RAPIDA",
        label: "Completar Plan (100%) y Notificar",
        requiresConfirmationSheet: false,
        isAvailable: true,
        thumbZonePriority: "PRIMARY",
      };
    }
    if (state === "PENDIENTE_RESULTADOS") {
      return {
        actionCode: "ENVIAR_EVIDENCIA_K3_RAPIDA",
        label: "Enviar Evidencias K0/K3 a Evaluación",
        requiresConfirmationSheet: false,
        isAvailable: true,
        thumbZonePriority: "PRIMARY",
      };
    }
  }

  if (canonical === "COORDINATOR") {
    if (state === "POR_APROBAR") {
      return {
        actionCode: "APROBAR_FILTRO_1TAP",
        label: "Aprobar Filtro Cero Inversión",
        requiresConfirmationSheet: false,
        isAvailable: true,
        thumbZonePriority: "PRIMARY",
      };
    }
    if (state === "PENDIENTE_ASIGNACION_MENTOR") {
      return {
        actionCode: "ASIGNAR_MENTOR_RAPIDO",
        label: "Asignar mentor",
        requiresConfirmationSheet: true,
        isAvailable: true,
        thumbZonePriority: "PRIMARY",
      };
    }
    if (state === "POR_DOCUMENTAR") {
      return {
        actionCode: "PUBLICAR_POE_RAPIDO",
        label: "Publicar Estándar POE y Cerrar",
        requiresConfirmationSheet: false,
        isAvailable: true,
        thumbZonePriority: "PRIMARY",
      };
    }
  }

  if (canonical === "MENTOR") {
    if (state === "PENDIENTE_PLAN_IMPLEMENTACION") {
      return {
        actionCode: "VALIDAR_PLAN_RAPIDO",
        label: "Validar Plan (<= 8 Semanas)",
        requiresConfirmationSheet: false,
        isAvailable: true,
        thumbZonePriority: "PRIMARY",
      };
    }
    if (state === "POR_EVALUAR") {
      return {
        actionCode: "EVALUAR_Y_APROBAR_K3",
        label: "Evaluar Resultados K3",
        requiresConfirmationSheet: true,
        isAvailable: true,
        thumbZonePriority: "PRIMARY",
      };
    }
  }

  if (canonical === "CONSULTANT") {
    if (state === "POR_APROBAR") {
      return {
        actionCode: "APROBAR_FILTRO_1TAP",
        label: "Aprobar Filtro Cero Inversión",
        requiresConfirmationSheet: false,
        isAvailable: true,
        thumbZonePriority: "PRIMARY",
      };
    }
    if (state === "POR_DOCUMENTAR") {
      return {
        actionCode: "PUBLICAR_POE_RAPIDO",
        label: "Publicar Estándar POE y Cerrar",
        requiresConfirmationSheet: false,
        isAvailable: true,
        thumbZonePriority: "PRIMARY",
      };
    }
  }

  return {
    actionCode: "CONSULTAR_DETALLE_EJECUTIVO",
    label: "Ver Ficha de Iniciativa",
    requiresConfirmationSheet: false,
    isAvailable: false,
    thumbZonePriority: "SECONDARY",
  };
}

// ============================================================================
// MOTOR DE BANDEJAS POR ROL, RBAC DE PRÓXIMA ACCIÓN Y CONFIRMACIONES
// ============================================================================

export interface RoleQueueSubgroup<T = any> {
  id: string;
  label: string;
  icon: string;
  items: T[];
  description: string;
}

export function getParticipantSubgroups<
  T extends { state: string; proponentId?: string }
>(user: { id: string }, initiatives: T[]): RoleQueueSubgroup<T>[] {
  const mine = initiatives.filter((i) => !i.proponentId || i.proponentId === user.id);
  const returned = mine.filter((i) => i.state === "DEVUELTA_PARA_AJUSTES");
  const pendingReview = mine.filter(
    (i) =>
      i.state === "POR_APROBAR" ||
      i.state === "PENDIENTE_ASIGNACION_MENTOR" ||
      i.state === "PENDIENTE_PLAN_IMPLEMENTACION" ||
      i.state === "PENDIENTE_RESULTADOS" ||
      i.state === "POR_EVALUAR" ||
      i.state === "POR_DOCUMENTAR"
  );
  const drafts = mine.filter((i) => i.state === "BORRADOR");
  const active = mine.filter((i) => i.state === "EN_IMPLEMENTACION");
  const finalized = mine.filter((i) => i.state === "FINALIZADA");
  const rejected = mine.filter((i) => i.state === "RECHAZADA");

  const groups: RoleQueueSubgroup<T>[] = [
    {
      id: "returned",
      label: `Observaciones (${returned.length})`,
      icon: "",
      items: returned,
      description: "Iniciativas devueltas por el mentor para ajustar plan o cargar Versión 2.0 de evidencias.",
    },
    {
      id: "pendingReview",
      label: `Pendientes de Revisión (${pendingReview.length})`,
      icon: "",
      items: pendingReview,
      description: "Propuestas enviadas en revisión técnica, asignación de mentor, validación de plan, evaluación K3 o documentación POE.",
    },
    {
      id: "drafts",
      label: `Borradores (${drafts.length})`,
      icon: "",
      items: drafts,
      description: "Iniciativas en etapa inicial pendientes de envío a filtro técnico.",
    },
    {
      id: "active",
      label: `En Implementación (${active.length})`,
      icon: "",
      items: active,
      description: "Iniciativas con plan aprobado ejecutando tareas de campo y cargando evidencias por acción.",
    },
    {
      id: "finalized",
      label: `Finalizadas (${finalized.length})`,
      icon: "",
      items: finalized,
      description: "Iniciativas exitosas con Procedimiento Operativo Estandarizado (POE) catalogado.",
    },
  ];

  if (rejected.length > 0) {
    groups.push({
      id: "rejected",
      label: `Rechazadas (${rejected.length})`,
      icon: "",
      items: rejected,
      description: "Propuestas rechazadas en filtro inicial con retroalimentación registrada.",
    });
  }

  return groups;
}

export function getMentorSubgroups<
  T extends { state: string; mentorId?: string; createdAt: string; isStagnant?: boolean }
>(
  user: { id: string },
  initiatives: T[],
  allowMentorInitialApproval = false
): RoleQueueSubgroup<T>[] {
  const assignedToMe = initiatives.filter((i) => i.mentorId === user.id);

  const toReview = assignedToMe.filter(
    (i) =>
      i.state === "PENDIENTE_PLAN_IMPLEMENTACION" ||
      i.state === "PENDIENTE_RESULTADOS" ||
      i.state === "POR_EVALUAR"
  );
  const forApproval = initiatives.filter((i) => i.state === "POR_APROBAR");
  const tracking = assignedToMe.filter(
    (i) =>
      i.state === "EN_IMPLEMENTACION" ||
      i.state === "DEVUELTA_PARA_AJUSTES" ||
      i.state === "POR_DOCUMENTAR"
  );
  const expiringSoon = assignedToMe.filter((i) => {
    const created = new Date(i.createdAt).getTime();
    const days = Math.floor((Date.now() - created) / (1000 * 3600 * 24));
    return (
      days >= 40 &&
      i.state !== "FINALIZADA" &&
      i.state !== "RECHAZADA" &&
      i.state !== "CANCELADA"
    );
  });
  const stagnant = assignedToMe.filter(
    (i) => Boolean(i.isStagnant) && i.state !== "FINALIZADA" && i.state !== "RECHAZADA"
  );
  const finalized = assignedToMe.filter((i) => i.state === "FINALIZADA");

  const groups: RoleQueueSubgroup<T>[] = [
    {
      id: "toReview",
      label: `Entregables por Revisar (${toReview.length})`,
      icon: "",
      items: toReview,
      description: "Planes de trabajo, resultados y evidencias asignadas a ti pendientes de validación o evaluación K3.",
    },
  ];

  if (allowMentorInitialApproval) {
    groups.push({
      id: "forApproval",
      label: `Por Aprobar (${forApproval.length})`,
      icon: "",
      items: forApproval,
      description: "Propuestas iniciales de la organización pendientes de aprobación o rechazo técnico.",
    });
  }

  groups.push(
    {
      id: "tracking",
      label: `En Seguimiento (${tracking.length})`,
      icon: "",
      items: tracking,
      description: "Iniciativas bajo tu mentoría en ejecución de campo, esperando corrección del participante o en documentación POE.",
    },
    {
      id: "expiring",
      label: `Por Vencer (${expiringSoon.length})`,
      icon: "",
      items: expiringSoon,
      description: "Iniciativas en semanas 6-8 que requieren aceleración para evitar vencimiento.",
    },
    {
      id: "stagnant",
      label: `Rezagadas (+7 días) (${stagnant.length})`,
      icon: "",
      items: stagnant,
      description: "Proyectos a tu cargo que superan el umbral de 7 días sin avances registrados.",
    },
    {
      id: "finalized",
      label: `Finalizadas (${finalized.length})`,
      icon: "",
      items: finalized,
      description: "Iniciativas exitosas bajo tu mentoría concluidas con estándar POE publicado.",
    }
  );

  return groups;
}

export function getCoordinatorSubgroups<
  T extends { state: string; isStagnant?: boolean }
>(initiatives: T[]): RoleQueueSubgroup<T>[] {
  const forApproval = initiatives.filter((i) => i.state === "POR_APROBAR");
  const needMentor = initiatives.filter((i) => i.state === "PENDIENTE_ASIGNACION_MENTOR");
  const forDocumentation = initiatives.filter((i) => i.state === "POR_DOCUMENTAR");
  const stagnant = initiatives.filter((i) => Boolean(i.isStagnant));
  const cohortGoal = initiatives.filter(
    (i) => i.state !== "RECHAZADA" && i.state !== "CANCELADA"
  );

  const counts: Record<string, number> = {
    pendingTechnicalReview: forApproval.length,
    pendingMentorAssignment: needMentor.length,
    pendingDocumentation: forDocumentation.length,
    stagnantOver7Days: stagnant.length,
    group2026: cohortGoal.length,
  };

  const itemsMap: Record<string, T[]> = {
    pendingTechnicalReview: forApproval,
    pendingMentorAssignment: needMentor,
    pendingDocumentation: forDocumentation,
    stagnantOver7Days: stagnant,
    group2026: cohortGoal,
  };

  return COORDINATOR_QUEUES.map((q) => ({
    id: q.id,
    label: `${q.label} (${counts[q.id] ?? 0})`,
    icon: "",
    items: itemsMap[q.id] || [],
    description: q.description,
  }));
}

export interface NextActionDescriptor {
  canExecute: boolean;
  responsibleRoleLabel: string;
  readOnlyNotice: string;
}

export function getNextActionDescriptor(
  user: { id: string; role: string },
  state: string,
  options?: { allowMentorInitialApproval?: boolean; mentorId?: string }
): NextActionDescriptor {
  const role = user.role;
  const allowMentorInit = Boolean(options?.allowMentorInitialApproval);
  const isAssignedMentor = !options?.mentorId || options.mentorId === user.id;

  switch (state) {
    case "BORRADOR":
      return {
        canExecute: role === "PARTICIPANT",
        responsibleRoleLabel: "Participante (Proponente)",
        readOnlyNotice: "En espera de que el Participante envíe la iniciativa a revisión técnica.",
      };
    case "POR_APROBAR": {
      const allowed =
        role === "COORDINATOR" ||
        role === "CONSULTANT" ||
        (role === "MENTOR" && allowMentorInit);
      return {
        canExecute: allowed,
        responsibleRoleLabel: allowMentorInit
          ? "Coordinador de Empresa / Mentor"
          : "Coordinador de Empresa / Consultor",
        readOnlyNotice: allowMentorInit
          ? "Tu propuesta está en evaluación inicial por Coordinación o Mentoría."
          : "Tu propuesta está pendiente de aprobación o rechazo por el Coordinador de Empresa.",
      };
    }
    case "PENDIENTE_ASIGNACION_MENTOR":
      return {
        canExecute: role === "COORDINATOR" || role === "CONSULTANT",
        responsibleRoleLabel: "Coordinador de Empresa",
        readOnlyNotice: "Iniciativa aprobada. En espera de que el Coordinador asigne un Mentor.",
      };
    case "PENDIENTE_PLAN_IMPLEMENTACION":
      return {
        canExecute: (role === "MENTOR" && isAssignedMentor) || role === "COORDINATOR" || role === "CONSULTANT",
        responsibleRoleLabel: "Mentor Asignado",
        readOnlyNotice: "El Mentor asignado revisará y validará tu plan de trabajo (máx. 8 semanas).",
      };
    case "EN_IMPLEMENTACION":
      return {
        canExecute: role === "PARTICIPANT",
        responsibleRoleLabel: "Participante (Proponente)",
        readOnlyNotice: "En implementación activa por el Participante (requiere evidencia por cada acción).",
      };
    case "DEVUELTA_PARA_AJUSTES":
      return {
        canExecute: role === "PARTICIPANT",
        responsibleRoleLabel: "Participante (Proponente)",
        readOnlyNotice: "Iniciativa devuelta para ajustes; en espera de corrección del Participante.",
      };
    case "PENDIENTE_RESULTADOS":
      return {
        canExecute: role === "PARTICIPANT" || (role === "MENTOR" && isAssignedMentor),
        responsibleRoleLabel: "Participante / Mentor Asignado",
        readOnlyNotice: "Resultados listos para enviarse a evaluación K3.",
      };
    case "POR_EVALUAR":
      return {
        canExecute: (role === "MENTOR" && isAssignedMentor) || role === "COORDINATOR" || role === "CONSULTANT",
        responsibleRoleLabel: "Mentor Asignado",
        readOnlyNotice: "En espera de evaluación K3 y retroalimentación del Mentor asignado.",
      };
    case "POR_DOCUMENTAR":
      return {
        canExecute: role === "COORDINATOR" || role === "CONSULTANT",
        responsibleRoleLabel: "Coordinador de Empresa",
        readOnlyNotice: "Evaluación K3 aprobada. En espera de documentación final (POE) por el Coordinador.",
      };
    case "FINALIZADA":
      return {
        canExecute: false,
        responsibleRoleLabel: "Organización Completa (Mejor Práctica)",
        readOnlyNotice: "Iniciativa finalizada y estandarizada con POE publicado.",
      };
    case "RECHAZADA":
      return {
        canExecute: false,
        responsibleRoleLabel: "Cerrada (Rechazada)",
        readOnlyNotice: "Iniciativa rechazada en filtro inicial. Consulta la retroalimentación en Observaciones.",
      };
    default:
      return {
        canExecute: false,
        responsibleRoleLabel: "-",
        readOnlyNotice: "Sin acción operacional disponible para tu rol en este estado.",
      };
  }
}

export interface ActionConfirmationConfig {
  title: string;
  message: string;
  confirmLabel: string;
  variant: "primary" | "success" | "danger" | "accent";
}

export function getActionConfirmationConfig(
  action: string,
  context?: { mentorName?: string; weeksCount?: number; sopCode?: string }
): ActionConfirmationConfig {
  switch (action) {
    case "ENVIAR_A_REVISION":
      return {
        title: "Confirmar envío a revisión",
        message: "¿Seguro de que quiere enviar esta propuesta a revisión técnica?",
        confirmLabel: "Sí, enviar a revisión",
        variant: "primary",
      };
    case "APROBAR_FILTRO_TECNICO":
      return {
        title: "Confirmar aprobación de propuesta",
        message: "¿Seguro de que quiere aprobar esta propuesta?",
        confirmLabel: "Sí, aprobar propuesta",
        variant: "success",
      };
    case "RECHAZAR_IDEA":
      return {
        title: "Confirmar rechazo de propuesta",
        message: "¿Seguro de que quiere rechazar esta propuesta? Se enviará su retroalimentación al participante.",
        confirmLabel: "Sí, rechazar propuesta",
        variant: "danger",
      };
    case "ASIGNAR_MENTOR":
      return {
        title: "Confirmar asignación de mentor",
        message: `¿Seguro de que quiere asignar a ${context?.mentorName || "este mentor"} a esta iniciativa?`,
        confirmLabel: "Sí, asignar mentor",
        variant: "primary",
      };
    case "VALIDAR_PLAN":
      return {
        title: "Confirmar aprobación de plan",
        message: `¿Seguro de que quiere aprobar este plan de implementación (${context?.weeksCount ?? 6} semanas)?`,
        confirmLabel: "Sí, validar plan",
        variant: "success",
      };
    case "SOLICITAR_AJUSTE_PLAN":
      return {
        title: "Confirmar solicitud de ajuste al plan",
        message: "¿Seguro de que quiere devolver este plan de trabajo para ajustes del participante?",
        confirmLabel: "Sí, solicitar ajuste",
        variant: "danger",
      };
    case "NOTIFICAR_TERMINO_OBRA":
      return {
        title: "Confirmar término de implementación",
        message: "¿Seguro de que quiere notificar el término de obra y pasar a resultados?",
        confirmLabel: "Sí, notificar término",
        variant: "primary",
      };
    case "ENVIAR_A_EVALUACION":
      return {
        title: "Confirmar envío a evaluación K3",
        message: "¿Seguro de que quiere enviar esta iniciativa a evaluación de resultados K3?",
        confirmLabel: "Sí, enviar a evaluación",
        variant: "primary",
      };
    case "DEVOLVER_EVIDENCIA":
      return {
        title: "Confirmar devolución de evidencias",
        message: "¿Seguro de que quiere devolver estas evidencias y congelar la versión actual (v1.0)?",
        confirmLabel: "Sí, devolver evidencias",
        variant: "danger",
      };
    case "REMITIR_CORRECCION":
      return {
        title: "Confirmar envío de corrección",
        message: "¿Seguro de que quiere remitir esta corrección para revisión del mentor?",
        confirmLabel: "Sí, remitir corrección",
        variant: "accent",
      };
    case "APROBAR_EVALUACION_K3":
      return {
        title: "Confirmar aprobación de evaluación K3",
        message: "¿Seguro de que quiere aprobar los resultados K3 y enviar la iniciativa a Por Documentar?",
        confirmLabel: "Sí, aprobar resultados K3",
        variant: "success",
      };
    case "PUBLICAR_ESTANDAR_POE":
      return {
        title: "Confirmar publicación de estándar POE",
        message: `¿Seguro de que quiere publicar el estándar ${context?.sopCode || "POE"} y finalizar esta iniciativa?`,
        confirmLabel: "Sí, publicar y finalizar",
        variant: "accent",
      };
    default:
      return {
        title: "Confirmar acción",
        message: "¿Seguro de que quiere ejecutar esta acción?",
        confirmLabel: "Confirmar",
        variant: "primary",
      };
  }
}
