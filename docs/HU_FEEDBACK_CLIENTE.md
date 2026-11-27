# Historias de Usuario, Especificaciones y Criterios de Aceptación — Feedback de Cliente (Noviembre 2026)

Este documento traduce la retroalimentación operativa de los perfiles **Juan Pérez (`PARTICIPANT`, ORG-A)**, **Carlos Mendoza (`MENTOR`, ORG-A)** y observaciones generales de la plataforma **Kizukai Project Hub** en historias de usuario formales, reglas de negocio y criterios de aceptación verificables (Gherkin).

---

## Decisiones de Negocio Acordadas

| ID | Tema | Definición Acordada |
| :--- | :--- | :--- |
| **D1** | Plan de Trabajo | **Modelo Híbrido:** Se precarga la plantilla estructurada de 6 pasos Kizukai como guía base y el participante puede agregar, editar o eliminar acciones dentro del límite de 8 semanas (56 días) antes de la validación del mentor. |
| **D2** | Aprobación/Rechazo Inicial (`POR_APROBAR`) | **Configurable por Organización:** Por defecto exclusivo de `COORDINATOR` (y `CONSULTANT`), con parámetro por empresa `allowMentorInitialApproval` para habilitar también a `MENTOR` si la empresa cliente lo solicita. `PARTICIPANT` nunca tiene acceso. |
| **D3** | Documentación Final (`POR_DOCUMENTAR`) | **Responsabilidad del Coordinador:** `COORDINATOR` (y `CONSULTANT`) revisa y publica el POE desde una pestaña dedicada **"Por documentar"** en su bandeja de pendientes; `PARTICIPANT` y `MENTOR` mantienen visibilidad en solo lectura para seguimiento. |

---

## Épica 1: Control de Acceso RBAC y Gobierno de Transiciones

### HU-CF-01 — Restricción total de evaluación y aprobación para Participantes
- **Como** Participante (`PARTICIPANT`)
- **Quiero** visualizar el estado y responsable actual de mis iniciativas sin tener acceso a controles de aprobación, rechazo, asignación o evaluación
- **Para** garantizar la segregación de funciones en todas las fases del flujo Kaizen.

**Criterios de Aceptación:**
1. **Dado** que un `PARTICIPANT` abre una iniciativa en `POR_APROBAR`, `PENDIENTE_ASIGNACION_MENTOR`, `PENDIENTE_PLAN_IMPLEMENTACION`, `POR_EVALUAR` o `POR_DOCUMENTAR`, **cuando** se renderiza la tarjeta de próxima acción y la barra móvil inferior, **entonces** no debe mostrarse ningún botón de aprobación, rechazo, asignación de mentor, validación de plan, evaluación K3 ni publicación de POE; en su lugar se muestra en modo solo lectura quién es el rol responsable.
2. **Dado** un intento directo en `StorageService.transitionInitiative` ejecutado por `PARTICIPANT` para acciones restringidas (`APROBAR_FILTRO_TECNICO`, `RECHAZAR_IDEA`, `ASIGNAR_MENTOR`, `VALIDAR_PLAN`, `SOLICITAR_AJUSTE_PLAN`, `DEVOLVER_EVIDENCIA`, `APROBAR_EVALUACION_K3`, `PUBLICAR_ESTANDAR_POE`), **cuando** se evalúa la transición, **entonces** es rechazada con error de autorización RBAC (`403`).

### HU-CF-02 — Aislamiento de bandeja del Mentor a iniciativas bajo su cargo
- **Como** Mentor (`MENTOR`)
- **Quiero** ver en mi bandeja por rol únicamente las iniciativas asignadas a mí (`mentorId === currentUser.id`)
- **Para** evitar confusión o intervención sobre proyectos asignados a otros mentores.

**Criterios de Aceptación:**
1. **Dado** que Carlos Mendoza (`MENTOR`, `ORG-A`) accede a `RoleQueues`, **cuando** existen iniciativas en `ORG-A` asignadas a otro mentor (ej. Roberto Sánchez), **entonces** dichas iniciativas no aparecen en sus pestañas ni en sus contadores.
2. **Dado** un mentor intentando validar o evaluar una iniciativa asignada a otro mentor, **cuando** invoca `transitionInitiative`, **entonces** la operación es rechazada por autorización de mentoría asignada.

### HU-CF-03 — Aprobación/rechazo inicial configurable por empresa (`allowMentorInitialApproval`)
- **Como** Administrador / Coordinador
- **Quiero** controlar si los Mentores pueden aprobar o rechazar ideas iniciales en `POR_APROBAR` mediante una política de empresa
- **Para** adaptar el flujo a la gobernanza de cada cliente.

