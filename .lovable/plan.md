# Asignación de horarios — plan técnico

## 1. Alcance y requisito previo

Crear gestión real en Administrativo: catálogo → grupo → profesor → bloques → acuerdo → confirmación → calendarios y PDF. No crear una demo ni una base nueva. Este documento no autoriza ejecutar SQL ni desplegar; la aplicación y la BD no se modifican en esta etapa.

**Bloqueo:** no pude identificar ni consultar el Supabase externo. `src/lib/supabase.ts` usa `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`; solo encontré `.env.example` vacío. `.lovable/project.json` identifica una plantilla, no la BD; no hay configuración Supabase con referencia de proyecto, conexión PG ni conexiones externas disponibles. Los SQL del repo no prueban qué está aplicado.

Dato mínimo requerido: URL pública del proyecto Supabase o su project ref, sin claves privadas. Identificarlo no garantiza acceso: después se necesitará acceso de solo lectura autorizado o resultados de consultas ejecutadas por el propietario en su SQL Editor. Nunca pedir service role ni contraseña por chat.

### Auditoría obligatoria antes de cerrar la migración

Comparar el entorno identificado con `schema.sql` y `0002`–`0013`: columnas, enums, FKs, índices, restricciones, grants por tabla/columna, RLS habilitada/forzada, `pg_policies`, funciones y sus definiciones/permisos, vistas y publicaciones Realtime. Consultar `information_schema`, `pg_constraint`, `pg_indexes`, `pg_class`, `pg_proc`, `pg_policies` y, si existe, registro de migraciones. No asumir que numeración equivale a aplicación.

Consultar conteos y anomalías, sin exportar PII: catálogo duplicado por código/carrera/semestre; materias sin profesor/grupo; horarios repetidos, inválidos o solapados; inscripciones fuera de grupo; asistencias sin inscripción; cambios de profesor detectables; fechas históricas y recursos/aulas inconsistentes. Verificar filas reales de `careers`: debe quedar BGUDG según la regla del usuario, sin insertar IELC ni ejecutar seed. Si aparecen otras carreras, detener y acordar mapeo; no borrarlas automáticamente.

Entregar matriz «repo / desplegado / diferencia / acción» y mapa de conversión de registros. Sin esta evidencia, la migración descrita abajo es un diseño condicionado, no SQL listo para producción.

## 2. Hallazgos confirmados en el repositorio

- `subjects`: `code` único global; contiene `teacher_id`, `group_id`, `classroom`. No es catálogo desacoplado.
- `schedules.subject_id`; `enrollments` único `(student_id,subject_id)`; `attendances` único `(student_id,subject_id,attendance_date)`. `end_time > start_time` ya existe; no hay restricciones de solapamiento en el schema revisado.
- `admin.horarios.tsx` es una tabla de lectura. `adminService.addSubject` llama a `upsert_subject`, que hace conflicto por código y sobrescribe grupo/profesor; `addSchedule` inserta por materia.
- `bootstrap.ts` precarga tablas y reduce UUID a código; `idMaps.subjectIdByCode` pierde distinción cuando un código deja de ser globalmente único. El store tampoco conserva identidad de impartición.
- Profesor: clases, calendario, inicio, grupos, edición e historial usan clave. Alumno: materias, calendario, inicio e historial también. Control Escolar y CSV comparten esa suposición: deben adaptarse, no solo la pantalla nueva.
- `recordAttendance` confirma filas escritas antes de actualizar store. Debe seguir siendo el único punto de escritura del pase de lista.
- RLS documentada: horarios legibles por cualquier autenticado (`0008`); asistencia y matrícula dependen del profesor en `subjects`; perfiles de alumnos usan ese mismo join (`0010`). Estas reglas no bastan para ocultar propuestas ni aislar imparticiones.
- `0002` resuelve identidad vía `profiles.auth_user_id`; `0008` agrega `control_escolar`, ausente en el tipo DB `Role`. `0010` protege email/tutores; `0013` permite editar al titular de materia. Revisar SQL efectivo, no comentarios antiguos contradictorios.
- Exportación actual: CSV/XLSX, sin generador PDF instalado. README y seed incluyen información histórica/demo distinta de la restricción BGUDG; no son evidencia de datos desplegados.

## 3. Modelo objetivo

