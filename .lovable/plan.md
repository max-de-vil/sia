# Asignación de horarios — plan técnico

## 1. Alcance y bloqueo previo

Gestión real en Administrativo: materia → grupo → profesor → bloques → acuerdo → confirmación → calendarios/PDF. No crear demo ni habilitar Lovable Cloud. Ahora solo se prepara el plan: no se modifica aplicación, BD ni despliegue.

**No puedo confirmar el esquema desplegado.** `src/lib/supabase.ts` toma URL/key de variables; solo encontré `.env.example` vacío. No hay referencia Supabase en configuración, conexión PG ni conexiones externas disponibles. `.lovable/project.json` identifica una plantilla, no la BD. Los SQL del repo no prueban su aplicación.

**Dato mínimo necesario:** URL pública del Supabase externo o project ref, sin secretos. Después será necesario acceso autorizado de solo lectura o resultados de consultas del propietario en SQL Editor. Identificación no equivale a acceso; no pedir service role ni contraseña por chat.

Primero comparar esquema real con `schema.sql` y `0002`–`0013`: tablas/columnas/enums, constraints/FKs/índices, grants, RLS efectiva (`pg_class`, `pg_policies`), funciones/EXECUTE, vistas y publicación Realtime; historial de migraciones si existe. Consultar catálogos PostgreSQL y datos reales, no solo documentación.

Auditar conteos y anomalías sin PII: materias duplicadas/incompletas; horarios inválidos/repetidos/cruzados; matrículas fuera de grupo; asistencias sin matrícula; fechas históricas y aulas con alias. Verificar `careers`: la regla es BGUDG única, sin IELC. Si hay otras filas, detener y acordar conversión, sin borrarlas ni ejecutar seed. Entregar matriz «repo/desplegado/diferencia/acción» y mapa de backfill. La migración abajo queda condicionada a esa evidencia.

## 2. Hallazgos verificados en el repo

- `subjects.code` es único global; contiene profesor/grupo/aula. `schedules.subject_id` depende de ese modelo.
- `enrollments` único `(student_id,subject_id)`; `attendances` único `(student_id,subject_id,attendance_date)`. Existe `end_time > start_time`, no restricciones de solapamiento en el schema revisado.
- `admin.horarios.tsx` es lectura. `addSubject` llama a `upsert_subject`, que sobrescribe impartición por código; `addSchedule` inserta por materia.
- Bootstrap reduce UUID a código; `subjectIdByCode` y los tipos/store no distinguen imparticiones. Profesor, alumno, Control Escolar y CSV comparten filtros por clave: adaptar solo horarios dejaría mezclas.
- `recordAttendance` comprueba escritura antes de actualizar store: mantenerlo como único punto de escritura de asistencia.
- SQL documentado: `0008` permite leer schedules a cualquier autenticado; enrollments/attendances dependen de `subjects.teacher_id`; `0010` usa ese join para perfiles de alumnos y protege email/tutor; `0013` autoriza edición al titular. No bastan para propuestas privadas ni imparticiones paralelas.
- `0002` resuelve identidad vía `profiles.auth_user_id`; `0008` agrega `control_escolar`, ausente en `src/types/db.ts` Role. Revisar SQL efectivo: comentarios/README están parcialmente desactualizados.
- No hay periodo académico en el modelo revisado. Exportador actual es CSV/XLSX, sin generador PDF instalado. Seed contiene carreras demo distintas de BGUDG; no ejecutarlo.

## 3. Modelo objetivo

```text
careers → subjects (catálogo)
subjects + groups + teachers + academic_periods → teaching_assignments
teaching_assignments → assignment_revisions → schedules
groups + students + academic_periods → group_memberships
teaching_assignments + students → enrollments → attendances
```

- **subjects:** conservar UUID/código/nombre/carrera/semestre; unicidad normalizada `(code,semester,career_id)`. Sustituir unicidad global al cortar consumidores ambiguos. Profesor/grupo/aula antiguos permanecen deprecados, no son fuente nueva.
- **academic_periods:** UUID, código/nombre, fechas y zona institucional. Periodo escolar no es semestre curricular; no inventar periodo histórico.
- **teaching_assignments:** UUID estable, subject/group/teacher/period y revisión oficial. Evitar duplicado activo exacto de esa combinación, nunca unicidad por materia. Permite muchos grupos/profesores. Cambiar profesor crea otra impartición con vigencia, no reescribe historial.
- **assignment_revisions:** asignación, versión, estado, vigencia efectiva y actor/fecha de creación, acuerdo y confirmación. Propuesta separada de versión oficial.
- **schedules:** conservar IDs; agregar assignment_id y revision_id, validar que coincidan. Bloques pertenecen a revisión de impartición. Conservar día/horas/texto legado; classroom_id obligatorio para confirmar.
- **classrooms:** identidad y código normalizado único; revisar alias existentes para no omitir conflictos por diferencias de escritura.
- **group_memberships:** alumno/grupo/periodo/vigencia; evita que cambiar `students.group_id` reescriba pertenencia histórica. Inicializar solo relaciones verificables.
- **enrollments:** añadir assignment_id, origen/vigencia; único `(student_id,assignment_id)`. Conservar ID/fecha/subject_id legado. Sigue siendo la única matrícula concreta, sin tabla paralela de inscripciones.
- **attendances:** añadir assignment_id; único `(student_id,assignment_id,attendance_date)` y validar matrícula correspondiente. Preservar IDs/fechas/status/registered_by/check_in_time. Una asistencia diaria por impartición, no por bloque; sin recalcular registros.