**Criterios de Aceptación:**
1. **Dado** una empresa con `allowMentorInitialApproval = false` (por defecto), **cuando** un `MENTOR` abre una iniciativa en `POR_APROBAR`, **entonces** la ve en solo lectura y `StorageService` rechaza su intento de aprobar/rechazar.
2. **Dado** una empresa con `allowMentorInitialApproval = true`, **cuando** un `MENTOR` de la misma organización abre una iniciativa en `POR_APROBAR`, **entonces** puede aprobar o rechazar (con retroalimentación obligatoria) y las propuestas `POR_APROBAR` aparecen en su bandeja.

---

## Épica 2: Corrección de Flujo, Retroalimentación, Evaluación sin 5S y Confirmaciones

### HU-CF-04 — Corrección del retorno en ajustes de Plan de Implementación
- **Como** Mentor y Participante
- **Quiero** que al solicitar ajustes en `PENDIENTE_PLAN_IMPLEMENTACION` y remitir la corrección, la iniciativa regrese a `PENDIENTE_PLAN_IMPLEMENTACION`
- **Para** evitar saltos erróneos a `PENDIENTE_RESULTADOS` y pérdida de visibilidad en bandejas.

**Criterios de Aceptación:**
1. **Dado** una iniciativa en `PENDIENTE_PLAN_IMPLEMENTACION`, **cuando** el mentor solicita ajuste con justificación $\ge 20$ caracteres (`SOLICITAR_AJUSTE_PLAN`), **entonces** la iniciativa pasa a `DEVUELTA_PARA_AJUSTES` con `returnTargetStateId = 'PENDIENTE_PLAN_IMPLEMENTACION'` y aparece en **Observaciones** del participante y en **En Seguimiento** del mentor.
2. **Dado** la iniciativa en `DEVUELTA_PARA_AJUSTES` con target `PENDIENTE_PLAN_IMPLEMENTACION`, **cuando** el participante remite la corrección (`REMITIR_CORRECCION`), **entonces** transita exactamente a `PENDIENTE_PLAN_IMPLEMENTACION` (nunca a `PENDIENTE_RESULTADOS`) manteniendo `mentorId` y `mentorName`, y reaparece en **Entregables por Revisar** del mentor y **Pendientes de Revisión** del participante.

### HU-CF-05 — Retroalimentación obligatoria al rechazar una idea
- **Como** evaluador autorizado en `POR_APROBAR`
- **Quiero** ingresar obligatoriamente una retroalimentación detallada al rechazar una idea
- **Para** que el participante comprenda los motivos técnicos o metodológicos del rechazo.

**Criterios de Aceptación:**
1. **Dado** una iniciativa en `POR_APROBAR`, **cuando** se selecciona "Rechazar Idea", **entonces** se solicita un comentario obligatorio de al menos 20 caracteres antes de habilitar la confirmación.
2. **Dado** un intento de ejecutar `RECHAZAR_IDEA` sin justificación o con menos de 20 caracteres, **entonces** `StorageService` rechaza la transición.
3. **Dado** un rechazo válido, **entonces** la justificación se almacena en `feedbackList` (`type: 'RECHAZO'`) y en `transitionHistory`.

### HU-CF-06 — Evaluación de resultados K3 con input del Mentor y eliminación de Auditoría 5S
- **Como** Mentor
- **Quiero** evaluar los resultados K3 ingresando mi dictamen/comentarios de evaluación sin requisitos de auditoría 5S
- **Para** agilizar la validación de resultados con retroalimentación real del mentor.

**Criterios de Aceptación:**
1. **Dado** una iniciativa en `POR_EVALUAR`, **cuando** el mentor abre la acción de evaluación, **entonces** no se muestra ni exige ningún checklist ni firma 5S, y en su lugar se exige un dictamen/comentario de evaluación del mentor ($\ge 20$ caracteres).
2. **Dado** una evaluación K3 aprobada sin `checklist5s`, **cuando** el mentor confirma con su comentario de evaluación, **entonces** transita a `POR_DOCUMENTAR` y el dictamen queda registrado en `feedbackList` (`type: 'EVALUACION_K3'`) y `transitionHistory`.
3. **Dado** la bandeja y perfil móvil del Mentor, **entonces** no existen pestañas ni referencias a "Auditoría 5S".

### HU-CF-07 — Mensajes de confirmación antes de ejecutar acciones críticas
- **Como** usuario de cualquier rol
- **Quiero** recibir un diálogo de confirmación claro antes de ejecutar cualquier transición de estado
- **Para** prevenir aprobaciones, rechazos o envíos accidentales.

