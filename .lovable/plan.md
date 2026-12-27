# Asignación de horarios

## 1. Alcance y requisito previo

Gestión real: materia → grupo → profesor → bloques → acuerdo → confirmación → calendarios/PDF. No crear demo ni habilitar Lovable Cloud. Ahora solo se prepara el plan: no modificar aplicación, BD ni despliegue.

**No puedo confirmar el esquema desplegado.** src/lib/supabase.ts usa variables; .env.example está vacío. Sin referencia Supabase, conexión PG ni conexiones externas disponibles; .lovable/project.json identifica una plantilla. Los SQL no prueban su aplicación.

**Dato mínimo:** URL pública Supabase o project ref. Después: acceso autorizado de solo lectura o resultados del propietario en SQL Editor. Identificación no garantiza acceso; no pedir secretos por chat.

Comparar BD con schema.sql y 0002–0013: columnas/enums, constraints/FKs/índices, grants, RLS/pg_policies, funciones/EXECUTE, vistas, Realtime e historial de migraciones. Consultar catálogos PostgreSQL y filas reales.

Auditar sin PII: conteos, materias incompletas/duplicadas, horarios inválidos/cruzados, matrículas fuera de grupo, asistencias sin matrícula, fechas y alias de aulas. Verificar careers: BGUDG única, sin IELC; si difiere, detener y acordar conversión sin borrar. Entregar matriz repo/BD/diferencias y mapa de backfill; migración condicionada a esa evidencia.

## 2. Hallazgos del repo

`subjects.code` es único global y acopla profesor/grupo/aula. Schedules, matrícula y asistencia referencian subject_id; sus unicidades no distinguen impartición. Ya existe fin > inicio, no constraints de cruces en el schema revisado. Admin horarios es lectura; upsert_subject sobrescribe por código. Bootstrap/subjectIdByCode y todos los roles/CSV reducen UUID a clave.

RLS documentada: 0008 permite schedules a cualquier autenticado; matrícula/asistencia dependen de subjects.teacher_id; 0010 usa ese join en profiles y protege email/tutor; 0013 autoriza edición al titular. No bastan para propuestas privadas. 0002 usa profiles.auth_user_id; control_escolar falta en el tipo DB Role. Sin periodo académico ni generador PDF instalado. README/seed están parcialmente desactualizados; no ejecutarlos. Mantener recordAttendance como única escritura, con comprobación de filas antes del store.

## 3. Modelo objetivo

```text
careers → subjects (catálogo)
subjects + groups + teachers + academic_periods → teaching_assignments
teaching_assignments → assignment_revisions → schedules
groups + students + academic_periods → group_memberships
teaching_assignments + students → enrollments → attendances
```

- **subjects:** conservar UUID/código/nombre/carrera/semestre; unicidad normalizada `(code,semester,career_id)`. Cambiar unicidad global al cortar consumidores ambiguos. Campos profesor/grupo/aula antiguos permanecen deprecados, no son fuente nueva.
- **academic_periods:** UUID, código/nombre, fechas y zona institucional. Periodo no es semestre curricular; no inventar periodo histórico.
- **teaching_assignments:** UUID estable, materia/grupo/profesor/periodo y revisión oficial. Evitar duplicado activo exacto de esa combinación, nunca por materia. Permitir muchos grupos/profesores; cambiar profesor crea impartición con vigencia, no reescribe historial.
- **assignment_revisions:** asignación, versión, estado, vigencia y actor/fecha de creación/acuerdo/confirmación. Propuesta separada de versión publicada.
- **schedules:** conservar IDs; añadir assignment_id/revision_id y validar consistencia. Bloques pertenecen a revisión de impartición; conservar texto de aula legado y exigir classroom_id al confirmar.
- **classrooms:** UUID/código normalizado único; revisar alias para detectar el mismo recurso.
- **group_memberships:** alumno/grupo/periodo/vigencia; conserva pertenencia histórica al cambiar `students.group_id`. Inicializar solo relaciones verificables.
- **enrollments:** añadir assignment_id, origen/vigencia; único alumno/asignación. Conservar IDs/fechas/subject_id legado; sigue siendo matrícula única, sin tabla paralela.
- **attendances:** añadir assignment_id; único alumno/asignación/fecha y validar inscripción correspondiente. Preservar IDs/fechas/status/autor/horas; una asistencia diaria por impartición, no por bloque.