```text
careers → subjects (catálogo)
academic_periods + subjects + groups + teachers → teaching_assignments
teaching_assignments → assignment_revisions → schedules
academic_periods + groups + students → group_memberships
teaching_assignments + students → enrollments → attendances
```

- **`subjects` existente:** conservar UUID, código, nombre, carrera y semestre. Unicidad normalizada `(code,semester,career_id)`, no por profesor/grupo. Sustituir unicidad global solo al retirar consumidores ambiguos. Conservar columnas antiguas como legado de solo lectura, sin usarlas como fuente nueva.
- **`academic_periods`:** UUID, código único, nombre, fechas inicio/fin y zona institucional. Separar periodo escolar de semestre curricular. No inventar periodo histórico ni fechas a partir de la fecha actual.
- **`teaching_assignments`:** UUID estable, materia, grupo, profesor, periodo, revisión confirmada vigente y trazabilidad de creación. Permitir una materia con muchos grupos/profesores; no imponer unicidad por materia o código. Evitar duplicado activo exacto materia/grupo/profesor/periodo. Una reasignación de profesor crea nueva impartición con vigencia, no reescribe su historial.
- **`assignment_revisions`:** UUID, asignación, número de versión, estado, vigencia efectiva, creador, respuesta del profesor y quién/cuándo confirma. Las propuestas no reemplazan una versión ya publicada.
- **`schedules`:** preservar tabla e IDs; agregar `assignment_id` y `revision_id`. Los bloques pertenecen a la revisión de esa impartición; validar que ambas referencias coincidan. Día, inicio/fin y `classroom_id` obligatorio para confirmar. Mantener texto de aula legado.
- **`classrooms`:** UUID, código normalizado único y nombre; evita tratar «A-101» y «a-101» como aulas diferentes. Cargar desde aulas existentes después de revisar alias, no inventar equivalencias.
- **`group_memberships`:** alumno/grupo/periodo y vigencia; preserva pertenencia histórica cuando cambia `students.group_id`. Inicializar solo pertenencias verificables.
- **`enrollments`:** agregar `assignment_id`, origen y vigencia; único `(student_id,assignment_id)`. Conservar IDs, fecha y referencia anterior. Fuente única de matrícula concreta; no otra tabla paralela de inscripciones.
- **`attendances`:** agregar `assignment_id`; único `(student_id,assignment_id,attendance_date)`. FK/validación de inscripción correspondiente. Conservar todos los IDs, fechas, estados, autor original y horas; nunca recalcularlos durante conversión. Una asistencia diaria por impartición, no por bloque.

## 4. Estados y permisos propuestos

| Estado de revisión | Administrativo (`admin`) | Profesor asignado | Visible al alumno |
|---|---|---|---|
| Borrador | Crear/editar/enviar | No visible | No |
| Pendiente | Retirar a borrador/cancelar | Consultar; aceptar o rechazar con observación | No |
| Acordada | Confirmar o retirar para corregir | Consultar acuerdo | No |
| Confirmada | Proponer nueva revisión o cancelar con vigencia | Consultar horario oficial | Sí, si pertenece al grupo/inscripción |
| Rechazada | Corregir en nueva versión de borrador | Consultar respuesta | No |
| Cancelada | Consultar auditoría, sin borrado | Consultar si le corresponde | No como horario futuro |

Recomendación: el profesor acepta el acuerdo y Administrativo confirma/publica. No confirmar unilateralmente una revisión pendiente. Cualquier cambio de bloques invalida la aceptación. Usar versión esperada y bloqueo de fila para evitar aprobar datos distintos a los leídos.

Una modificación mantiene la versión confirmada anterior hasta confirmar la sustituta; su vigencia no altera días ya impartidos. Cancelar no borra matrícula/asistencias ni cambia porcentajes. Control Escolar conserva lectura institucional oficial, sin adquirir escritura ni acceso a borradores. No crear otro rol ni cambiar Auth.

## 5. Confirmación, matrícula y seguridad

RPCs nuevas: guardar borrador completo, enviar, responder, confirmar y cancelar; cada operación transaccional, idempotente y auditada. Autorizar con identidad autenticada y helpers efectivos; nunca confiar en `role`, profesor o autor enviados por el cliente. `SECURITY DEFINER` con search_path fijo, nombres cualificados y EXECUTE solo para authenticated con verificación interna.

