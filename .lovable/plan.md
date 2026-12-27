# Asignación de horarios

## 1. Alcance y requisito previo

Gestión real de asignación/acuerdo/publicación/calendarios/PDF. Solo plan; sin demo, cambios de app/BD, Cloud ni despliegue.

**Esquema desplegado no confirmado:** src/lib/supabase.ts usa variables, .env.example vacío. Sin referencia Supabase/conexión PG/conector; .lovable/project.json es plantilla. SQL no prueba aplicación.

**Dato necesario:** URL Supabase/project ref; luego acceso de lectura o resultados del SQL Editor del propietario. No secretos por chat.

Comparar BD con schema.sql y 0002–0013: columnas/enums, constraints/FKs/índices, grants, RLS/pg_policies, funciones/EXECUTE, vistas, Realtime e historial de migraciones. Consultar catálogos PostgreSQL y filas reales.

Auditar sin PII: conteos, materias incompletas/duplicadas, horarios inválidos/cruzados, matrículas fuera de grupo, asistencias sin matrícula, fechas y alias de aulas. Verificar careers: BGUDG única, sin IELC; si difiere, detener y acordar conversión sin borrar. Entregar diferencias y mapa de backfill; migración condicionada.

## 2. Hallazgos del repo

`subjects.code` es único global y acopla profesor/grupo/aula. Schedules, matrícula y asistencia referencian subject_id; sus unicidades no distinguen impartición. Ya existe fin > inicio, no constraints de cruces en el schema revisado. Admin horarios es lectura; upsert_subject sobrescribe por código. Bootstrap/subjectIdByCode y todos los roles/CSV reducen UUID a clave.

RLS documentada: 0008 permite schedules a cualquier autenticado; matrícula/asistencia dependen de subjects.teacher_id; 0010 usa ese join en profiles y protege email/tutor; 0013 autoriza edición al titular. No bastan para propuestas privadas. 0002 usa profiles.auth_user_id; control_escolar falta en el tipo DB Role. Sin periodo ni PDF instalado; README/seed desactualizados, no ejecutar seed. Mantener recordAttendance como única escritura, con comprobación de filas antes del store.

## 3. Modelo objetivo

```text
careers → subjects (catálogo)
subjects + groups + teachers + academic_periods → teaching_assignments
teaching_assignments → assignment_revisions → schedules
groups + students + academic_periods → group_memberships
teaching_assignments + students → enrollments → attendances
```

- **subjects:** conservar UUID/código/nombre/carrera/semestre; unicidad normalizada código/semestre/carrera al cortar clientes ambiguos. Profesor/grupo/aula antiguos deprecados, no fuente nueva.
- **academic_periods:** UUID/código/nombre/fechas/zona; periodo distinto de semestre, sin inventar historia.
- **teaching_assignments:** UUID, materia/grupo/profesor/periodo/revisión oficial. Evitar duplicado activo exacto; permitir muchos grupos/profesores. Reasignar profesor crea impartición con vigencia, no reescribe historia.
- **assignment_revisions:** versión/estado/vigencia y actor/fecha de creación/acuerdo/confirmación; propuesta separada de oficial.
- **schedules:** conservar IDs; assignment_id/revision_id consistentes. Bloques de revisión, aula legado y classroom_id obligatorio al confirmar.
- **classrooms:** UUID/código normalizado único, alias revisados.
- **group_memberships:** alumno/grupo/periodo/vigencia; conserva historia al cambiar students.group_id, inicializar solo lo verificable.
- **enrollments:** assignment_id/origen/vigencia; único alumno/asignación. Preservar ID/fecha/subject_id legado; única matrícula concreta.
- **attendances:** assignment_id; único alumno/asignación/fecha y matrícula validada. Preservar ID/fecha/status/autor/horas. Una asistencia diaria por impartición, no bloque.

## 4. Estados y permisos propuestos