## 4. Estados y permisos propuestos

| Revisión | Administrativo (admin) | Profesor asignado | Alumno |
|---|---|---|---|
| Borrador | Crear/editar/enviar | No visible | No |
| Pendiente | Retirar/cancelar | Ver, aceptar o rechazar con observación | No |
| Acordada | Confirmar o retirar para corregir | Consultar acuerdo | No |
| Confirmada | Proponer sustituta/cancelar con vigencia | Horario oficial | Solo el propio |
| Rechazada | Crear borrador corregido | Ver respuesta | No |
| Cancelada | Consultar auditoría | Consultar si corresponde | No como horario futuro |

Recomendación: profesor acepta y Administrativo confirma/publica; no confirmar unilateralmente pendiente. Cambiar bloques invalida aceptación. Versión esperada + lock de fila evita aceptar datos desactualizados. Nueva propuesta no oculta versión confirmada anterior; sustitución efectiva no altera días impartidos. Cancelar no borra matrículas/asistencias.

Secretaria usa el rol admin del perfil Administrativo. Control Escolar conserva lectura oficial, no gana escritura ni borradores. No crear roles ni modificar Auth; verificar permisos reales de helpers actuales.

## 5. Confirmación, RLS y matrícula automática

RPCs transaccionales: guardar borrador/bloques, enviar, responder, confirmar y cancelar; idempotentes, con auditoría de transiciones. Validar actor con sesión y helpers reales, no con rol/profesor enviados por UI. SECURITY DEFINER con search_path fijo, nombres cualificados, EXECUTE restringido y autorización interna.

Confirmar valida acuerdo/versión, grupo/carrera/semestre, profesor activo, periodo/vigencia, bloques y cruces; sincroniza matrículas del grupo y publica revisión **en una transacción**. Fallo implica rollback completo y ningún éxito optimista. Insertar matrículas con conflicto seguro; reintentar no duplica. Altas/cambios de pertenencia usan el mismo sincronizador, cierran vigencias anteriores sin borrar y añaden nuevas. Backfill no inscribe retroactivamente a alumnos que no estaban inscritos.

RLS/grants mínimos explícitos e índices en FKs/filtros para todas las tablas nuevas. Admin lee propuestas; profesor solo las propias enviadas; alumno solo versión confirmada autorizada por su pertenencia/matrícula. Aplicar también a schedules: ocultar padre no oculta bloques. Retirar policies permisivas antiguas que se sumarían por OR. Vistas invoker; ninguna vista/RPC/PDF puede filtrar propuestas al alumno.

Reescribir policies de enrollments/attendances y join profesor-alumno de profiles por asignación/matrícula. Profesor escribe únicamente su impartición y alumnos inscritos; no usar registered_by como bypass global. Mantener lectura propia del historial tras terminar/cancelar; no ampliar escritura histórica por cancelación. Preservar protección email/tutor, identidad Auth y Edge Functions actuales.

## 6. Solapamientos y calendarios

Intervalos `[inicio,fin)`: bloques contiguos válidos; fin <= inicio inválido. Detectar bloques internos duplicados/cruzados y cruces de profesor, grupo o aula con horarios oficiales. Comparar día y ocurrencias reales dentro de vigencias, incluso periodos superpuestos. Excluir versión sustituida solo desde la vigencia nueva.

Borrador muestra advertencias; pendiente/acordada no reserva recursos. Confirmación revalida y bloquea conflicto. Locks transaccionales por profesor/grupo/aula, en orden determinista, serializan confirmaciones concurrentes; todos los caminos, incluido CSV, usan estas reglas. No basta consultar antes de insertar en navegador. Devolver recurso/materia/grupo/día/horas del conflicto.

Calendarios leen la misma versión oficial, sin copiar horarios. Refrescar store tras mutación confirmada. Realtime autenticado acotado a cambios autorizados de asignaciones/matrículas dispara refetch; limpiar suscripciones y refrescar al reconectar. Si no está disponible, polling moderado en pestaña visible y al recuperar foco, con intervalo explícito. Verificar publicación/RLS antes de habilitar; sin canales públicos ni suscripción global indiscriminada.