Confirmar valida acuerdo/versiones, grupo/carrera/semestre, profesor activo, periodo/vigencia, bloques y conflictos; sincroniza matrículas del grupo y cambia la referencia publicada en la misma transacción. Si algo falla, no publica ni actualiza store. Insertar matrícula con conflicto seguro; no duplicar al reintentar. Altas/cambios de pertenencia usan el mismo sincronizador: cerrar vigencia anterior sin borrar y añadir las nuevas. No inscribir automáticamente durante backfill a alumnos históricamente no inscritos.

RLS y grants mínimos explícitos en cada tabla nueva; índices en FKs y filtros. Administrativo lee propuestas; profesor solo las suyas enviadas; alumno solo confirmadas y autorizadas por su matrícula/pertenencia vigente. RLS también en bloques: ocultar la asignación no basta si `schedules` permite SELECT amplio. Retirar policies permisivas antiguas que se sumarían por OR. Vistas con permisos del invocador; ninguna vista/RPC/exportación puede filtrar borradores a alumnos.

Actualizar policies de enrollments, attendances y perfiles profesor-alumno por asignación e inscripción; mantener acceso propio al historial incluso si la impartición terminó. No conservar `registered_by` como permiso global que salte aislamiento. Profesor escribe solo su impartición y alumnos inscritos; admin mantiene permisos vigentes. Preservar protección de email/tutores, helpers Auth y Edge Functions de autenticación.

## 6. Solapamientos y actualización automática

Usar intervalos `[inicio,fin)`: 08–09 y 09–10 son contiguos válidos. Prohibir fin <= inicio, bloques repetidos/internamente cruzados y cruces de profesor, grupo o aula con horarios oficiales. Comparar día y ocurrencias reales dentro de vigencias/periodos, incluso entre periodos que se crucen. Ignorar la versión sustituida solo desde la fecha efectiva nueva.

Borradores muestran advertencias; envío/acuerdo no reserva recurso. Confirmación vuelve a comprobar todo y bloquea si hay conflicto. Serializar escrituras por locks transaccionales de profesor/grupo/aula adquiridos en orden determinista; todos los caminos, incluido CSV, usan la misma validación. No depender de consultar-antes-de-insertar en el navegador. Devolver conflicto útil: recurso, materia/grupo, día y horas.

Los calendarios leen la misma revisión confirmada, no copias. Mutación exitosa refresca store; suscripción Realtime autenticada a cambios autorizados de asignaciones/matrículas dispara refetch acotado. Si el proyecto no permite Realtime, polling moderado en pestaña visible y refresco al recuperar foco, explicitando el intervalo. Refetch al reconectar para eventos perdidos. No habilitar Realtime global indiscriminado ni agregar canales públicos. Confirmación entre sesiones debe probarse.

## 7. Migración segura, en fases

1. Auditoría real, respaldo/restauración bajo control del propietario y ensayo en entorno separado autorizado. No ejecutar seed ni repetir schema base.
2. Migración aditiva: tablas, columnas inicialmente nullable, FKs `NOT VALID` donde proceda, grants/RLS e índices. Mantener constraints y columnas originales mientras no haya múltiples imparticiones.
3. Backfill idempotente mediante mapa legado→asignación/periodo/revisión. Mantener UUID de subjects; resolver duplicados de catálogo sin borrar originales. Asignación por relación antigua verificable; mover horarios/matrículas/asistencias añadiendo referencias. No inferir profesor histórico solo de `registered_by` ni grupo histórico solo del grupo actual.
4. Registros ambiguos permanecen intactos en lectura de legado y se listan para resolución administrativa; no asignar un periodo ficticio, profesor o grupo para cumplir NOT NULL. Horarios oficiales existentes se conservan mediante revisión confirmada de origen legado solo cuando la equivalencia es validada; conflictos previos se documentan, nunca se eliminan silenciosamente.
5. Publicar código compatible en entorno de prueba: UUID de catálogo/asignación y lector de legado. Hasta finalizar conversión, no habilitar creación paralela ni escrituras ambiguas. Validar conteos, IDs y sumas por estado antes/después.
6. Corte coordinado autorizado: reemplazar unicidades antiguas y RPCs/policies por asignación; validar FKs, exigir referencias en nuevas escrituras y bloquear API vieja ambigua. NOT NULL global solo cuando no quede legado pendiente. Campos antiguos se mantienen deprecados, no se eliminan.
7. Reversión: antes del corte se puede volver al frontend anterior. Después de crear imparticiones paralelas, ese frontend ya no es compatible: desactivar nuevas escrituras y usar versión compatible/rollback hacia adelante, no borrar datos ni prometer rollback destructivo.