| Revisión | Administrativo (admin) | Profesor asignado | Alumno |
|---|---|---|---|
| Borrador | Crear/editar/enviar | No visible | No |
| Pendiente | Retirar/cancelar | Ver y aceptar/rechazar con observación | No |
| Acordada | Confirmar o retirar para corregir | Ver acuerdo | No |
| Confirmada | Proponer sustituta/cancelar con vigencia | Horario oficial | Solo propio |
| Rechazada | Crear borrador corregido | Ver respuesta | No |
| Cancelada | Auditoría | Consultar si corresponde | No horario futuro |

Profesor acepta; admin confirma/publica, no unilateralmente pendiente. Editar invalida acuerdo; versión esperada/lock evita aprobación obsoleta. Sustituta mantiene oficial hasta confirmarse, sin cambiar días impartidos. Cancelar no borra matrícula/asistencia.

Secretaria usa admin; Control Escolar solo lectura oficial. Sin nuevos roles ni cambios Auth.

## 5. Transacciones, RLS y matrícula

RPCs idempotentes: guardar, enviar, responder, confirmar/cancelar, con auditoría. Autorizar sesión/helpers, no rol de UI. SECURITY DEFINER: search_path fijo, nombres cualificados, EXECUTE restringido y control interno.

Confirmar valida acuerdo/versión, grupo/carrera/semestre, profesor activo, periodo, bloques y cruces; matrícula del grupo y publicación en una transacción. Fallo revierte todo; reintento no duplica. Altas/cambios de grupo usan el sincronizador: cerrar vigencias sin borrar y añadir nuevas. Backfill no inscribe retroactivamente.

Tablas: grants mínimos/RLS/índices. Admin ve propuestas; profesor propias enviadas; alumno oficiales de su matrícula/grupo. Proteger bloques también y retirar policies permisivas que se suman por OR; vistas invoker y RPC/PDF sin fugas.

Policies de matrícula/asistencia y join profiles pasan a asignación/inscripción. Profesor escribe solo su impartición/alumnos inscritos; registered_by no es bypass. Historial propio persiste tras cancelación, sin ampliar escritura. Preservar email/tutor, Auth y Edge Functions.

## 6. Conflictos y actualización automática

Intervalos `[inicio,fin)`: contiguos válidos; fin <= inicio inválido. Detectar cruces internos y de profesor/grupo/aula oficiales por día y ocurrencias reales de vigencias/periodos superpuestos. Excluir sustituida desde vigencia nueva.

Borrador advierte; propuestas no reservan. Confirmación revalida con locks por profesor/grupo/aula en orden determinista; CSV usa las mismas reglas. Error identifica recurso/materia/grupo/día/horas.

Calendarios leen versión oficial, sin copias; refrescar store tras mutación. Realtime autenticado/acotado con limpieza y refetch al reconectar; si falta, polling visible y al recuperar foco con intervalo definido; verificar RLS, sin canales públicos.

## 7. Migración segura

1. Auditoría, respaldo/restauración del propietario y ensayo separado autorizado; no repetir schema/seed.
2. Aditiva: tablas/columnas nullable, grants/RLS/índices, FKs NOT VALID donde proceda; constraints originales intactos.
3. Backfill idempotente con mapa legado→asignación/revisión/periodo. Conservar UUID y registros; duplicados sin borrado, añadir referencias.
4. Ambigüedades intactas en lector legado/reporte. No inferir grupo histórico del actual, profesor solo de registered_by ni periodo ficticio. Horarios antiguos oficiales mediante revisión legado solo con equivalencia validada; conflictos documentados, no borrados.
5. Cliente compatible en prueba: UUID/lector legado; bloquear paralelismo hasta retirar consumidores por código. Conciliar IDs/conteos/status.
6. Corte autorizado: sustituir unicidades/RPCs/policies, validar FKs, assignment_id obligatorio nuevo, cerrar API ambigua. NOT NULL global solo sin legado pendiente; conservar columnas deprecadas.
7. Antes del corte puede volver cliente anterior; después del paralelismo no es compatible. Desactivar escrituras y usar versión compatible/corrección hacia adelante, nunca borrar para revertir.

## 8. Pantallas, PDF y archivos afectados