## 4. Estados y permisos propuestos

| Revisión | Administrativo (admin) | Profesor asignado | Alumno |
|---|---|---|---|
| Borrador | Crear/editar/enviar | No visible | No |
| Pendiente | Retirar/cancelar | Ver y aceptar/rechazar con observación | No |
| Acordada | Confirmar o retirar para corregir | Ver acuerdo | No |
| Confirmada | Proponer sustituta/cancelar con vigencia | Horario oficial | Solo propio |
| Rechazada | Crear borrador corregido | Ver respuesta | No |
| Cancelada | Auditoría | Consultar si corresponde | No horario futuro |

Recomendación: profesor acepta, admin confirma/publica; no confirmar pendiente unilateralmente. Cambiar bloques invalida aceptación. Versión esperada y lock de fila evita aprobar datos distintos. Sustituta no oculta versión oficial hasta confirmarse; vigencia nueva no altera días impartidos. Cancelar no borra matrícula/asistencia.

Secretaria usa admin del perfil Administrativo. Control Escolar conserva lectura oficial, sin escritura/borradores. No crear rol ni cambiar Auth.

## 5. Transacciones, RLS y matrícula

RPCs idempotentes: guardar, enviar, responder, confirmar/cancelar, con auditoría. Autorizar sesión/helpers, no rol de UI. SECURITY DEFINER: search_path fijo, nombres cualificados, EXECUTE restringido y control interno.

Confirmar valida acuerdo/versión, grupo/carrera/semestre, profesor activo, periodo, bloques y cruces; matrícula del grupo y publicación en una transacción. Fallo revierte todo; reintento no duplica. Altas/cambios de grupo usan el sincronizador: cerrar vigencias sin borrar y añadir nuevas. Backfill no inscribe retroactivamente.

Tablas nuevas con grants mínimos/RLS/índices. Admin ve propuestas; profesor propias enviadas; alumno oficiales de su matrícula/grupo. Proteger bloques también y retirar policies permisivas que se suman por OR; vistas invoker y RPC/PDF sin fugas.

Policies de matrícula/asistencia y join profiles pasan a asignación/inscripción. Profesor escribe solo su impartición/alumnos inscritos; registered_by no es bypass. Historial propio persiste tras cancelación, sin ampliar escritura. Preservar email/tutor, Auth y Edge Functions.

## 6. Conflictos y actualización automática

Intervalos `[inicio,fin)`: contiguos válidos; fin <= inicio inválido. Detectar bloques internos repetidos/cruzados y cruces de profesor/grupo/aula con oficiales. Comparar día y ocurrencias reales dentro de vigencias, incluso periodos superpuestos; excluir versión sustituida solo desde vigencia nueva.

Borrador advierte; propuestas no reservan. Confirmación revalida con locks por profesor/grupo/aula en orden determinista; CSV usa las mismas reglas. No validar solo en navegador. Error identifica recurso/materia/grupo/día/horas.

Calendarios leen versión oficial, sin copias; refrescar store tras mutación. Realtime autenticado/acotado con limpieza y refetch al reconectar; si falta, polling visible y al recuperar foco con intervalo explícito. Verificar publicación/RLS; sin canales públicos/globales.

## 7. Migración segura

