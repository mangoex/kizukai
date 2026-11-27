import React, { useEffect, useMemo, useState } from 'react';
import {
  Initiative,
  User,
  MethodologicalStep,
  Evidence,
  Task
} from '../types/index.ts';
import { StorageService } from '../services/storageService.ts';
import { MediaStorageService } from '../services/mediaStorage.ts';
import { DEMO_USERS } from '../data/seedData.ts';
import {
  WORKSPACE_TABS,
  getNextActionDescriptor,
  getActionConfirmationConfig
} from '../domain/mobileUxEngine.ts';
import { ConfirmActionModal } from './ConfirmActionModal.tsx';

interface WorkspaceModalProps {
  initiative: Initiative;
  currentUser: User;
  onClose: () => void;
  onInitiativeUpdated: (updated: Initiative) => void;
}

const EvidenceMediaPreview: React.FC<{ evidence: Evidence }> = ({ evidence }) => {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(evidence.previewUrl || null);

  useEffect(() => {
    let active = true;
    let createdObjectUrl: string | null = null;

    if (!evidence.previewUrl && evidence.mediaId) {
      MediaStorageService.getMediaUrl(evidence.mediaId).then((url) => {
        if (!active || !url) return;
        if (url.startsWith('blob:')) {
          createdObjectUrl = url;
        }
        setResolvedUrl(url);
      });
    }

    return () => {
      active = false;
      if (createdObjectUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [evidence.mediaId, evidence.previewUrl]);

  if (!evidence.fileName && !resolvedUrl) return null;

  const sizeKb = evidence.fileSize ? `${Math.max(1, Math.round(evidence.fileSize / 1024))} KB` : '';

  return (
    <div style={{
      marginTop: '0.55rem',
      padding: '0.6rem',
      borderRadius: 'var(--kiz-radius-sm)',
      backgroundColor: 'var(--kiz-surface-subtle)',
      border: '1px solid var(--kiz-border-subtle)'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: resolvedUrl ? '0.45rem' : 0 }}>
        <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--kiz-primary)' }}>
          Archivo ({evidence.mediaType || 'DOCUMENT'}): {evidence.fileName || 'Adjunto'} {sizeKb ? `(${sizeKb})` : ''}
        </span>
        {resolvedUrl && (
          <a
            href={resolvedUrl}
            download={evidence.fileName || 'evidencia'}
            target="_blank"
            rel="noreferrer"
            className="kiz-btn kiz-btn-secondary kiz-btn-sm"
            style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem', minHeight: 28 }}
          >
            Abrir / Descargar
          </a>
        )}
      </div>

      {resolvedUrl && evidence.mediaType === 'IMAGE' && (
        <img
          src={resolvedUrl}
          alt={evidence.fileName || evidence.title}
          style={{
            maxWidth: '100%',
            maxHeight: 220,
            borderRadius: 'var(--kiz-radius-xs)',
            objectFit: 'contain',
            border: '1px solid var(--kiz-border)'
          }}
        />
      )}

      {resolvedUrl && evidence.mediaType === 'VIDEO' && (
        <video
          src={resolvedUrl}
          controls
          style={{
            width: '100%',
            maxHeight: 240,
            borderRadius: 'var(--kiz-radius-xs)',
            backgroundColor: '#000000'
          }}
        />
      )}
    </div>
  );
};

export const WorkspaceModal: React.FC<WorkspaceModalProps> = ({
  initiative: initialInitiative,
  currentUser,
  onClose,
  onInitiativeUpdated
}) => {
  const [initiative, setInitiative] = useState<Initiative>(initialInitiative);
  const [activeTab, setActiveTab] = useState<
    'diagnostic' | 'plan' | 'evidences' | 'observations' | 'history'
  >('diagnostic');

  // Catálogo dinámico de mentores activos en la empresa de la iniciativa
  const orgMentors = useMemo(() => {
    const users = StorageService.getUsers().filter(
      (u) => u.role === 'MENTOR' && u.tenantId === initiative.tenantId
    );
    if (users.length > 0) return users;
    return [DEMO_USERS.carlos_mentor, DEMO_USERS.roberto_mentor].filter(
      (m) => m.tenantId === initiative.tenantId
    );
  }, [initiative.tenantId]);

  const [selectedMentor, setSelectedMentor] = useState<{ id: string; name: string }>(() => {
    if (orgMentors.length > 0) {
      return { id: orgMentors[0].id, name: orgMentors[0].name };
    }
    return { id: 'usr-002-carlos', name: 'Carlos Mendoza' };
  });

  // Diálogos de justificación obligatoria
  const [devolutionJustification, setDevolutionJustification] = useState('');
  const [showDevolutionDialog, setShowDevolutionDialog] = useState<'NONE' | 'PLAN' | 'EVIDENCE'>('NONE');
  const [rejectJustification, setRejectJustification] = useState('');
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [evaluationComment, setEvaluationComment] = useState('');
  const [showEvalK3Dialog, setShowEvalK3Dialog] = useState(false);

  // Estado de confirmación modal
  const [pendingConfirm, setPendingConfirm] = useState<{
    action: string;
    payload: Record<string, any>;
    title: string;
    message: string;
    confirmLabel: string;
    variant: 'primary' | 'success' | 'danger' | 'accent';
  } | null>(null);

  // Plan de trabajo híbrido (agregar / editar acciones)
  const [weeksCount, setWeeksCount] = useState<number>(6);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskStep, setNewTaskStep] = useState<MethodologicalStep>(3);
  const [newTaskWeek, setNewTaskWeek] = useState<number>(3);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskTitle, setEditingTaskTitle] = useState('');
  const [editingTaskStep, setEditingTaskStep] = useState<MethodologicalStep>(1);
  const [editingTaskWeek, setEditingTaskWeek] = useState<number>(1);

  // Bóveda de evidencias + multimedia + vinculación a acción del plan
  const [selectedTaskId, setSelectedTaskId] = useState<string>(initiative.tasks[0]?.id || '');
  const [newEvidenceTitle, setNewEvidenceTitle] = useState('');
  const [newEvidenceType, setNewEvidenceType] = useState<
    'FOTO_ANTES' | 'FOTO_DESPUES' | 'MEDICION_GEMBA' | 'GRAFICA_CONTROL'
  >('MEDICION_GEMBA');
  const [newEvidenceText, setNewEvidenceText] = useState('');
  const [selectedMediaFile, setSelectedMediaFile] = useState<File | null>(null);
  const [isSavingEvidence, setIsSavingEvidence] = useState(false);
  const [planFixNote, setPlanFixNote] = useState('');

  // Estandarización POE
  const [sopCode, setSopCode] = useState(`POE-2026-${initiative.folio.split('-')[2] || '001'}`);
  const [sopTitle, setSopTitle] = useState(`POE: Estandarización y Buenas Prácticas para ${initiative.title}`);

  // Feedback regular y banners
  const [feedbackInput, setFeedbackInput] = useState('');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const clearBanners = () => {
    setErrorBanner(null);
    setSuccessBanner(null);
  };

  const allowMentorInitialApproval = StorageService.isMentorInitialApprovalEnabled(initiative.tenantId);
  const nextActionDescriptor = getNextActionDescriptor(currentUser, initiative.state, {
    allowMentorInitialApproval,
    mentorId: initiative.mentorId
  });

  const missingEvidenceTasks = useMemo(
    () => StorageService.getTasksMissingEvidence(initiative),
    [initiative]
  );

  const canEditPlan =
    ['BORRADOR', 'PENDIENTE_PLAN_IMPLEMENTACION', 'DEVUELTA_PARA_AJUSTES', 'EN_IMPLEMENTACION'].includes(
      initiative.state
    ) &&
    (currentUser.role === 'PARTICIPANT' ||
      currentUser.role === 'COORDINATOR' ||
      currentUser.role === 'CONSULTANT' ||
      (currentUser.role === 'MENTOR' && (!initiative.mentorId || initiative.mentorId === currentUser.id)));

  // Solicitud de confirmación antes de ejecutar cualquier transición
  const requestConfirmation = (action: string, customPayload: Record<string, any> = {}) => {
    clearBanners();
    const confirmCfg = getActionConfirmationConfig(action, {
      mentorName: customPayload.mentorName || selectedMentor.name,
      weeksCount: customPayload.weeksCount ?? weeksCount,
      sopCode: customPayload.sopCode || sopCode
    });
    setPendingConfirm({
      action,
      payload: customPayload,
      ...confirmCfg
    });
  };

  // Ejecución real tras confirmar
  const handleExecuteAction = (action: string, customPayload: Record<string, any> = {}) => {
    clearBanners();

    const payload = {
      user: currentUser,
      ...customPayload
    };

    const res = StorageService.transitionInitiative(initiative.id, action, payload);

    if (res.success && res.initiative) {
      setInitiative(res.initiative);
      onInitiativeUpdated(res.initiative);
      setSuccessBanner(`Acción ejecutada exitosamente (${action}). Nuevo estado: ${res.initiative.state.replace(/_/g, ' ')}`);
      setShowDevolutionDialog('NONE');
      setDevolutionJustification('');
      setShowRejectDialog(false);
      setRejectJustification('');
      setShowEvalK3Dialog(false);
      setEvaluationComment('');
      setPlanFixNote('');
    } else {
      setErrorBanner(res.error || 'No se pudo completar la transición.');
    }
  };

  // Toggle de completitud de tarea
  const handleToggleTask = (taskId: string) => {
    if (currentUser.role === 'TECH_ADMIN') return;
    const updatedTasks = initiative.tasks.map((t) => {
      if (t.id === taskId) {
        const nextCompleted = !t.completed;
        return {
          ...t,
          completed: nextCompleted,
          completedAt: nextCompleted ? new Date().toISOString().split('T')[0] : undefined
        };
      }
      return t;
    });

    const completedCount = updatedTasks.filter((t) => t.completed).length;
    const progressPercent = updatedTasks.length > 0 ? Math.round((completedCount / updatedTasks.length) * 100) : 0;

    const updatedInit: Initiative = {
      ...initiative,
      tasks: updatedTasks,
      progressPercent,
      updatedAt: new Date().toISOString()
    };

    const all = StorageService.getInitiativesRaw();
    StorageService.saveInitiativesRaw(all.map((it) => (it.id === updatedInit.id ? updatedInit : it)));

    setInitiative(updatedInit);
    onInitiativeUpdated(updatedInit);
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    clearBanners();
    const res = StorageService.addTaskToInitiative(initiative.id, currentUser, {
      title: newTaskTitle,
      step: newTaskStep,
      week: newTaskWeek
    });
    if (res.success && res.initiative) {
      setInitiative(res.initiative);
      onInitiativeUpdated(res.initiative);
      setNewTaskTitle('');
      setSuccessBanner('Acción agregada al plan de trabajo.');
    } else {
      setErrorBanner(res.error || 'No se pudo agregar la acción.');
    }
  };

  const handleStartEditTask = (task: Task) => {
    setEditingTaskId(task.id);
    setEditingTaskTitle(task.title);
    setEditingTaskStep(task.step);
    setEditingTaskWeek(task.week);
  };

  const handleSaveEditTask = (taskId: string) => {
    clearBanners();
    const res = StorageService.updateTaskInInitiative(initiative.id, currentUser, taskId, {
      title: editingTaskTitle,
      step: editingTaskStep,
      week: editingTaskWeek
    });
    if (res.success && res.initiative) {
      setInitiative(res.initiative);
      onInitiativeUpdated(res.initiative);
      setEditingTaskId(null);
      setSuccessBanner('Acción del plan actualizada.');
    } else {
      setErrorBanner(res.error || 'No se pudo actualizar la acción.');
    }
  };

  const handleDeleteTask = (taskId: string) => {
    clearBanners();
    const res = StorageService.deleteTaskFromInitiative(initiative.id, currentUser, taskId);
    if (res.success && res.initiative) {
      setInitiative(res.initiative);
      onInitiativeUpdated(res.initiative);
      if (selectedTaskId === taskId) {
        setSelectedTaskId(res.initiative.tasks[0]?.id || '');
      }
      setSuccessBanner('Acción eliminada del plan de trabajo.');
    } else {
      setErrorBanner(res.error || 'No se pudo eliminar la acción.');
    }
  };

  const handleSaveEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    clearBanners();
    if (!newEvidenceTitle.trim()) {
      setErrorBanner('Ingresa un título descriptivo para la evidencia.');
      return;
    }
    if (initiative.tasks.length > 0 && !selectedTaskId) {
      setErrorBanner('Selecciona la acción del plan a la que corresponde esta evidencia.');
      return;
    }

    setIsSavingEvidence(true);
    try {
      let mediaMeta:
        | {
            mediaId: string;
            fileName: string;
            mimeType: string;
            fileSize: number;
            mediaType: 'IMAGE' | 'VIDEO' | 'DOCUMENT';
            previewDataUrl?: string;
          }
        | undefined;

      if (selectedMediaFile) {
        mediaMeta = await MediaStorageService.saveMedia(selectedMediaFile);
      }

      const res = StorageService.addEvidenceToInitiative(initiative.id, currentUser, {
        title: newEvidenceTitle,
        type: newEvidenceType,
        urlOrDescription: newEvidenceText,
        taskId: selectedTaskId || undefined,
        mediaType: mediaMeta?.mediaType || 'TEXT',
        fileName: mediaMeta?.fileName,
        mimeType: mediaMeta?.mimeType,
        fileSize: mediaMeta?.fileSize,
        mediaId: mediaMeta?.mediaId,
        previewUrl: mediaMeta?.previewDataUrl
      });

      if (res.success && res.initiative) {
        setInitiative(res.initiative);
        onInitiativeUpdated(res.initiative);
        setNewEvidenceTitle('');
        setNewEvidenceText('');
        setSelectedMediaFile(null);
        setSuccessBanner('Evidencia guardada y vinculada a la acción del plan.');
      } else {
        setErrorBanner(res.error || 'No se pudo guardar la evidencia.');
      }
    } catch (err: any) {
      setErrorBanner(err?.message || 'Error al procesar el archivo multimedia.');
    } finally {
      setIsSavingEvidence(false);
    }
  };

  const handleAddFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackInput.trim()) return;

    const newFeedback = {
      id: `fb-${Date.now()}`,
      mentorName: currentUser.name,
      comment: feedbackInput.trim(),
      createdAt: new Date().toISOString(),
      type: 'OBSERVACION' as const
    };

    const updatedInit: Initiative = {
      ...initiative,
      feedbackList: [...initiative.feedbackList, newFeedback],
      updatedAt: new Date().toISOString()
    };

    const all = StorageService.getInitiativesRaw();
    StorageService.saveInitiativesRaw(all.map((it) => (it.id === updatedInit.id ? updatedInit : it)));

    setInitiative(updatedInit);
    onInitiativeUpdated(updatedInit);
    setFeedbackInput('');
    setSuccessBanner('Observación formativa registrada correctamente.');
  };

  // Cálculo de Próxima Acción Requerida con RBAC estricto
  const getNextActionConfig = () => {
    if (!nextActionDescriptor.canExecute) {
      return {
        actionTitle:
          initiative.state === 'FINALIZADA'
            ? 'Iniciativa Estandarizada y Consolidada en Plataforma'
            : initiative.state === 'RECHAZADA'
            ? 'Iniciativa Rechazada en Filtro Inicial'
            : `En Espera de: ${nextActionDescriptor.responsibleRoleLabel}`,
        responsibleRole: nextActionDescriptor.responsibleRoleLabel,
        deadline: initiative.state === 'FINALIZADA' ? 'Completada' : initiative.deadlineDate,
        isReadOnly: true,
        isMultiAction: true,
        renderCustom: () => (
          <div style={{
            fontSize: '0.8rem',
            fontWeight: 600,
            color: initiative.state === 'FINALIZADA' ? 'var(--kiz-success)' : 'var(--kiz-text-muted)',
            backgroundColor: '#ffffff',
            padding: '0.45rem 0.75rem',
            borderRadius: 'var(--kiz-radius-sm)',
            border: '1px solid var(--kiz-border)'
          }}>
            {nextActionDescriptor.readOnlyNotice}
          </div>
        )
      };
    }

    switch (initiative.state) {
      case 'BORRADOR':
        return {
          actionTitle: 'Enviar Iniciativa a Revisión Técnica',
          responsibleRole: 'Participante (Proponente)',
          deadline: initiative.deadlineDate,
          buttonText: 'ENVIAR A REVISIÓN',
          buttonColor: 'var(--kiz-primary)',
          isReadOnly: false,
          onExecute: () => requestConfirmation('ENVIAR_A_REVISION')
        };

      case 'POR_APROBAR':
        return {
          actionTitle: 'Evaluar Filtro Técnico y Cero Inversión',
          responsibleRole: nextActionDescriptor.responsibleRoleLabel,
          deadline: 'Inmediata',
          isReadOnly: false,
          isMultiAction: true,
          renderCustom: () => (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() =>
                  requestConfirmation('APROBAR_FILTRO_TECNICO', {
                    justification: `Aprobada por ${currentUser.name} (${currentUser.role}).`
                  })
                }
                className="kiz-btn kiz-btn-success"
              >
                APROBAR PROPUESTA
              </button>
              <button
                type="button"
                onClick={() => {
                  clearBanners();
                  setShowRejectDialog(true);
                }}
                className="kiz-btn kiz-btn-danger"
              >
                RECHAZAR IDEA
              </button>
            </div>
          )
        };

      case 'PENDIENTE_ASIGNACION_MENTOR':
        return {
          actionTitle: 'Asignar Mentor Técnico Especialista',
          responsibleRole: 'Coordinador de Empresa',
          deadline: '48 horas',
          isReadOnly: false,
          isMultiAction: true,
          renderCustom: () => (
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                className="kiz-select"
                style={{ maxWidth: 260 }}
                value={selectedMentor.id}
                onChange={(e) => {
                  const found = orgMentors.find((m) => m.id === e.target.value);
                  setSelectedMentor({
                    id: e.target.value,
                    name: found ? found.name : e.target.value
                  });
                }}
              >
                {orgMentors.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.department || 'Mentor'})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  requestConfirmation('ASIGNAR_MENTOR', {
                    mentorId: selectedMentor.id,
                    mentorName: selectedMentor.name,
                    justification: `Asignado por ${currentUser.name} a ${selectedMentor.name}`
                  })
                }
                className="kiz-btn kiz-btn-primary"
              >
                ASIGNAR MENTOR
              </button>
            </div>
          )
        };

      case 'PENDIENTE_PLAN_IMPLEMENTACION':
        return {
          actionTitle: 'Validar Cronograma de Trabajo (Máximo 8 Semanas / 56 Días)',
          responsibleRole: 'Mentor Asignado',
          deadline: '7 días hábiles',
          isReadOnly: false,
          isMultiAction: true,
          renderCustom: () => (
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Duración:</label>
                <input
                  type="number"
                  min="1"
                  max="12"
                  value={weeksCount}
                  onChange={(e) => setWeeksCount(Number(e.target.value))}
                  className="kiz-input"
                  style={{ width: 75, padding: '0.3rem 0.5rem', textAlign: 'center' }}
                />
                <span style={{ fontSize: '0.78rem', color: weeksCount > 8 ? 'var(--kiz-danger)' : 'var(--kiz-text-muted)' }}>
                  semanas {weeksCount > 8 ? '(¡Excede límite de 8!)' : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  requestConfirmation('VALIDAR_PLAN', {
                    weeksCount,
                    justification: `Plan validado por mentor para ejecutarse en ${weeksCount} semanas.`
                  })
                }
                className="kiz-btn kiz-btn-success"
              >
                VALIDAR PLAN IMPLEMENTACIÓN
              </button>
              <button
                type="button"
                onClick={() => {
                  clearBanners();
                  setShowDevolutionDialog('PLAN');
                }}
                className="kiz-btn kiz-btn-secondary"
              >
                Solicitar Ajuste al Plan
              </button>
            </div>
          )
        };

      case 'EN_IMPLEMENTACION':
        return {
          actionTitle:
            missingEvidenceTasks.length > 0
              ? `Adjunta evidencia en todas las acciones (${initiative.tasks.length - missingEvidenceTasks.length}/${initiative.tasks.length} cubiertas)`
              : 'Notificar Término de Implementación (Evidencias Completas)',
          responsibleRole: 'Participante (Proponente)',
          deadline: initiative.deadlineDate,
          isReadOnly: false,
          isMultiAction: true,
          renderCustom: () => (
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
              {missingEvidenceTasks.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('evidences');
                    setSelectedTaskId(missingEvidenceTasks[0].id);
                  }}
                  className="kiz-btn kiz-btn-secondary"
                >
                  Adjuntar Evidencias Faltantes ({missingEvidenceTasks.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => requestConfirmation('NOTIFICAR_TERMINO_OBRA')}
                className="kiz-btn kiz-btn-primary"
              >
                NOTIFICAR TÉRMINO DE OBRA
              </button>
            </div>
          )
        };

      case 'DEVUELTA_PARA_AJUSTES': {
        const isPlanReturn = initiative.returnTargetStateId === 'PENDIENTE_PLAN_IMPLEMENTACION';
        return {
          actionTitle: isPlanReturn
            ? 'Ajustar Plan de Trabajo y Remitir al Mentor'
            : 'Remitir Corrección con Versión 2.0 de Evidencias',
          responsibleRole: 'Participante (Proponente)',
          deadline: '72 horas',
          isReadOnly: false,
          isMultiAction: true,
          renderCustom: () => (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%' }}>
              <div style={{ fontSize: '0.78rem', color: '#9a3412', fontWeight: 600 }}>
                {isPlanReturn
                  ? 'El mentor solicitó ajustes al plan de trabajo. Edita las acciones en la pestaña "Plan de trabajo" y remite tu corrección:'
                  : 'Iniciativa devuelta para ajustes de evidencias. Carga la Versión 2.0 en la pestaña Evidencias o describe el ajuste para restaurar el flujo:'}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  placeholder={
                    isPlanReturn
                      ? 'Describe los cambios realizados en el plan de trabajo...'
                      : 'Título o resumen de la nueva evidencia v2.0...'
                  }
                  value={isPlanReturn ? planFixNote : newEvidenceTitle}
                  onChange={(e) =>
                    isPlanReturn ? setPlanFixNote(e.target.value) : setNewEvidenceTitle(e.target.value)
                  }
                  className="kiz-input"
                  style={{ flex: 1, minWidth: 240 }}
                />
                <button
                  type="button"
                  onClick={() => setActiveTab(isPlanReturn ? 'plan' : 'evidences')}
                  className="kiz-btn kiz-btn-secondary"
                >
                  {isPlanReturn ? 'Ir a Plan de Trabajo' : 'Ir a Evidencias'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    requestConfirmation(
                      'REMITIR_CORRECCION',
                      isPlanReturn
                        ? {
                            justification:
                              planFixNote.trim() || 'Plan de trabajo corregido conforme a las observaciones del mentor.'
                          }
                        : {
                            evidenceTitle:
                              newEvidenceTitle.trim() || 'Evidencia Corregida v2.0 - Validación Gemba',
                            evidenceType: 'MEDICION_GEMBA',
                            evidenceUrlOrText: 'Nueva medición validada tras observaciones.'
                          }
                    )
                  }
                  className="kiz-btn kiz-btn-accent"
                >
                  {isPlanReturn ? 'REMITIR CORRECCIÓN DE PLAN' : 'REMITIR CORRECCIÓN (v2.0)'}
                </button>
              </div>
            </div>
          )
        };
      }

      case 'PENDIENTE_RESULTADOS':
        return {
          actionTitle: 'Enviar Evidencias y Resultados a Evaluación K3',
          responsibleRole: 'Participante / Mentor',
          deadline: '5 días hábiles',
          isReadOnly: false,
          isMultiAction: true,
          renderCustom: () => (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => requestConfirmation('ENVIAR_A_EVALUACION')}
                className="kiz-btn kiz-btn-primary"
              >
                ENVIAR A EVALUACIÓN K3
              </button>
              {(currentUser.role === 'MENTOR' || currentUser.role === 'COORDINATOR' || currentUser.role === 'CONSULTANT') && (
                <button
                  type="button"
                  onClick={() => {
                    clearBanners();
                    setShowDevolutionDialog('EVIDENCE');
                  }}
                  className="kiz-btn kiz-btn-danger"
                >
                  Devolver Evidencia
                </button>
              )}
            </div>
          )
        };

      case 'POR_EVALUAR':
        return {
          actionTitle: 'Evaluar Resultados K3 y Registrar Dictamen del Mentor',
          responsibleRole: 'Mentor Asignado',
          deadline: '5 días hábiles',
          isReadOnly: false,
          isMultiAction: true,
          renderCustom: () => (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  clearBanners();
                  setShowEvalK3Dialog(true);
                }}
                className="kiz-btn kiz-btn-success"
              >
                EVALUAR Y APROBAR K3
              </button>
              <button
                type="button"
                onClick={() => {
                  clearBanners();
                  setShowDevolutionDialog('EVIDENCE');
                }}
                className="kiz-btn kiz-btn-danger"
              >
                Devolver para Ajustes
              </button>
            </div>
          )
        };

      case 'POR_DOCUMENTAR':
        return {
          actionTitle: 'Publicar y Catalogar Procedimiento Operativo Estandarizado (POE)',
          responsibleRole: 'Coordinador de Empresa',
          deadline: '10 días hábiles',
          isReadOnly: false,
          isMultiAction: true,
          renderCustom: () => (
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="Código POE (ej. POE-2026-EM-05)"
                value={sopCode}
                onChange={(e) => setSopCode(e.target.value)}
                className="kiz-input"
                style={{ width: 170 }}
              />
              <button
                type="button"
                onClick={() =>
                  requestConfirmation('PUBLICAR_ESTANDAR_POE', {
                    sopCode,
                    sopTitle
                  })
                }
                className="kiz-btn kiz-btn-accent"
              >
                PUBLICAR ESTÁNDAR POE Y FINALIZAR
              </button>
            </div>
          )
        };

      default:
        return {
          actionTitle: 'Sin acción pendiente',
          responsibleRole: '-',
          deadline: '-',
          isReadOnly: true,
          buttonText: 'Cerrar',
          buttonColor: 'var(--kiz-primary)',
          onExecute: onClose
        };
    }
  };

  const nextAction = getNextActionConfig();

  return (
    <div className="kiz-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="workspace-title">
      <div className="kiz-modal" style={{ maxWidth: 1100, maxHeight: '94vh' }}>
        {/* Cabecera */}
        <div className="kiz-modal-header" style={{ borderBottom: '2px solid var(--kiz-border)' }}>
          <div style={{ flex: 1, minWidth: 0, paddingRight: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
              <span style={{
                fontFamily: 'var(--kiz-font-mono)',
                fontWeight: 700,
                fontSize: '0.85rem',
                backgroundColor: 'var(--kiz-surface-muted)',
                color: 'var(--kiz-primary)',
                padding: '0.2rem 0.5rem',
                borderRadius: 'var(--kiz-radius-xs)',
                border: '1px solid var(--kiz-border)'
              }}>
                {initiative.folio}
              </span>

              <span className={`kiz-badge state-${initiative.state}`}>
                <span className="kiz-badge-dot" />
                <span>{initiative.state.replace(/_/g, ' ')}</span>
              </span>

              <span style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                backgroundColor: '#eff6ff',
                color: '#1e40af',
                padding: '0.2rem 0.5rem',
                borderRadius: 'var(--kiz-radius-xs)'
              }}>
                Directriz: {initiative.guideline}
              </span>

              {initiative.isStagnant && (
                <span style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  backgroundColor: '#ea580c',
                  color: '#ffffff',
                  padding: '0.15rem 0.5rem',
                  borderRadius: 'var(--kiz-radius-full)'
                }}>
                  Alerta de Estancamiento (+7 días)
                </span>
              )}
            </div>

            <h1 id="workspace-title" style={{ fontSize: '1.25rem', lineHeight: 1.3, color: 'var(--kiz-text)' }}>
              {initiative.title}
            </h1>

            <div style={{ fontSize: '0.75rem', color: 'var(--kiz-text-subtle)', marginTop: '0.25rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span>{initiative.tenantName} &middot; {initiative.department}</span>
              <span>Proponente: <strong>{initiative.proponentName}</strong></span>
              <span>Mentor: <strong>{initiative.mentorName || 'Sin asignar'}</strong></span>
              <span>Ventana Límite: <strong>{initiative.deadlineDate}</strong></span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="kiz-btn kiz-btn-ghost kiz-btn-sm"
            style={{ fontSize: '1.5rem', padding: '0.25rem 0.6rem' }}
            aria-label="Cerrar Espacio de Trabajo"
          >
            &times;
          </button>
        </div>

        {/* Banners */}
        {errorBanner && (
          <div className="kiz-alert kiz-alert-danger" role="alert" style={{ margin: '0.75rem 1.5rem 0' }}>
            <span style={{ fontWeight: 700 }}>Alerta:</span>
            <div style={{ flex: 1 }}>{errorBanner}</div>
            <button onClick={clearBanners} className="kiz-btn kiz-btn-ghost kiz-btn-sm">&times;</button>
          </div>
        )}

        {successBanner && (
          <div className="kiz-alert kiz-alert-success" role="alert" style={{ margin: '0.75rem 1.5rem 0' }}>
            <span style={{ fontWeight: 700 }}>Éxito:</span>
            <div style={{ flex: 1 }}>{successBanner}</div>
            <button onClick={clearBanners} className="kiz-btn kiz-btn-ghost kiz-btn-sm">&times;</button>
          </div>
        )}

        {/* Tarjeta de Próxima Acción Requerida (RBAC estricto) */}
        <div style={{ padding: '0.75rem 1.5rem 0' }}>
          <div className="kiz-action-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--kiz-accent)', fontWeight: 800 }}>
                  {nextAction.isReadOnly ? 'ESTADO OPERACIONAL ACTUAL (SOLO LECTURA)' : 'PRÓXIMA ACCIÓN OPERACIONAL REQUERIDA'}
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--kiz-text)', marginTop: '0.15rem' }}>
                  {nextAction.actionTitle}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--kiz-text-muted)', marginTop: '0.2rem' }}>
                  Responsable: <strong>{nextAction.responsibleRole}</strong> &middot; Compromiso: <strong>{nextAction.deadline}</strong>
                </div>
              </div>

              <div>
                {nextAction.isMultiAction && nextAction.renderCustom ? (
                  nextAction.renderCustom()
                ) : (
                  <button
                    type="button"
                    onClick={nextAction.onExecute}
                    className="kiz-btn"
                    style={{ backgroundColor: nextAction.buttonColor || 'var(--kiz-primary)', color: '#ffffff', fontWeight: 700 }}
                  >
                    {nextAction.buttonText}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Diálogo de Retroalimentación Obligatoria al Rechazar Idea */}
        {showRejectDialog && (
          <div style={{
            margin: '0.75rem 1.5rem',
            padding: '1rem',
            backgroundColor: '#fef2f2',
            border: '2px solid #dc2626',
            borderRadius: 'var(--kiz-radius)'
          }}>
            <div style={{ fontWeight: 700, color: '#991b1b', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
              Retroalimentación Obligatoria de Rechazo (Mínimo 20 Caracteres)
            </div>
            <p style={{ fontSize: '0.78rem', color: '#7f1d1d', marginBottom: '0.5rem' }}>
              Explica claramente al proponente por qué la iniciativa es rechazada para que quede registrado en Observaciones y en la bitácora.
            </p>
            <textarea
              rows={3}
              className="kiz-textarea"
              placeholder="Ej. La solución propuesta requiere adquirir maquinaria nueva y no cumple el criterio K2 de Cero Inversión..."
              value={rejectJustification}
              onChange={(e) => setRejectJustification(e.target.value)}
              style={{ width: '100%', marginBottom: '0.5rem' }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.72rem', color: rejectJustification.trim().length >= 20 ? 'var(--kiz-success)' : 'var(--kiz-danger)', fontWeight: 600 }}>
                Caracteres: {rejectJustification.trim().length} / 20 requeridos
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowRejectDialog(false)}
                  className="kiz-btn kiz-btn-secondary kiz-btn-sm"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={rejectJustification.trim().length < 20}
                  onClick={() =>
                    requestConfirmation('RECHAZAR_IDEA', {
                      justification: rejectJustification.trim()
                    })
                  }
                  className="kiz-btn kiz-btn-danger kiz-btn-sm"
                >
                  Confirmar Rechazo de Idea
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Diálogo de Devolución / Solicitud de Ajuste (Plan o Evidencia) */}
        {showDevolutionDialog !== 'NONE' && (
          <div style={{
            margin: '0.75rem 1.5rem',
            padding: '1rem',
            backgroundColor: '#fff7ed',
            border: '2px solid #ea580c',
            borderRadius: 'var(--kiz-radius)'
          }}>
            <div style={{ fontWeight: 700, color: '#9a3412', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
              {showDevolutionDialog === 'PLAN'
                ? 'Solicitud de Ajuste al Plan de Implementación (Mínimo 20 Caracteres)'
                : 'Devolución Metodológica de Evidencias (Mínimo 20 Caracteres)'}
            </div>
            <p style={{ fontSize: '0.78rem', color: '#7c2d12', marginBottom: '0.5rem' }}>
              {showDevolutionDialog === 'PLAN'
                ? 'La iniciativa pasará a DEVUELTA_PARA_AJUSTES para que el participante modifique el plan y al remitir la corrección regresará a PENDIENTE_PLAN_IMPLEMENTACION.'
                : 'Las evidencias actuales quedarán congeladas como Versión 1.0 (Devuelta) y la iniciativa transicionará a DEVUELTA_PARA_AJUSTES con retorno a PENDIENTE_RESULTADOS.'}
            </p>
            <textarea
              rows={3}
              className="kiz-textarea"
              placeholder={
                showDevolutionDialog === 'PLAN'
                  ? 'Indica qué tareas, responsables o semanas deben detallarse mejor en el plan de trabajo...'
                  : 'Explica detalladamente qué evidencia o medición falta en las acciones...'
              }
              value={devolutionJustification}
              onChange={(e) => setDevolutionJustification(e.target.value)}
              style={{ width: '100%', marginBottom: '0.5rem' }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.72rem', color: devolutionJustification.trim().length >= 20 ? 'var(--kiz-success)' : 'var(--kiz-danger)', fontWeight: 600 }}>
                Caracteres: {devolutionJustification.trim().length} / 20 requeridos
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowDevolutionDialog('NONE')}
                  className="kiz-btn kiz-btn-secondary kiz-btn-sm"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={devolutionJustification.trim().length < 20}
                  onClick={() =>
                    requestConfirmation(
                      showDevolutionDialog === 'PLAN' ? 'SOLICITAR_AJUSTE_PLAN' : 'DEVOLVER_EVIDENCIA',
                      { justification: devolutionJustification.trim() }
                    )
                  }
                  className="kiz-btn kiz-btn-danger kiz-btn-sm"
                >
                  {showDevolutionDialog === 'PLAN'
                    ? 'Solicitar Ajuste al Plan'
                    : 'Confirmar Devolución y Congelar v1.0'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Diálogo de Evaluación de Resultados K3 por Mentor (Sin 5S, con input obligatorio) */}
        {showEvalK3Dialog && (
          <div style={{
            margin: '0.75rem 1.5rem',
            padding: '1rem',
            backgroundColor: '#f0fdf4',
            border: '2px solid #16a34a',
            borderRadius: 'var(--kiz-radius)'
          }}>
            <div style={{ fontWeight: 700, color: '#166534', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
              Dictamen de Evaluación de Resultados K3 (Obligatorio, Mínimo 20 Caracteres)
            </div>
            <p style={{ fontSize: '0.78rem', color: '#14532d', marginBottom: '0.5rem' }}>
              Registra tus comentarios y validación sobre las evidencias presentadas y el impacto K3 logrado antes de pasar a Por Documentar.
            </p>
            <textarea
              rows={3}
              className="kiz-textarea"
              placeholder="Ej. Se validaron las evidencias por cada acción del plan y se confirma el cumplimiento del ahorro esperado K3..."
              value={evaluationComment}
              onChange={(e) => setEvaluationComment(e.target.value)}
              style={{ width: '100%', marginBottom: '0.5rem' }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.72rem', color: evaluationComment.trim().length >= 20 ? 'var(--kiz-success)' : 'var(--kiz-danger)', fontWeight: 600 }}>
                Caracteres: {evaluationComment.trim().length} / 20 requeridos
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowEvalK3Dialog(false)}
                  className="kiz-btn kiz-btn-secondary kiz-btn-sm"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={evaluationComment.trim().length < 20}
                  onClick={() =>
                    requestConfirmation('APROBAR_EVALUACION_K3', {
                      evaluationComment: evaluationComment.trim()
                    })
                  }
                  className="kiz-btn kiz-btn-success kiz-btn-sm"
                >
                  Aprobar Resultados K3
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 5 Pestañas de Contexto Metodológico */}
        <div style={{ padding: '0.5rem 1.5rem 0' }}>
          <nav className="kiz-tabs" aria-label="Pestañas de Contexto Metodológico" role="tablist">
            {WORKSPACE_TABS.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab.id as any)}
                  className="kiz-tab-btn"
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Contenido de la Pestaña Activa */}
        <div className="kiz-modal-body" style={{ overflowY: 'auto' }}>
          {/* TAB 1: DIAGNÓSTICO Y LÍNEA BASE */}
          {activeTab === 'diagnostic' && (
            <div>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '1rem',
                marginBottom: '1.25rem'
              }}>
                <div className="kiz-card" style={{ borderLeft: '4px solid #ef4444' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#dc2626', marginBottom: '0.35rem' }}>
                    K0 &middot; SITUACIÓN DEFICIENTE (PROBLEMA EN GEMBA)
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--kiz-text)' }}>
                    {initiative.diagnostic.k0_deficient}
                  </p>
                </div>

                <div className="kiz-card" style={{ borderLeft: '4px solid #3b82f6' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#2563eb', marginBottom: '0.35rem' }}>
                    K1 &middot; FUNCIÓN BÁSICA ESENCIAL
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--kiz-text)' }}>
                    {initiative.diagnostic.k1_basic_function}
                  </p>
                </div>

                <div className="kiz-card" style={{ borderLeft: '4px solid #f59e0b' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#d97706', marginBottom: '0.35rem' }}>
                    K2 &middot; PROACTIVIDAD INGENIOSA (CERO INVERSIÓN)
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--kiz-text)' }}>
                    {initiative.diagnostic.k2_proactivity}
                  </p>
                </div>

                <div className="kiz-card" style={{ borderLeft: '4px solid #10b981' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#059669', marginBottom: '0.35rem' }}>
                    K3 &middot; IMPACTO MEDIBLE ESPERADO
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--kiz-text)' }}>
                    {initiative.diagnostic.k3_expected_impact}
                  </p>
                </div>
              </div>

              <div style={{
                backgroundColor: 'var(--kiz-surface-subtle)',
                border: '1px solid var(--kiz-border)',
                borderRadius: 'var(--kiz-radius-lg)',
                padding: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '1rem'
              }}>
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--kiz-text-muted)' }}>
                    VALOR ECONÓMICO ANUALIZADO ESTIMADO (V_E)
                  </div>
                  <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--kiz-primary)', fontFamily: 'var(--kiz-font-mono)' }}>
                    ${initiative.diagnostic.ve_annual_value.toLocaleString()} {initiative.diagnostic.currency} / año
                  </div>
                  <p style={{ fontSize: '0.75rem', color: 'var(--kiz-text-subtle)' }}>
                    Basado en reducción de scrap, eliminación de horas de paro y eficiencia ergonómica.
                  </p>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.35rem 0.75rem',
                    backgroundColor: '#ecfdf5',
                    color: '#065f46',
                    border: '1px solid #a7f3d0',
                    borderRadius: 'var(--kiz-radius-full)',
                    fontSize: '0.78rem',
                    fontWeight: 700
                  }}>
                    <span>Cero Inversión Auditada ($0 Capex)</span>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--kiz-text-subtle)', marginTop: '0.25rem' }}>
                    Retorno de Inversión (ROI): <strong>Infinito (Puro Ingenio)</strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PLAN DE TRABAJO HÍBRIDO (PLANTILLA 6 PASOS + EDICIÓN) */}
          {activeTab === 'plan' && (
            <div>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1rem',
                flexWrap: 'wrap',
                gap: '0.5rem'
              }}>
                <div>
                  <h3 style={{ fontSize: '1rem' }}>Plan de Trabajo Híbrido (6 Pasos Kizukai &le; 8 Semanas)</h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--kiz-text-subtle)' }}>
                    Base estructurada editable: agrega o ajusta acciones y adjunta al menos una evidencia por cada acción.
                  </p>
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--kiz-primary)' }}>
                  Avance: {initiative.progressPercent}% &middot; Evidencias: {initiative.tasks.length - missingEvidenceTasks.length}/{initiative.tasks.length} acciones cubiertas
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginBottom: '1rem' }}>
                {initiative.tasks.map((task) => {
                  const taskEvidences = initiative.evidences.filter(
                    (ev) => ev.status === 'ACTIVA' && ev.taskId === task.id
                  );
                  const isEditing = editingTaskId === task.id;

                  return (
                    <div
                      key={task.id}
                      style={{
                        padding: '0.75rem 1rem',
                        border: '1px solid var(--kiz-border)',
                        borderRadius: 'var(--kiz-radius)',
                        backgroundColor: task.completed ? '#f0fdf4' : '#ffffff'
                      }}
                    >
                      {isEditing ? (
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                          <input
                            type="text"
                            value={editingTaskTitle}
                            onChange={(e) => setEditingTaskTitle(e.target.value)}
                            className="kiz-input"
                            style={{ flex: 1, minWidth: 200 }}
                          />
                          <select
                            value={editingTaskStep}
                            onChange={(e) => setEditingTaskStep(Number(e.target.value) as MethodologicalStep)}
                            className="kiz-select"
                            style={{ width: 120 }}
                          >
                            {[1, 2, 3, 4, 5, 6].map((s) => (
                              <option key={s} value={s}>Paso {s}</option>
                            ))}
                          </select>
                          <select
                            value={editingTaskWeek}
                            onChange={(e) => setEditingTaskWeek(Number(e.target.value))}
                            className="kiz-select"
                            style={{ width: 120 }}
                          >
                            {[1, 2, 3, 4, 5, 6, 7, 8].map((w) => (
                              <option key={w} value={w}>Semana {w}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleSaveEditTask(task.id)}
                            className="kiz-btn kiz-btn-success kiz-btn-sm"
                          >
                            Guardar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingTaskId(null)}
                            className="kiz-btn kiz-btn-secondary kiz-btn-sm"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <div
                            onClick={() => handleToggleTask(task.id)}
                            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', flex: 1, minWidth: 220 }}
                          >
                            <input
                              type="checkbox"
                              checked={task.completed}
                              onChange={() => {}}
                              style={{ width: 18, height: 18, accentColor: 'var(--kiz-success)' }}
                            />
                            <div>
                              <div style={{
                                fontSize: '0.85rem',
                                fontWeight: 600,
                                color: task.completed ? '#166534' : 'var(--kiz-text)',
                                textDecoration: task.completed ? 'line-through' : 'none'
                              }}>
                                {task.title}
                              </div>
                              <div style={{ fontSize: '0.7rem', color: 'var(--kiz-text-subtle)' }}>
                                Paso {task.step} Metodológico &middot; Semana {task.week}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <span style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '0.15rem 0.5rem',
                              borderRadius: 'var(--kiz-radius-full)',
                              backgroundColor: taskEvidences.length > 0 ? '#dcfce7' : '#fef3c7',
                              color: taskEvidences.length > 0 ? '#166534' : '#92400e'
                            }}>
                              {taskEvidences.length > 0
                                ? `Con evidencia (${taskEvidences.length})`
                                : 'Falta evidencia'}
                            </span>

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTaskId(task.id);
                                setActiveTab('evidences');
                              }}
                              className="kiz-btn kiz-btn-secondary kiz-btn-sm"
                              style={{ fontSize: '0.7rem', padding: '0.2rem 0.45rem', minHeight: 28 }}
                            >
                              Adjuntar
                            </button>

                            {canEditPlan && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleStartEditTask(task)}
                                  className="kiz-btn kiz-btn-ghost kiz-btn-sm"
                                  style={{ fontSize: '0.7rem', padding: '0.2rem 0.45rem', minHeight: 28 }}
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTask(task.id)}
                                  className="kiz-btn kiz-btn-ghost kiz-btn-sm"
                                  style={{ fontSize: '0.7rem', padding: '0.2rem 0.45rem', minHeight: 28, color: 'var(--kiz-danger)' }}
                                >
                                  Eliminar
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {canEditPlan && (
                <form
                  onSubmit={handleAddTask}
                  style={{
                    backgroundColor: 'var(--kiz-surface-subtle)',
                    padding: '1rem',
                    borderRadius: 'var(--kiz-radius)',
                    border: '1px dashed var(--kiz-border)'
                  }}
                >
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.5rem', color: 'var(--kiz-primary)' }}>
                    + Agregar Acción al Plan de Trabajo (Semanas 1 a 8)
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      type="text"
                      placeholder="Descripción de la acción operativa..."
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      className="kiz-input"
                      style={{ flex: 1, minWidth: 220 }}
                    />
                    <select
                      value={newTaskStep}
                      onChange={(e) => setNewTaskStep(Number(e.target.value) as MethodologicalStep)}
                      className="kiz-select"
                      style={{ width: 120 }}
                    >
                      {[1, 2, 3, 4, 5, 6].map((s) => (
                        <option key={s} value={s}>Paso {s}</option>
                      ))}
                    </select>
                    <select
                      value={newTaskWeek}
                      onChange={(e) => setNewTaskWeek(Number(e.target.value))}
                      className="kiz-select"
                      style={{ width: 120 }}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((w) => (
                        <option key={w} value={w}>Semana {w}</option>
                      ))}
                    </select>
                    <button type="submit" className="kiz-btn kiz-btn-primary kiz-btn-sm">
                      Agregar Acción
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* TAB 3: BÓVEDA DE EVIDENCIAS (OBLIGATORIA POR ACCIÓN + MULTIMEDIA) */}
          {activeTab === 'evidences' && (
            <div>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '0.75rem',
                flexWrap: 'wrap',
                gap: '0.5rem'
              }}>
                <div>
                  <h3 style={{ fontSize: '1rem' }}>Bóveda de Evidencias Multimedia y Control de Versiones</h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--kiz-text-subtle)' }}>
                    Cada acción del plan requiere al menos una evidencia activa (fotos, videos, PDF o mediciones).
                  </p>
                </div>
                <span style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '0.25rem 0.6rem',
                  borderRadius: 'var(--kiz-radius-full)',
                  backgroundColor: missingEvidenceTasks.length === 0 ? '#dcfce7' : '#fef3c7',
                  color: missingEvidenceTasks.length === 0 ? '#166534' : '#92400e'
                }}>
                  {initiative.tasks.length - missingEvidenceTasks.length} / {initiative.tasks.length} acciones con evidencia
                </span>
              </div>

              {missingEvidenceTasks.length > 0 && (
                <div className="kiz-alert kiz-alert-warning" style={{ marginBottom: '1rem' }}>
                  <div>
                    <strong>Acciones pendientes de evidencia obligatoria ({missingEvidenceTasks.length}):</strong>{' '}
                    {missingEvidenceTasks.map((t) => t.title).join(' · ')}
                  </div>
                </div>
              )}

              {initiative.evidences.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.25rem' }}>
                  {initiative.evidences.map((ev) => {
                    const linkedTask = initiative.tasks.find((t) => t.id === ev.taskId);
                    return (
                      <div
                        key={ev.id}
                        style={{
                          padding: '1rem',
                          borderRadius: 'var(--kiz-radius)',
                          border: '1px solid var(--kiz-border)',
                          backgroundColor: ev.status === 'CONGELADA_DEVUELTA' ? '#fff7ed' : '#ffffff',
                          borderLeft: ev.status === 'CONGELADA_DEVUELTA' ? '4px solid #ea580c' : '4px solid var(--kiz-success)'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                          <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--kiz-text)' }}>
                            {ev.title}
                          </span>
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            {linkedTask && (
                              <span style={{
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                padding: '0.15rem 0.5rem',
                                borderRadius: 'var(--kiz-radius-xs)',
                                backgroundColor: '#eff6ff',
                                color: '#1e40af'
                              }}>
                                Paso {linkedTask.step} &middot; Sem {linkedTask.week}
                              </span>
                            )}
                            <span style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '0.15rem 0.5rem',
                              borderRadius: 'var(--kiz-radius-xs)',
                              backgroundColor: ev.version === 'v2.0' ? '#dcfce7' : '#f1f5f9',
                              color: ev.version === 'v2.0' ? '#14532d' : '#334155'
                            }}>
                              {ev.version}
                            </span>
                            <span style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '0.15rem 0.5rem',
                              borderRadius: 'var(--kiz-radius-xs)',
                              backgroundColor: ev.status === 'CONGELADA_DEVUELTA' ? '#fed7aa' : '#bbf7d0',
                              color: ev.status === 'CONGELADA_DEVUELTA' ? '#9a3412' : '#14532d'
                            }}>
                              {ev.status === 'CONGELADA_DEVUELTA' ? 'CONGELADA (DEVUELTA)' : 'ACTIVA'}
                            </span>
                          </div>
                        </div>

                        {linkedTask && (
                          <div style={{ fontSize: '0.74rem', color: 'var(--kiz-primary)', fontWeight: 600, marginBottom: '0.25rem' }}>
                            Acción del plan: {linkedTask.title}
                          </div>
                        )}

                        <p style={{ fontSize: '0.8rem', color: 'var(--kiz-text-muted)', marginBottom: '0.4rem' }}>
                          {ev.urlOrDescription}
                        </p>
                        <div style={{ fontSize: '0.7rem', color: 'var(--kiz-text-subtle)' }}>
                          Tipo: <strong>{ev.type}</strong> &middot; Subido por: <strong>{ev.uploadedBy}</strong> &middot; Fecha: {ev.uploadedAt.split('T')[0]}
                        </div>

                        <EvidenceMediaPreview evidence={ev} />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="kiz-alert kiz-alert-info">
                  <div>No hay evidencias registradas todavía en esta iniciativa.</div>
                </div>
              )}

              {/* Formulario para Cargar Nueva Evidencia Multimedia por Acción */}
              <form
                onSubmit={handleSaveEvidence}
                style={{
                  backgroundColor: 'var(--kiz-surface-subtle)',
                  padding: '1rem',
                  borderRadius: 'var(--kiz-radius)',
                  border: '1px dashed var(--kiz-border)'
                }}
              >
                <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.6rem', color: 'var(--kiz-primary)' }}>
                  + Adjuntar Evidencia Multimedia por Acción del Plan
                </div>

                {initiative.tasks.length > 0 && (
                  <div style={{ marginBottom: '0.5rem' }}>
                    <label htmlFor="ev-task-select" className="kiz-label">
                      Acción del Plan de Trabajo Asociada *
                    </label>
                    <select
                      id="ev-task-select"
                      value={selectedTaskId}
                      onChange={(e) => setSelectedTaskId(e.target.value)}
                      className="kiz-select"
                      required
                    >
                      {initiative.tasks.map((t) => {
                        const hasEv = initiative.evidences.some(
                          (ev) => ev.status === 'ACTIVA' && ev.taskId === t.id
                        );
                        return (
                          <option key={t.id} value={t.id}>
                            [Paso {t.step} · Sem {t.week}] {t.title} {hasEv ? '(Cubierta)' : '(Falta evidencia)'}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <input
                    type="text"
                    placeholder="Título de la evidencia (ej. Video prueba en estación 4)"
                    value={newEvidenceTitle}
                    onChange={(e) => setNewEvidenceTitle(e.target.value)}
                    className="kiz-input"
                  />
                  <select
                    value={newEvidenceType}
                    onChange={(e: any) => setNewEvidenceType(e.target.value)}
                    className="kiz-select"
                  >
                    <option value="MEDICION_GEMBA">Medición Gemba</option>
                    <option value="FOTO_ANTES">Foto Antes K0</option>
                    <option value="FOTO_DESPUES">Foto Después K3</option>
                    <option value="GRAFICA_CONTROL">Gráfica de Control</option>
                  </select>
                </div>

                <div style={{ marginBottom: '0.5rem' }}>
                  <label htmlFor="ev-media-file" className="kiz-label">
                    Archivo Multimedia (Fotos, Videos, PDF, Excel, Word — máx. 50 MB)
                  </label>
                  <input
                    id="ev-media-file"
                    type="file"
                    accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
                    onChange={(e) => setSelectedMediaFile(e.target.files?.[0] || null)}
                    className="kiz-input"
                    style={{ padding: '0.35rem' }}
                  />
                  {selectedMediaFile && (
                    <span style={{ fontSize: '0.72rem', color: 'var(--kiz-success)', fontWeight: 600 }}>
                      Seleccionado: {selectedMediaFile.name} ({Math.max(1, Math.round(selectedMediaFile.size / 1024))} KB)
                    </span>
                  )}
                </div>

                <textarea
                  rows={2}
                  placeholder="Detalles técnicos, notas de inspección y mediciones..."
                  value={newEvidenceText}
                  onChange={(e) => setNewEvidenceText(e.target.value)}
                  className="kiz-textarea"
                  style={{ marginBottom: '0.5rem' }}
                />

                <button
                  type="submit"
                  disabled={isSavingEvidence}
                  className="kiz-btn kiz-btn-primary kiz-btn-sm"
                >
                  {isSavingEvidence ? 'Guardando archivo...' : 'Guardar Evidencia en Bóveda'}
                </button>
              </form>
            </div>
          )}

          {/* TAB 4: OBSERVACIONES Y RETROALIMENTACIÓN FORMATIVA */}
          {activeTab === 'observations' && (
            <div>
              <div style={{ marginBottom: '1.25rem' }}>
                <h3 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>Hilo de Retroalimentación Formativa y Dictámenes</h3>

                {initiative.feedbackList.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
                    {initiative.feedbackList.map((fb) => {
                      const borderColor =
                        fb.type === 'RECHAZO'
                          ? '#dc2626'
                          : fb.type === 'DEVOLUCION'
                          ? '#ea580c'
                          : fb.type === 'EVALUACION_K3' || fb.type === 'APROBACION'
                          ? '#16a34a'
                          : 'var(--kiz-primary)';
                      const bgColor =
                        fb.type === 'RECHAZO'
                          ? '#fef2f2'
                          : fb.type === 'DEVOLUCION'
                          ? '#fff7ed'
                          : fb.type === 'EVALUACION_K3' || fb.type === 'APROBACION'
                          ? '#f0fdf4'
                          : '#ffffff';

                      return (
                        <div
                          key={fb.id}
                          style={{
                            padding: '0.85rem',
                            borderRadius: 'var(--kiz-radius)',
                            backgroundColor: bgColor,
                            border: '1px solid var(--kiz-border)',
                            borderLeft: `4px solid ${borderColor}`
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '0.25rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <span>
                              <strong>{fb.mentorName}</strong>{' '}
                              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: borderColor }}>
                                ({fb.type})
                              </span>
                            </span>
                            <span style={{ color: 'var(--kiz-text-subtle)' }}>{fb.createdAt.split('T')[0]}</span>
                          </div>
                          <p style={{ fontSize: '0.825rem', color: 'var(--kiz-text)' }}>
                            {fb.comment}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ fontSize: '0.8rem', color: 'var(--kiz-text-subtle)', marginBottom: '1rem' }}>
                    Aún no hay observaciones ni dictámenes registrados.
                  </p>
                )}

                <form onSubmit={handleAddFeedback}>
                  <label htmlFor="mentor-comment" className="kiz-label">
                    Agregar Observación o Recomendación:
                  </label>
                  <textarea
                    id="mentor-comment"
                    rows={2}
                    className="kiz-textarea"
                    placeholder="Escribe una nota u observación para el seguimiento de la iniciativa..."
                    value={feedbackInput}
                    onChange={(e) => setFeedbackInput(e.target.value)}
                    style={{ marginBottom: '0.5rem' }}
                  />
                  <button type="submit" className="kiz-btn kiz-btn-secondary kiz-btn-sm">
                    Enviar Comentario
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 5: BITÁCORA INMUTABLE Y TRAZABILIDAD */}
          {activeTab === 'history' && (
            <div>
              <div style={{ marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1rem' }}>Historial Inmutable de Transiciones (`state_transition_history`)</h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--kiz-text-subtle)' }}>
                  Registro cronológico auditable con usuario, rol, fecha UTC y justificación de cada paso.
                </p>
              </div>

              <div className="kiz-table-container">
                <table className="kiz-table">
                  <thead>
                    <tr>
                      <th>Transición (De &rarr; A)</th>
                      <th>Acción Ejecutada</th>
                      <th>Actor & Rol</th>
                      <th>Fecha / Hora UTC</th>
                      <th>Justificación / Notas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {initiative.transitionHistory.map((tr) => (
                      <tr key={tr.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', fontWeight: 600 }}>
                            <span style={{ color: 'var(--kiz-text-subtle)' }}>{tr.fromState}</span>
                            <span>&rarr;</span>
                            <span style={{ color: 'var(--kiz-primary)' }}>{tr.toState}</span>
                          </div>
                        </td>
                        <td>
                          <code style={{ fontSize: '0.72rem', backgroundColor: 'var(--kiz-surface-muted)', padding: '0.15rem 0.35rem', borderRadius: 3 }}>
                            {tr.action}
                          </code>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.78rem' }}>
                            <strong>{tr.performedBy}</strong>
                            <div style={{ fontSize: '0.68rem', color: 'var(--kiz-text-subtle)' }}>{tr.performedRole}</div>
                          </div>
                        </td>
                        <td style={{ fontSize: '0.75rem', fontFamily: 'var(--kiz-font-mono)' }}>
                          {tr.timestamp.replace('T', ' ').split('.')[0]}
                        </td>
                        <td style={{ fontSize: '0.78rem', color: 'var(--kiz-text-muted)', maxWidth: 280 }}>
                          {tr.justification || 'Sin justificación adicional'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {initiative.sop && (
                <div style={{
                  marginTop: '1.25rem',
                  padding: '1rem',
                  backgroundColor: '#ecfeff',
                  border: '1px solid #a5f3fc',
                  borderRadius: 'var(--kiz-radius)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem'
                }}>
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0891b2' }}>
                      PROCEDIMIENTO OPERATIVO ESTANDARIZADO PUBLICADO (POE)
                    </div>
                    <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#155e75' }}>
                      {initiative.sop.code}: {initiative.sop.title}
                    </div>
                  </div>
                  <a
                    href={initiative.sop.documentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="kiz-btn kiz-btn-primary kiz-btn-sm"
                  >
                    Ver POE Oficial &rarr;
                  </a>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Desktop */}
        <div className="kiz-modal-footer kiz-hide-on-mobile">
          <button onClick={onClose} className="kiz-btn kiz-btn-secondary">
            Cerrar Workspace
          </button>
        </div>

        {/* Barra Fija Inferior en Móvil (solo muestra botones si el rol puede ejecutar acción) */}
        <div className="kiz-sticky-action-bar" aria-label="Acción móvil en zona del pulgar">
          {!nextAction.isReadOnly ? (
            nextAction.isMultiAction && nextAction.renderCustom ? (
              <div style={{ flex: 1, minWidth: 0 }}>
                {nextAction.renderCustom()}
              </div>
            ) : (
              <button
                type="button"
                onClick={nextAction.onExecute}
                className="kiz-btn"
                style={{
                  backgroundColor: nextAction.buttonColor || 'var(--kiz-primary)',
                  color: '#ffffff',
                  fontWeight: 700,
                  flex: 1
                }}
              >
                {nextAction.buttonText}
              </button>
            )
          ) : (
            <div style={{ flex: 1, fontSize: '0.75rem', fontWeight: 600, color: 'var(--kiz-text-muted)' }}>
              {nextActionDescriptor.readOnlyNotice}
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="kiz-btn kiz-btn-secondary kiz-btn-sm"
            style={{ minHeight: 48, padding: '0 0.85rem' }}
            aria-label="Cerrar modal"
          >
            &times;
          </button>
        </div>
      </div>

      {/* Modal de Confirmación Previa */}
      <ConfirmActionModal
        isOpen={Boolean(pendingConfirm)}
        title={pendingConfirm?.title || ''}
        message={pendingConfirm?.message || ''}
        confirmLabel={pendingConfirm?.confirmLabel || 'Confirmar'}
        variant={pendingConfirm?.variant || 'primary'}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          if (!pendingConfirm) return;
          const { action, payload } = pendingConfirm;
          setPendingConfirm(null);
          handleExecuteAction(action, payload);
        }}
      />
    </div>
  );
};