## 7. Migración no destructiva

1. Auditoría real; respaldo/restauración del propietario y ensayo en entorno separado autorizado. No repetir schema ni seed.
2. Migración aditiva: tablas/columnas nullable, grants/RLS/índices; FKs NOT VALID donde proceda. Mantener constraints originales hasta cortar clientes viejos.
3. Backfill idempotente con mapa legado→asignación/revisión/periodo. Conservar UUID de subjects; resolver catálogo duplicado sin borrar originales. Añadir referencias a schedules/enrollments/attendances sin cambiar registros originales.
4. Ambigüedades quedan intactas en lector legado y reporte administrativo. No deducir grupo histórico del grupo actual ni profesor solo de registered_by. No inventar periodo para cumplir NOT NULL. Horarios antiguos siguen oficiales mediante revisión confirmada de origen legado solo con equivalencia validada; documentar conflictos preexistentes sin borrarlos.
5. Frontend compatible en prueba: UUID de catálogo/asignación y lectura legado. Bloquear creación paralela mientras haya consumidores por código. Conciliar conteos, IDs y sumas por estado antes/después.
6. Corte coordinado autorizado: reemplazar unicidades antiguas, RPCs y policies; validar FKs, exigir assignment_id en escrituras nuevas, cerrar API vieja ambigua. NOT NULL global solo sin legado pendiente. Conservar columnas deprecadas.
7. Reversión: antes del corte puede volver cliente anterior. Tras imparticiones paralelas ya no es compatible; desactivar nuevas escrituras y restaurar versión compatible/corrección hacia adelante. Nunca borrar datos para simular rollback.

## 8. Interfaz, PDF y archivos

Reutilizar `/admin/horarios` como **Asignación de horarios**: filtros periodo/semestre/grupo/profesor/estado, listado, editor multibloque, conflictos, acuerdo y confirmación. Horario completo por profesor con propuestas diferenciadas. Profesor recibe acuerdos en calendario; alumno solo horario oficial.

PDF: `pdf-lib` bajo demanda, texto vectorial, A4 horizontal, encabezados repetidos y tabla completa multipágina. Institución verificada (README dice Preparatoria Regional de Tala), profesor/código, periodo, semestre por materia, código/nombre, grupo, aula, día/horas, emisión y páginas. No inventar firma/sello. Logo local verificado; no depender de captura DOM/colores CSS/imagen remota.

Impresión local con `window.print()`, sin menú/recortes; separada de descargar PDF. Preparar Blob antes del clic final, MIME PDF, URL revocada con demora; abrir/compartir como fallback móvil. No subir horarios a terceros.

**Nuevos:** SQL aditivo/backfill/corte en `supabase/0014`–`0016` (números según auditoría); `src/services/{assignmentService,schedulePdfService}.ts`; `src/components/scheduling/{AssignmentEditor,AssignmentList,TeacherTimetable,AgreementPanel}.tsx`; `src/utils/scheduleRules.ts` y tests; `src/hooks/useScheduleSync.ts`.

**Modificar:** tipos DB/UI, dataStore, bootstrap; servicios admin/teacher/student/control/csv; csvTemplates; rutas admin/horarios/materias; profesor inicio/clases/calendario/grupos/manual/detalle; alumno inicio/calendario/materias/historial y filtro/tests; componentes attendance InteractiveAttendance/cardSession y tests solo para identidad; filtros/reportes Control Escolar; `src/App.tsx`; package.json vía gestor para PDF; README/AGENTS/roadmap al implementar.

Detalle por UUID de asignación; enlace antiguo por clave resuelve solo coincidencia única autorizada o pide elegir, nunca la primera. Reutilizar historial con filtro por asignación y compatibilidad materia legado. CSV separa catálogo/asignación/bloques y rechaza ambigüedades sin sobrescribir profesor. No cambiar fórmulas/umbrales, cámara/audio ni estilos globales.

## 9. Verificación y entrega

- Pruebas unitarias de horarios/identidad; integración SQL por rol, grants/RLS y dos confirmaciones concurrentes.
- Misma materia en dos grupos/profesores: calendario, alumnos, escritura e historial aislados; ninguna propuesta visible por consultas directas del alumno/profesor ajeno.
- Aceptar no publica; confirmar actualiza sesiones abiertas; fallo no publica/duplica; reintento idempotente.
- Contiguidad/cruces/vigencias/revisiones/cancelaciones y cambio de grupo sin mover asistencia histórica.
- Conciliación íntegra de datos y regresión QR/lista/edición/CSV; mocks no sustituyen pruebas reales.
- Descarga PDF ejercitada en navegador, archivo no vacío, todas las filas/páginas legibles; impresión y fallback móvil.
- TypeScript con oj/tsgo, lint y build al implementar; revisión de diff. Sin ejecutar migración ni desplegar hasta autorización y resolución del bloqueo.