Reutilizar /admin/horarios: Asignación de horarios; filtros periodo/semestre/grupo/profesor/estado, editor, conflictos/acuerdo/publicación y horario completo por profesor. Profesor responde en calendario; alumno solo oficiales.

PDF con pdf-lib bajo demanda: vectorial/A4 horizontal, encabezados/tabla multipágina. Institución verificada (README: Preparatoria Regional de Tala), profesor/código/periodo/semestre, materias/grupos/aulas/días/horas, emisión/páginas. Logo local; sin firmas inventadas, capturas DOM ni dependencia remota.

Imprimir separado con window.print/estilos locales. Blob listo antes del clic, MIME PDF/URL revocada con demora; abrir/compartir móvil. Sin subir datos.

**Nuevos:** supabase/0014–0016 aditiva/backfill/corte (numeración tras auditar); src/services/{assignmentService,schedulePdfService}.ts; src/components/scheduling/{AssignmentEditor,AssignmentList,TeacherTimetable,AgreementPanel}.tsx; src/utils/scheduleRules.ts y tests; src/hooks/useScheduleSync.ts.

**Modificar:** `src/types/{db,index}.ts`, `src/lib/dataStore.ts`, servicios bootstrap/admin/teacher/student/control/csv, csvTemplates; rutas admin/horarios/materias; profesor inicio/clases/calendario/grupos/manual/detalle; alumno inicio/calendario/materias/historial/filtro y tests; attendance InteractiveAttendance/cardSession y tests solo identidad; filtros/reportes Control Escolar; `src/App.tsx`; package.json vía gestor para PDF; README/AGENTS/roadmap al implementar.

Detalle UUID; clave legado solo única autorizada o selección, nunca primera. Historial existente por asignación y materia legado. CSV separa catálogo/asignación/bloques y rechaza ambigüedades. Sin cambios de fórmulas/umbrales, cámara/audio/estilos globales.

## 9. Verificación

Tests unitarios e integración SQL por rol/RLS/grants/concurrencia. Dos grupos/profesores de una materia aislados en calendarios/matrícula/asistencia/historial. Consultas directas no revelan propuestas a alumnos/profesores ajenos. Aceptar no publica; confirmar refresca otras sesiones; fallo/reintento sin publicación ni duplicados.

Probar cruces/contigüidad/vigencias/revisiones/cancelación y grupo sin mover historial. Conciliar IDs/conteos/status y regresión QR/lista/edición/CSV con BD real. PDF descargado legible/completo, impresión/móvil. TypeScript oj/tsgo, lint/build/diff al implementar. Migración y despliegue requieren autorización y resolver el bloqueo.

## Actualización tras implementación autorizada

Código y migración 0014 preparados en main sin commit/push ni aplicación. El propietario identificó Supabase ovausgmfnoalkwwhrevt; no se consultó live. Periodos/aulas permanecen pendientes. Se eligió polling visible de 30 s sin cambios Realtime y no crear group_memberships sin historia verificable. Pruebas, archivos y limitaciones en docs/asignacion-horarios.md. Revisión/commit y aplicación SQL requieren autorizaciones separadas; no desplegar aún.

## Incorporación del catálogo BGUDG sin CRN
Preparar 0014 con subjects.code nullable, identidad por UUID y unicidad de nombre normalizado/carrera/semestre para CRN NULL. 0015 importa únicamente los 53 registros transcritos por el propietario; TAEV queda en semestres 3–6. No crea carreras ni imparticiones. Importador fijo idempotente, solo admin, sin upsert_subject ni actualizaciones de filas existentes. Aborta ante coincidencias ambiguas con códigos o impartición.
Antes de aplicación: comparar catálogo/constraints/funciones live con preflight de solo lectura, revisar diff y respaldo, completar pruebas y obtener autorización separada. Nunca revertir con DELETE ni volver al lector antiguo incompatible con NULL. Fuente PDF no disponible: validar transcripción antes de aplicar. Estado y recuperación en docs/catalogo-bgudg.md.
