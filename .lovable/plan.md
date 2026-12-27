# Asignación de horarios

## 1. Alcance y requisito previo

Gestión real: materia → grupo → profesor → bloques → acuerdo → confirmación → calendarios/PDF. No crear demo ni habilitar Lovable Cloud. Ahora solo se prepara el plan: no modificar aplicación, BD ni despliegue.

**No puedo confirmar el esquema desplegado.** `src/lib/supabase.ts` usa variables; solo encontré `.env.example` vacío. No hay referencia Supabase en configuración, conexión PG ni conexiones externas disponibles. `.lovable/project.json` identifica una plantilla, no la BD. Los SQL no prueban su aplicación.

**Dato mínimo requerido:** URL pública del Supabase externo o project ref, sin secretos. Después será necesario acceso autorizado de solo lectura o resultados del propietario en SQL Editor; identificarlo no garantiza acceso. No pedir service role ni contraseña por chat.

Auditar primero esquema efectivo contra `schema.sql` y `0002`–`0013`: columnas/enums, constraints/FKs/índices, grants, RLS habilitada y `pg_policies`, funciones/EXECUTE, vistas, publicación Realtime e historial de migraciones si existe. Consultar catálogos PostgreSQL y filas reales.

Auditar conteos y anomalías sin PII: materias duplicadas/incompletas, horarios inválidos/repetidos/cruzados, matrículas fuera de grupo, asistencias sin matrícula, fechas históricas y alias de aulas. Verificar `careers`: BGUDG única, sin IELC. Si hay otras filas, detener y acordar conversión sin borrarlas ni ejecutar seed. Entregar matriz «repo/desplegado/diferencia/acción» y mapa de backfill. La migración propuesta queda condicionada a esa evidencia.

## 2. Hallazgos confirmados en el repo

- `subjects.code` único global y profesor/grupo/aula acoplados; `schedules.subject_id` depende del catálogo.
- Unicidades actuales: matrícula `(student_id,subject_id)` y asistencia `(student_id,subject_id,attendance_date)`. Existe fin > inicio, no constraints de solapamiento en el schema revisado.
- `admin.horarios.tsx` es lectura. `addSubject` llama a `upsert_subject`, que sobrescribe impartición por código; `addSchedule` inserta por materia.
- Bootstrap reduce UUID a código; `subjectIdByCode`, tipos/store, profesor, alumno, Control Escolar y CSV no distinguen imparticiones.
- Mantener `recordAttendance` como única escritura de asistencia y su comprobación de filas antes de actualizar store.
- RLS documentada: `0008` permite schedules a cualquier autenticado; matrículas/asistencias dependen de `subjects.teacher_id`; `0010` usa ese join para perfiles de alumnos y protege email/tutor; `0013` autoriza edición al titular. No bastan para propuestas privadas ni imparticiones paralelas.
- `0002` resuelve identidad vía `profiles.auth_user_id`; `0008` agrega control_escolar, ausente en el tipo DB Role. Verificar SQL efectivo: README/comentarios están parcialmente desactualizados.
- Sin periodo académico en el modelo revisado; exportación CSV/XLSX sin generador PDF instalado. Seed contiene carreras demo distintas de BGUDG; no ejecutarlo.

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

RPCs idempotentes para guardar borrador/bloques, enviar, responder, confirmar y cancelar, con auditoría de transiciones. Autorizar con sesión/helpers reales, no rol o profesor de UI. SECURITY DEFINER con search_path fijo, nombres cualificados y EXECUTE restringido con autorización interna.

Confirmar valida acuerdo/versión, grupo/carrera/semestre, profesor activo, periodo/vigencia, bloques y conflictos; sincroniza matrículas del grupo y publica revisión **en una transacción**. Fallo revierte todo. Reintentar no duplica matrícula. Altas/cambios de pertenencia usan el mismo sincronizador: cerrar vigencias anteriores sin borrar y añadir nuevas. Backfill no inscribe retroactivamente a quien no estaba inscrito.

Grants mínimos, RLS e índices FKs/filtros en cada tabla nueva. Admin lee propuestas; profesor solo propias enviadas; alumno solo versión oficial autorizada por matrícula/pertenencia. Aplicar también a bloques: ocultar padre no oculta schedules. Retirar policies permisivas antiguas que se suman por OR; vistas invoker y RPC/PDF sin fugas.

Policies de matrículas/asistencias y join profesor-alumno de profiles pasan a asignación/inscripción. Profesor escribe solo su impartición y alumnos inscritos; registered_by no es bypass global. Mantener historial propio tras terminar/cancelar, sin ampliar escritura histórica. Preservar protección email/tutor, helpers Auth y Edge Functions actuales.

## 6. Conflictos y actualización automática

Intervalos `[inicio,fin)`: contiguos válidos; fin <= inicio inválido. Detectar bloques internos repetidos/cruzados y cruces de profesor/grupo/aula con oficiales. Comparar día y ocurrencias reales dentro de vigencias, incluso periodos superpuestos; excluir versión sustituida solo desde vigencia nueva.

Borrador advierte; pendiente/acordada no reserva recursos. Confirmación revalida y bloquea conflictos. Locks transaccionales por profesor/grupo/aula en orden determinista evitan dos confirmaciones concurrentes; CSV usa las mismas reglas. No basta consultar antes de insertar desde navegador. Informar recurso/materia/grupo/día/horas en conflicto.

Calendarios leen la misma versión oficial, sin copias. Refrescar store tras mutación. Realtime autenticado/acotado dispara refetch; limpiar suscripciones y refrescar al reconectar. Si no está disponible: polling moderado visible y al recuperar foco, con intervalo explícito. Auditar publicación/RLS antes; sin canales públicos ni suscripciones globales.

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

Tests unitarios de horarios/identidad e integración SQL por rol/grants/RLS/concurrencia. Probar misma materia en dos grupos/profesores: calendarios, alumnos, escritura e historial aislados; ninguna propuesta visible por consultas directas de alumno/profesor ajeno. Aceptar no publica; confirmar actualiza sesiones abiertas; fallo/reintento no publica ni duplica.

Probar contigüidad/cruces/vigencias/revisiones/cancelación y cambios de grupo sin mover asistencia antigua. Conciliar datos y regresión QR/lista/edición/CSV: mocks no sustituyen BD real. Descargar PDF en navegador y verificar archivo legible con todas las páginas; impresión/fallback móvil. TypeScript con oj/tsgo, lint, build y diff al implementar. Sin ejecutar migración ni desplegar hasta autorización y resolución del bloqueo.