1. Auditoría real; respaldo/restauración del propietario y ensayo separado autorizado. No repetir schema/seed.
2. Fase aditiva: tablas/columnas nullable, grants/RLS/índices y FKs NOT VALID donde proceda; conservar constraints originales.
3. Backfill idempotente con mapa legado→asignación/revisión/periodo; conservar UUID de subjects y todos los registros. Resolver duplicados sin borrar originales; añadir referencias a horarios/matrículas/asistencias.
4. Ambigüedades intactas en lector legado/reporte. No inferir grupo histórico del actual, profesor solo de registered_by ni periodo ficticio. Horarios antiguos siguen oficiales mediante revisión de origen legado solo con equivalencia validada; documentar conflictos sin eliminarlos.
5. Cliente compatible en prueba: UUID y lector legado; bloquear creación paralela mientras existan consumidores por código. Conciliar conteos/IDs/sumas por estado antes/después.
6. Corte coordinado autorizado: reemplazar unicidades/RPCs/policies, validar FKs, exigir assignment_id nuevo y cerrar API vieja ambigua. NOT NULL global solo sin legado pendiente; columnas deprecadas permanecen.
7. Reversión: antes del corte puede volver cliente anterior; después de imparticiones paralelas no es compatible. Desactivar nuevas escrituras y usar versión compatible/corrección hacia adelante, nunca borrar para simular rollback.

## 8. Pantallas, PDF y archivos afectados

Reutilizar `/admin/horarios`: «Asignación de horarios», filtros periodo/semestre/grupo/profesor/estado, editor multibloque, conflictos/acuerdo/confirmación y horario completo por profesor. Propuestas diferenciadas; profesor responde en calendario; alumno ve solo oficiales.

PDF con `pdf-lib` bajo demanda: texto vectorial, A4 horizontal, encabezados repetidos y tabla multipágina; institución verificada (README dice Preparatoria Regional de Tala), profesor/código, periodo, semestre, materias/códigos, grupos, aulas/días/horas, emisión/páginas. Sin firma/sello inventado; logo local verificado, no capturas DOM ni dependencia remota.

Imprimir con estilos locales/window.print, separado de descargar. Preparar Blob antes del clic final, MIME PDF y URL revocada con demora; abrir/compartir como fallback móvil. No subir horarios a terceros.

**Nuevos:** SQL aditivo/backfill/corte `supabase/0014`–`0016` (números tras auditar); `src/services/{assignmentService,schedulePdfService}.ts`; `src/components/scheduling/{AssignmentEditor,AssignmentList,TeacherTimetable,AgreementPanel}.tsx`; `src/utils/scheduleRules.ts` y tests; `src/hooks/useScheduleSync.ts`.

**Modificar:** `src/types/{db,index}.ts`, `src/lib/dataStore.ts`, servicios bootstrap/admin/teacher/student/control/csv, csvTemplates; rutas admin/horarios/materias; profesor inicio/clases/calendario/grupos/manual/detalle; alumno inicio/calendario/materias/historial/filtro y tests; attendance InteractiveAttendance/cardSession y tests solo identidad; filtros/reportes Control Escolar; `src/App.tsx`; package.json vía gestor para PDF; README/AGENTS/roadmap al implementar.

Detalle por UUID; enlace legado por clave resuelve solo coincidencia única autorizada o exige elegir, nunca la primera. Reutilizar historial por asignación con compatibilidad materia legado. CSV separa catálogo/asignación/bloques y rechaza ambigüedades sin sobrescribir profesores. No cambiar fórmulas/umbrales, cámara/audio ni estilos globales.

## 9. Verificación

Tests unitarios e integración SQL por rol/RLS/grants/concurrencia. Dos grupos/profesores de una materia aislados en calendarios/matrícula/asistencia/historial. Consultas directas no revelan propuestas a alumnos/profesores ajenos. Aceptar no publica; confirmar refresca otras sesiones; fallo/reintento sin publicación ni duplicados.

Probar cruces/contigüidad/vigencias/revisiones/cancelación y grupo sin mover historial. Conciliar IDs/conteos/status y regresión QR/lista/edición/CSV con BD real. PDF descargado legible/completo, impresión/móvil. TypeScript oj/tsgo, lint/build/diff al implementar. Migración y despliegue requieren autorización y resolver el bloqueo.