**Criterios de Aceptación:**
1. **Dado** un botón de acción operacional en `WorkspaceModal` (desktop o barra móvil), **cuando** el usuario hace clic, **entonces** se despliega un diálogo modal con pregunta específica (ej. *"¿Seguro de que quiere aprobar esta propuesta?"*) y botones *Cancelar* y *Confirmar*.
2. **Dado** que el usuario cancela el diálogo, **entonces** no se modifica el estado de la iniciativa ni se genera registro en la bitácora.

---

## Épica 3: Bandejas por Rol y Visibilidad de Estados

### HU-CF-08 — Bandeja del Participante con propuestas pendientes de revisión y ciclo completo
- **Como** Participante
- **Quiero** visualizar mis propuestas enviadas en revisión (`POR_APROBAR`, `PENDIENTE_ASIGNACION_MENTOR`, `PENDIENTE_PLAN_IMPLEMENTACION`, `PENDIENTE_RESULTADOS`, `POR_EVALUAR`, `POR_DOCUMENTAR`) y mis rechazadas
- **Para** dar seguimiento continuo sin que desaparezcan de mi bandeja.

**Criterios de Aceptación:**
1. **Dado** que Juan Pérez envía una nueva idea (`POR_APROBAR`), **cuando** consulta `RoleQueues`, **entonces** aparece en la pestaña **"Pendientes de Revisión"**.
2. **Dado** una iniciativa en `POR_DOCUMENTAR`, **entonces** permanece visible en la bandeja del participante (en **"Pendientes de Revisión"**) y en la del mentor (en **"En Seguimiento"**) en modo solo lectura.

### HU-CF-09 — Pestaña de Finalizadas para Mentor y pestaña Por Documentar para Coordinador
- **Como** Mentor y Coordinador
- **Quiero** tener pestañas dedicadas para `Finalizadas` (Mentor, solo a su cargo) y `Por documentar` (Coordinador)
- **Para** consultar proyectos cerrados y atender oportunamente la publicación de estándares POE.

**Criterios de Aceptación:**
1. **Dado** Carlos Mendoza (`MENTOR`), **cuando** abre su bandeja, **entonces** existe la pestaña **"Finalizadas"** mostrando exclusivamente las iniciativas `FINALIZADA` con `mentorId === currentUser.id`.
2. **Dado** Ana Sofía Garza (`COORDINATOR`), **cuando** abre su bandeja, **entonces** existe la pestaña dedicada **"Por documentar"** en sus colas pendientes (no oculta únicamente dentro de "Grupo 2026") listando todas las iniciativas en estado `POR_DOCUMENTAR` de su empresa.

---

## Épica 4: Plan de Trabajo Híbrido y Evidencias Multimedia por Acción

### HU-CF-10 — Plan de trabajo híbrido editable dentro de 8 semanas
- **Como** Participante
- **Quiero** partir de la plantilla estructurada de 6 pasos Kizukai y poder agregar, editar o eliminar acciones (semanas 1 a 8)
- **Para** adaptar el plan de trabajo a la realidad operativa de mi mejora.

**Criterios de Aceptación:**
1. **Dado** una iniciativa nueva o en etapa de planificación/implementación, **cuando** el participante abre "Plan de trabajo", **entonces** visualiza las acciones precargadas de los 6 pasos y puede agregar/editar/eliminar acciones respetando el rango de semanas `1..8`.
2. **Dado** un intento de registrar una acción con semana `> 8` o `< 1`, **entonces** el dominio rechaza la operación (`MaxImplementationWindowExceededException`).

### HU-CF-11 — Evidencia obligatoria por cada acción del plan + soporte multimedia
- **Como** Participante
- **Quiero** adjuntar al menos una evidencia (incluyendo imágenes, videos o documentos) asociada a cada acción del plan de trabajo
- **Para** respaldar completamente cada actividad ejecutada antes de pasar a resultados/evaluación.

**Criterios de Aceptación:**
1. **Dado** el formulario de carga de evidencias, **cuando** el participante registra una evidencia, **entonces** debe seleccionar la acción del plan (`taskId`) a la que corresponde y puede adjuntar archivos multimedia (`image/*`, `video/*`, `.pdf`, documentos) almacenados en `MediaStorageService` (IndexedDB) con previsualización en la bóveda.
2. **Dado** una iniciativa en `EN_IMPLEMENTACION` con al menos una acción del plan sin evidencia `ACTIVA` vinculada (`ev.taskId === task.id && ev.status === 'ACTIVA'`), **cuando** el participante intenta ejecutar `NOTIFICAR_TERMINO_OBRA`, **entonces** el sistema bloquea la transición e indica qué acciones faltan por documentar.
3. **Dado** que todas las acciones del plan tienen al menos una evidencia activa vinculada, **cuando** se ejecuta `NOTIFICAR_TERMINO_OBRA`, **entonces** la transición a `PENDIENTE_RESULTADOS` procede exitosamente.