## 8. Pantallas y PDF

Reutilizar `/admin/horarios`, renombrada «Asignación de horarios»: filtros de periodo/semestre/grupo/profesor/estado, listado, editor multibloque, revisión de conflictos, acuerdo y confirmación. Consulta semanal completa por profesor, con propuestas diferenciadas de horario oficial. Profesor recibe bandeja de acuerdos en su calendario; alumno ve únicamente versión oficial.

PDF desde datos oficiales: generador cliente `pdf-lib` cargado bajo demanda, texto vectorial, páginas A4 horizontales, encabezados repetidos y tabla completa sin recortes. Incluir institución, profesor/código, periodo, semestre por materia, código/nombre, grupo, aula, día/horas, emisión y páginas. Usar datos institucionales verificados: README dice Preparatoria Regional de Tala; no inventar otro encabezado, firma o sello.

Impresión aparte con estilos locales y `window.print()`; imprimir no sustituye «Descargar PDF». Preparar Blob antes del clic final, MIME PDF, enlace temporal revocado con demora; ofrecer abrir/compartir en móvil cuando corresponda. Logo fuente local verificada y conversión SVG si necesaria; no depender de capturas DOM, colores CSS o imágenes remotas que fallen. Sin subir horarios ni datos a servicios externos.

## 9. Archivos afectados

**Nuevos, después de auditar:** `supabase/0014_assignment_model.sql`, `0015_assignment_backfill.sql`, `0016_assignment_cutover.sql` (numeración final según entorno); `src/services/assignmentService.ts`, `schedulePdfService.ts`; `src/components/scheduling/{AssignmentEditor,AssignmentList,TeacherTimetable,AgreementPanel}.tsx`; `src/utils/scheduleRules.ts` y pruebas; `src/hooks/useScheduleSync.ts`.

**Existentes:** `src/types/{db,index}.ts`, `src/lib/dataStore.ts`, `src/services/{bootstrap,adminService,teacherService,studentService,controlService,csvService}.ts`, `src/utils/csvTemplates.ts`; `src/routes/admin.{ts,horarios.tsx,materias.tsx}`; profesor `{index,clases,calendario,grupos,manual,clase.$clave}.tsx`; alumno `{index,calendario,materias,historial}.tsx`, `alumno.historialFilter.ts` y pruebas; `src/components/attendance/{InteractiveAttendance,cardSession}.tsx/ts` y pruebas, solo identidad; vistas Control Escolar y filtros/reportes que identifican materia/grupo; `src/App.tsx` para detalle por UUID y compatibilidad de enlaces; `package.json` vía gestor para PDF; README, AGENTS y roadmap al implementar.

Ruta nueva de detalle por asignación estable; enlaces antiguos por clave solo resuelven si hay una única opción autorizada; de otro modo seleccionan impartición, nunca «la primera». Historial existente acepta asignación y conserva filtro legado por materia. CSV separa catálogo/asignaciones/bloques y rechaza filas ambiguas sin sobrescribir profesores. No tocar estilos globales, cámara, audio ni cálculos/umbrales: cambia identidad y selección de registros, no fórmulas.

## 10. Criterios de aceptación

- Misma materia con dos grupos y profesores: calendarios, alumnos, asistencia e historial aislados; datos originales intactos.
- Borrador/pendiente/acordada inaccesibles al alumno por UI y consultas directas; profesor ajeno tampoco accede.
- Aceptar no publica; confirmar refresca sesiones abiertas. Fallo transaccional no publica ni duplica matrícula.
- Cruces de profesor/grupo/aula, bloques internos, horarios contiguos, fechas y dos confirmaciones concurrentes probados en BD.
- Revisión futura conserva horario previo e historial; cambios de grupo no trasladan asistencia antigua; repetir confirmación es idempotente.
- Tests unitarios de reglas/identidad, integración SQL con sesiones por rol, regresión QR/lista/edición/CSV y conciliación de conteos. Nada se da por comprobado con mocks únicamente.
- Descarga real PDF en navegador: archivo no vacío, legible, con todas las filas/páginas; impresión sin menú ni recortes y fallback móvil.
- TypeScript (`oj typecheck`/`tsgo`), lint y build al implementar; revisión de diff y pruebas de aislamiento. Sin deploy hasta autorización.
