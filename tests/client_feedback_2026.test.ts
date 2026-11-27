/**
 * Suite TDD — Feedback de Cliente (Noviembre 2026)
 * Cubre HU-CF-01 a HU-CF-11:
 * - RBAC estricto para Participante (no puede aprobar/rechazar/asignar/evaluar/documentar)
 * - Aislamiento de bandeja del Mentor a iniciativas asignadas (mentorId)
 * - Política por empresa allowMentorInitialApproval (D2)
 * - Retorno de ajuste de plan a PENDIENTE_PLAN_IMPLEMENTACION (no PENDIENTE_RESULTADOS)
 * - Retroalimentación obligatoria al rechazar idea (>= 20 chars)
 * - Evaluación K3 con input obligatorio del mentor y sin auditoría 5S
 * - Plan de trabajo híbrido (6 pasos base + agregar/editar/eliminar en semanas 1-8)
 * - Evidencia obligatoria por cada acción del plan + soporte multimedia
 * - Subgrupos de bandejas (Participante pendientes de revisión, Mentor finalizadas sin 5S, Coordinador por documentar)
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { StorageService } from '../src/services/storageService';
import { MediaStorageService } from '../src/services/mediaStorage';
import { DEMO_USERS } from '../src/data/seedData';
import {
  getParticipantSubgroups,
  getMentorSubgroups,
  getCoordinatorSubgroups,
  getNextActionDescriptor,
  getActionConfirmationConfig,
  COORDINATOR_QUEUES,
} from '../src/domain/mobileUxEngine';
import { User } from '../src/types/index';

// Polyfill in-memory localStorage para entorno de pruebas Node / Vitest
if (typeof globalThis.localStorage === 'undefined') {
  let inMemoryStore: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (key: string) => (key in inMemoryStore ? inMemoryStore[key] : null),
    setItem: (key: string, value: string) => {
      inMemoryStore[key] = String(value);
    },
    removeItem: (key: string) => {
      delete inMemoryStore[key];
    },
    clear: () => {
      inMemoryStore = {};
    },
    key: (index: number) => Object.keys(inMemoryStore)[index] || null,
    length: 0,
  } as Storage;
}

describe('TDD Suite: Feedback de Cliente Noviembre 2026 (HU-CF-01 a HU-CF-11)', () => {
  const juan: User = DEMO_USERS.juan_perez;
  const carlos: User = DEMO_USERS.carlos_mentor;
  const roberto: User = DEMO_USERS.roberto_mentor;
  const ana: User = DEMO_USERS.ana_coord;
  const admin: User = DEMO_USERS.admin_tech;

  beforeEach(() => {
    localStorage.clear();
  });

  // ==========================================================================
  // HU-CF-01: RESTRICCIÓN RBAC PARA PARTICIPANTE EN TODAS LAS FASES
  // ==========================================================================
  it('TC-CF-001 (HU-CF-01): PARTICIPANT tiene bloqueado aprobar, rechazar, asignar mentor, validar plan, evaluar K3 y publicar POE', () => {
    const porAprobar = StorageService.transitionInitiative('init-003-por-aprobar', 'APROBAR_FILTRO_TECNICO', {
      user: juan,
      justification: 'Intento de autoaprobación',
    });
    expect(porAprobar.success).toBe(false);
    expect(porAprobar.error).toMatch(/403|autorizado|permiso/i);

    const rechazar = StorageService.transitionInitiative('init-003-por-aprobar', 'RECHAZAR_IDEA', {
      user: juan,
      justification: 'Intento de rechazo por participante sin permiso.',
    });
    expect(rechazar.success).toBe(false);

    const asignar = StorageService.transitionInitiative('init-004-pendiente-mentor', 'ASIGNAR_MENTOR', {
      user: juan,
      mentorId: carlos.id,
      mentorName: carlos.name,
    });
    expect(asignar.success).toBe(false);

    const validarPlan = StorageService.transitionInitiative('init-005-pendiente-plan', 'VALIDAR_PLAN', {
      user: juan,
      weeksCount: 5,
    });
    expect(validarPlan.success).toBe(false);

    const aprobarK3 = StorageService.transitionInitiative('init-008-por-evaluar', 'APROBAR_EVALUACION_K3', {
      user: juan,
      evaluationComment: 'Intento de autoevaluación K3 por participante.',
    });
    expect(aprobarK3.success).toBe(false);

    const publicarPoe = StorageService.transitionInitiative('init-009-por-documentar', 'PUBLICAR_ESTANDAR_POE', {
      user: juan,
      sopCode: 'POE-2026-999',
      sopTitle: 'POE no autorizado',
    });
    expect(publicarPoe.success).toBe(false);

    // Descriptor UI de próxima acción para participante debe ser solo lectura en fases de evaluación/aprobación
    const nextPorAprobar = getNextActionDescriptor(juan, 'POR_APROBAR');
    expect(nextPorAprobar.canExecute).toBe(false);
    const nextPorEvaluar = getNextActionDescriptor(juan, 'POR_EVALUAR');
    expect(nextPorEvaluar.canExecute).toBe(false);
    const nextPorDocumentar = getNextActionDescriptor(juan, 'POR_DOCUMENTAR');
    expect(nextPorDocumentar.canExecute).toBe(false);
  });

  // ==========================================================================
  // HU-CF-02: AISLAMIENTO DE BANDEJA Y ACCIONES DEL MENTOR
  // ==========================================================================
  it('TC-CF-002 (HU-CF-02): Carlos Mendoza solo ve y opera iniciativas asignadas a él, nunca las de Roberto Sánchez', () => {
    const orgAInitiatives = StorageService.getInitiativesForUser(carlos);
    const mentorSubgroups = getMentorSubgroups(carlos, orgAInitiatives, false);
    const allMentorVisibleIds = mentorSubgroups.flatMap((g) => g.items.map((i) => i.id));

    // init-006 y init-008 pertenecen a Roberto Sánchez (usr-003-roberto)
    expect(allMentorVisibleIds).not.toContain('init-006-en-implementacion');
    expect(allMentorVisibleIds).not.toContain('init-008-por-evaluar');

    // init-005 y init-007 pertenecen a Carlos Mendoza (usr-002-carlos)
    expect(allMentorVisibleIds).toContain('init-005-pendiente-plan');
    expect(allMentorVisibleIds).toContain('init-007-pendiente-resultados');

    // Además, Carlos no debe poder evaluar una iniciativa asignada a Roberto
    const attemptOtherMentor = StorageService.transitionInitiative('init-008-por-evaluar', 'APROBAR_EVALUACION_K3', {
      user: carlos,
      evaluationComment: 'Evaluación realizada sobre iniciativa de otro mentor.',
    });
    expect(attemptOtherMentor.success).toBe(false);
    expect(attemptOtherMentor.error).toMatch(/asignad|403|mentor/i);
  });

  // ==========================================================================
  // HU-CF-03: POLÍTICA CONFIGURABLE POR EMPRESA PARA APROBACIÓN INICIAL (D2)
  // ==========================================================================
  it('TC-CF-003 (HU-CF-03): Política allowMentorInitialApproval controla si MENTOR puede aprobar/rechazar en POR_APROBAR', () => {
    // Por defecto (false), Carlos Mendoza no puede aprobar POR_APROBAR
    const blockedRes = StorageService.transitionInitiative('init-003-por-aprobar', 'APROBAR_FILTRO_TECNICO', {
      user: carlos,
      justification: 'Aprobación inicial por mentor con política deshabilitada.',
    });
    expect(blockedRes.success).toBe(false);

    // Habilitar política para ORG-A por TECH_ADMIN
    const policyRes = StorageService.updateOrganization(admin, 'ORG-A', {
      allowMentorInitialApproval: true,
    });
    expect(policyRes.success).toBe(true);
    expect(policyRes.organization.allowMentorInitialApproval).toBe(true);

    // Ahora la bandeja de Carlos incluye pestaña "Por Aprobar" y puede aprobar
    const orgAInitiatives = StorageService.getInitiativesForUser(carlos);
    const mentorSubgroups = getMentorSubgroups(carlos, orgAInitiatives, true);
    const porAprobarTab = mentorSubgroups.find((g) => g.id === 'forApproval');
    expect(porAprobarTab).toBeDefined();
    expect(porAprobarTab!.items.some((i) => i.id === 'init-003-por-aprobar')).toBe(true);

    const allowedRes = StorageService.transitionInitiative('init-003-por-aprobar', 'APROBAR_FILTRO_TECNICO', {
      user: carlos,
      justification: 'Aprobación inicial habilitada por política de ORG-A.',
    });
    expect(allowedRes.success).toBe(true);
    expect(allowedRes.initiative?.state).toBe('PENDIENTE_ASIGNACION_MENTOR');
  });

  // ==========================================================================
  // HU-CF-04: RETORNO DE AJUSTE DE PLAN A PENDIENTE_PLAN_IMPLEMENTACION
  // ==========================================================================
  it('TC-CF-004 (HU-CF-04): Al devolver plan en PENDIENTE_PLAN_IMPLEMENTACION y remitir corrección, regresa a PENDIENTE_PLAN_IMPLEMENTACION y es visible para ambos', () => {
    const devueltaRes = StorageService.transitionInitiative('init-005-pendiente-plan', 'SOLICITAR_AJUSTE_PLAN', {
      user: carlos,
      justification: 'Por favor detalla las actividades de la semana 2 y 3 con responsables claros.',
    });

    expect(devueltaRes.success).toBe(true);
    expect(devueltaRes.initiative?.state).toBe('DEVUELTA_PARA_AJUSTES');
    expect(devueltaRes.initiative?.returnTargetStateId).toBe('PENDIENTE_PLAN_IMPLEMENTACION');

    // Visible para participante en Observaciones y visible para mentor en En Seguimiento
    const orgA1 = StorageService.getInitiativesForUser(juan);
    const juanQueues1 = getParticipantSubgroups(juan, orgA1);
    expect(juanQueues1.find((g) => g.id === 'returned')?.items.some((i) => i.id === 'init-005-pendiente-plan')).toBe(true);

    const carlosQueues1 = getMentorSubgroups(carlos, orgA1, false);
    expect(carlosQueues1.flatMap((g) => g.items).some((i) => i.id === 'init-005-pendiente-plan')).toBe(true);

    // Participante remite corrección
    const remitidaRes = StorageService.transitionInitiative('init-005-pendiente-plan', 'REMITIR_CORRECCION', {
      user: juan,
      justification: 'Plan actualizado con desglose completo de tareas de las semanas 2 a 5.',
    });

    expect(remitidaRes.success).toBe(true);
    expect(remitidaRes.initiative?.state).toBe('PENDIENTE_PLAN_IMPLEMENTACION');
    expect(remitidaRes.initiative?.state).not.toBe('PENDIENTE_RESULTADOS');
    expect(remitidaRes.initiative?.mentorId).toBe(carlos.id);

    // Debe reaparecer en Entregables del Mentor y en Pendientes de Revisión del Participante
    const orgA2 = StorageService.getInitiativesForUser(carlos);
    const carlosQueues2 = getMentorSubgroups(carlos, orgA2, false);
    expect(carlosQueues2.find((g) => g.id === 'toReview')?.items.some((i) => i.id === 'init-005-pendiente-plan')).toBe(true);

    const juanQueues2 = getParticipantSubgroups(juan, orgA2);
    expect(juanQueues2.find((g) => g.id === 'pendingReview')?.items.some((i) => i.id === 'init-005-pendiente-plan')).toBe(true);
  });

  // ==========================================================================
  // HU-CF-05: RETROALIMENTACIÓN OBLIGATORIA AL RECHAZAR IDEA
  // ==========================================================================
  it('TC-CF-005 (HU-CF-05): RECHAZAR_IDEA exige retroalimentación obligatoria >= 20 caracteres y la registra en observaciones', () => {
    const shortReject = StorageService.transitionInitiative('init-003-por-aprobar', 'RECHAZAR_IDEA', {
      user: ana,
      justification: 'No aplica',
    });
    expect(shortReject.success).toBe(false);
    expect(shortReject.error).toMatch(/20|retroalimentación|obligatori/i);

    const validReason = 'La propuesta requiere compra de equipo externo nuevo y no cumple Cero Inversión.';
    const validReject = StorageService.transitionInitiative('init-003-por-aprobar', 'RECHAZAR_IDEA', {
      user: ana,
      justification: validReason,
    });
    expect(validReject.success).toBe(true);
    expect(validReject.initiative?.state).toBe('RECHAZADA');
    expect(validReject.initiative?.feedbackList.some((f) => f.comment === validReason && f.type === 'RECHAZO')).toBe(true);
  });

  // ==========================================================================
  // HU-CF-06: EVALUACIÓN K3 CON INPUT DEL MENTOR Y SIN AUDITORÍA 5S
  // ==========================================================================
  it('TC-CF-006 (HU-CF-06): APROBAR_EVALUACION_K3 no exige 5S pero exige dictamen del mentor >= 20 caracteres', () => {
    const missingComment = StorageService.transitionInitiative('init-008-por-evaluar', 'APROBAR_EVALUACION_K3', {
      user: roberto,
      evaluationComment: 'Bien',
    });
    expect(missingComment.success).toBe(false);
    expect(missingComment.error).toMatch(/20|evaluación|dictamen|comentario/i);

    const dictamen = 'Se corroboró en línea B-02 el alineamiento estable de la tira y reducción real de rebaba.';
    const approved = StorageService.transitionInitiative('init-008-por-evaluar', 'APROBAR_EVALUACION_K3', {
      user: roberto,
      evaluationComment: dictamen,
    });
    expect(approved.success).toBe(true);
    expect(approved.initiative?.state).toBe('POR_DOCUMENTAR');
    expect(approved.initiative?.feedbackList.some((f) => f.comment === dictamen && f.type === 'EVALUACION_K3')).toBe(true);
  });

  // ==========================================================================
  // HU-CF-07: MENSAJES DE CONFIRMACIÓN ANTES DE EJECUTAR ACCIONES
  // ==========================================================================
  it('TC-CF-007 (HU-CF-07): Cada acción de transición expone configuración explícita de confirmación previa', () => {
    const approveConfirm = getActionConfirmationConfig('APROBAR_FILTRO_TECNICO');
    expect(approveConfirm.message).toMatch(/seguro.*aprobar/i);

    const rejectConfirm = getActionConfirmationConfig('RECHAZAR_IDEA');
    expect(rejectConfirm.message).toMatch(/seguro.*rechazar/i);

    const poeConfirm = getActionConfirmationConfig('PUBLICAR_ESTANDAR_POE');
    expect(poeConfirm.message).toMatch(/seguro.*publicar|finalizar/i);
  });

  // ==========================================================================
  // HU-CF-08 & HU-CF-09: BANDEJAS COMPLETAS POR ROL (PARTICIPANTE, MENTOR, COORDINADOR)
  // ==========================================================================
  it('TC-CF-008 (HU-CF-08 y HU-CF-09): Bandejas muestran Pendientes de Revisión (Participante), Finalizadas sin 5S (Mentor) y Por Documentar (Coordinador)', () => {
    const orgA = StorageService.getInitiativesForUser(ana);

    // Participante ve POR_APROBAR y POR_DOCUMENTAR en "Pendientes de Revisión"
    const partQueues = getParticipantSubgroups(juan, orgA);
    const pendingReview = partQueues.find((g) => g.id === 'pendingReview');
    expect(pendingReview).toBeDefined();
    expect(pendingReview!.items.some((i) => i.state === 'POR_APROBAR')).toBe(true);
    expect(pendingReview!.items.some((i) => i.state === 'POR_DOCUMENTAR')).toBe(true);

    // Mentor: NO hay pestaña 5S, SÍ hay "Finalizadas" a su cargo y "En Seguimiento" (con POR_DOCUMENTAR)
    const mentorQueues = getMentorSubgroups(carlos, orgA, false);
    expect(mentorQueues.some((g) => /5s/i.test(g.label))).toBe(false);
    const mentorFinalized = mentorQueues.find((g) => g.id === 'finalized');
    expect(mentorFinalized).toBeDefined();
    expect(mentorFinalized!.items.every((i) => i.state === 'FINALIZADA' && i.mentorId === carlos.id)).toBe(true);
    expect(mentorFinalized!.items.length).toBeGreaterThan(0);
    const mentorTracking = mentorQueues.find((g) => g.id === 'tracking');
    expect(mentorTracking?.items.some((i) => i.state === 'POR_DOCUMENTAR')).toBe(true);

    // Coordinador: existe cola dedicada "Por documentar" en COORDINATOR_QUEUES y en getCoordinatorSubgroups
    expect(COORDINATOR_QUEUES.some((q) => q.id === 'pendingDocumentation')).toBe(true);
    const coordQueues = getCoordinatorSubgroups(orgA);
    const porDocQueue = coordQueues.find((g) => g.id === 'pendingDocumentation');
    expect(porDocQueue).toBeDefined();
    expect(porDocQueue!.items.some((i) => i.id === 'init-009-por-documentar')).toBe(true);

    // Solo Coordinador (o Consultor) puede publicar POE en POR_DOCUMENTAR; Mentor no puede
    const mentorPoe = StorageService.transitionInitiative('init-009-por-documentar', 'PUBLICAR_ESTANDAR_POE', {
      user: carlos,
      sopCode: 'POE-2026-009',
      sopTitle: 'POE Andon',
    });
    expect(mentorPoe.success).toBe(false);

    const coordPoe = StorageService.transitionInitiative('init-009-por-documentar', 'PUBLICAR_ESTANDAR_POE', {
      user: ana,
      sopCode: 'POE-2026-009',
      sopTitle: 'POE Andon Sonoro',
    });
    expect(coordPoe.success).toBe(true);
    expect(coordPoe.initiative?.state).toBe('FINALIZADA');
  });

  // ==========================================================================
  // HU-CF-10: PLAN DE TRABAJO HÍBRIDO (PLANTILLA + EDICIÓN DENTRO DE 8 SEMANAS)
  // ==========================================================================
  it('TC-CF-009 (HU-CF-10): Plan híbrido permite agregar, editar y eliminar acciones dentro de semanas 1-8 y bloquea > 8', () => {
    const addInvalid = StorageService.addTaskToInitiative('init-002-borrador', juan, {
      title: 'Tarea fuera de ventana',
      step: 6,
      week: 9,
    });
    expect(addInvalid.success).toBe(false);
    expect(addInvalid.error).toMatch(/8 semanas/i);

    const addValid = StorageService.addTaskToInitiative('init-002-borrador', juan, {
      title: 'Capacitar a operadores del turno nocturno',
      step: 6,
      week: 4,
    });
    expect(addValid.success).toBe(true);
    const createdTask = addValid.initiative!.tasks.find((t) => t.title.includes('nocturno'));
    expect(createdTask).toBeDefined();

    const editValid = StorageService.updateTaskInInitiative('init-002-borrador', juan, createdTask!.id, {
      title: 'Capacitar a operadores turno 2 y 3',
      week: 5,
    });
    expect(editValid.success).toBe(true);
    expect(editValid.initiative!.tasks.find((t) => t.id === createdTask!.id)?.week).toBe(5);

    const delValid = StorageService.deleteTaskFromInitiative('init-002-borrador', juan, createdTask!.id);
    expect(delValid.success).toBe(true);
    expect(delValid.initiative!.tasks.some((t) => t.id === createdTask!.id)).toBe(false);
  });

  // ==========================================================================
  // HU-CF-11: EVIDENCIA OBLIGATORIA POR CADA ACCIÓN + SOPORTE MULTIMEDIA
  // ==========================================================================
  it('TC-CF-010 (HU-CF-11): NOTIFICAR_TERMINO_OBRA exige 1 evidencia activa por cada acción del plan y soporta archivos multimedia', async () => {
    // init-006-en-implementacion tiene 4 tareas y 0 evidencias -> debe bloquear
    const blockedFinish = StorageService.transitionInitiative('init-006-en-implementacion', 'NOTIFICAR_TERMINO_OBRA', {
      user: juan,
    });
    expect(blockedFinish.success).toBe(false);
    expect(blockedFinish.error).toMatch(/evidencia/i);

    // Clasificación multimedia para fotos, videos y documentos
    expect(MediaStorageService.classifyMediaType('image/jpeg', 'foto.jpg')).toBe('IMAGE');
    expect(MediaStorageService.classifyMediaType('video/mp4', 'prueba.mp4')).toBe('VIDEO');
    expect(MediaStorageService.classifyMediaType('application/pdf', 'reporte.pdf')).toBe('DOCUMENT');

    // Almacenar un archivo multimedia simulado en MediaStorageService (con fallback en memoria para Node)
    const savedMedia = await MediaStorageService.saveMedia({
      name: 'video_prueba_gemba.mp4',
      type: 'video/mp4',
      size: 1024 * 150,
      dataUrl: 'data:video/mp4;base64,AAAA',
    });
    expect(savedMedia.mediaId).toBeTruthy();
    expect(savedMedia.mediaType).toBe('VIDEO');

    // Adjuntar una evidencia activa por cada tarea de init-006
    const targetInit = StorageService.getInitiativesRaw().find((i) => i.id === 'init-006-en-implementacion')!;
    for (const task of targetInit.tasks) {
      const addEv = StorageService.addEvidenceToInitiative('init-006-en-implementacion', juan, {
        title: `Evidencia de ${task.title}`,
        type: 'MEDICION_GEMBA',
        urlOrDescription: 'Evidencia verificada en piso',
        taskId: task.id,
        mediaType: savedMedia.mediaType,
        fileName: savedMedia.fileName,
        mimeType: savedMedia.mimeType,
        fileSize: savedMedia.fileSize,
        mediaId: savedMedia.mediaId,
        previewUrl: savedMedia.previewDataUrl,
      });
      expect(addEv.success).toBe(true);
    }

    // Ahora sí debe permitir NOTIFICAR_TERMINO_OBRA
    const allowedFinish = StorageService.transitionInitiative('init-006-en-implementacion', 'NOTIFICAR_TERMINO_OBRA', {
      user: juan,
    });
    expect(allowedFinish.success).toBe(true);
    expect(allowedFinish.initiative?.state).toBe('PENDIENTE_RESULTADOS');
  });
});
