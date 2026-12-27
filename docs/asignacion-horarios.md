# Asignación de horarios — operación y verificación

## Estado

Migración `0014_schedule_assignments` aplicada en Supabase `ovausgmfnoalkwwhrevt` después de un ensayo transaccional con `ROLLBACK`. Pull Request #6 integrado en `main`; despliegue de producción en curso al actualizar esta documentación.

Verificación posterior a la migración: 1 carrera BGUDG, 1 grupo, 51 materias, 2 horarios, 22 alumnos, 72 profesores, 44 inscripciones y 364 asistencias. El backfill creó 2 asignaciones y 2 revisiones, y vinculó los 44 registros de inscripción y 364 asistencias existentes sin insertar ni eliminar filas históricas.

Las dos imparticiones legacy son 223961 (lunes 10:00–12:00, B-08) y 228977 (viernes 08:00–10:00, B-9). Se conserva la diferencia entre `subjects.classroom = D-10` y `schedules.classroom = B-9` para 228977. Las asignaciones legacy están marcadas `legacy_unverified`; no se les inventaron periodos ni aulas.

**Pendiente de configuración operativa:** Secretaría debe registrar el periodo académico real (clave, nombre, fecha inicial y final) y las aulas autorizadas desde el panel antes de crear nuevas imparticiones. No se inventaron fechas ni un catálogo de aulas.


## Operación pendiente

1. Secretaría debe registrar el periodo académico vigente con sus fechas institucionales reales.
2. Secretaría debe capturar el catálogo de aulas autorizado. No se han inventado nombres ni se han convertido aulas legacy automáticamente.
3. Editar las dos imparticiones legacy para completar periodo y aula solo después de verificar los datos con Secretaría. Los horarios existentes se conservan mientras tanto.
4. Probar con una cuenta administrativa que se pueda crear un borrador, detectar cruces, confirmar y ver el horario publicado desde las cuentas de profesor y alumno.


## Modelo y conversión

0014 es transaccional e idempotente: periodos, aulas, imparticiones, revisiones, eventos y marca privada de backfill; referencias nullable en horarios, matrículas y asistencias. Cambia las restricciones de unicidad documentadas a catálogo compuesto y matrícula/asistencia por impartición. No elimina filas del catálogo ni datos históricos, ni renombra carreras.

Backfill conserva IDs y campos originales. Solo las materias que ya tienen bloques en `schedules` se relacionan con asignaciones `legacy_unverified`; el catálogo sin impartición no genera asignaciones. No se inventan periodos ni aulas. La revisión legacy `confirmed` significa «horario ya existente preservado», no nueva publicación; solo se cambian referencias. Ningún alumno nuevo se inscribe durante backfill. `subjects.classroom` y `schedules.classroom` se mantienen distintos, incluida Análisis de Fourier. Aula confirmada nueva debe elegirse explícitamente en cada bloque.

No se introduce `group_memberships` ahora: no hay periodos/matrículas históricos verificables para poblarla. La inscripción por asignación conserva el grupo y profesor históricos; cambiar `students.group_id` no mueve asistencias. El alumno mantiene acceso a su historial, pero horarios actuales requieren pertenecer al grupo correspondiente. El sincronizador añade matrícula para alumnos activos al confirmar y al dar alta/cambiar grupo; no elimina las anteriores.

Periodo/grupo/profesor no se cambian en una impartición verificada; reasignación crea otra impartición. Se conserva `subject_id` para compatibilidad; las escrituras nuevas requieren `assignment_id`. El antiguo `upsert_subject` no se reutiliza: importación de catálogo usa `save_catalog_subject` y rechaza columnas de impartición. CSV de horarios antiguo queda bloqueado tras instalar 0014 y explica usar el editor; no publica por una ruta alternativa.

## Flujo

Borrador → confirmada. Secretaría captura y valida presencialmente la asignación; al confirmar desde administración se publica automáticamente. Profesor y alumno solo consultan. Las revisiones posteriores son exclusivas de administración y quedan auditadas. Revisión oficial anterior continúa mientras hay propuesta; al confirmar sustituta se cierra su vigencia anterior sin cambiar asistencia. Cancelar no borra historia. Eventos guardan actor/fecha/acción, revisiones conservan envío/respuesta/confirmación.

Los RPC verifican actor, versión y estado. Confirmación revalida grupo/carrera/semestre, profesor activo, periodo, vigencia no retroactiva y bloques. Locks por profesor/grupo/aula en orden determinista serializan concurrencia. Intervalos [inicio,fin), cruces entre periodos/vigencias y comparación de aula legacy por texto se validan en BD. No se normaliza el texto del legado.

## Lectura y sincronización

Bootstrap conserva UUID de catálogo/asignación y lector previo cuando faltan tablas. `clave_materia` es una referencia compatible (UUID de impartición después de 0014), `catalog_code` es el código mostrado. Se preservan las fórmulas; filtros de todos los roles usan referencia, no nombre/código de presentación. Enlace viejo ambiguo exige elegir desde Mis materias. No se usa «primera coincidencia».

Calendarios seleccionan revisiones oficiales por vigencia. RLS protege bloques además de asignaciones/revisiones y conserva historial propio. Control Escolar sigue lectura, no edición. Auth, secrets, variables, Edge Functions y usuarios no se modifican.

Actualización: polling de 30 segundos en páginas de horarios visibles y refresco al recuperar foco, además de actualización tras guardar. No se modifica publicación Realtime. Un fallo de polling conserva el último estado; botón Actualizar muestra el error. La prueba simulada verificó refetch al recuperar foco, pero no demuestra sincronización entre usuarios reales.

## PDF

`pdf-lib` se carga bajo demanda. PDF vectorial A4 horizontal con escuela y Universidad de Guadalajara, profesor/código, materias/códigos, grupos, semestre, periodos/vigencias, día/hora/aula, emisión y páginas. Tabla más detalle completo para nombres largos. Branding textual existente: Preparatoria Regional de Tala; no se creó ni sustituyó logo ni se inventaron firmas/sellos. PDF se prepara antes de descargar; también Abrir PDF e impresión separada. Datos permanecen en navegador.

## Pruebas realizadas

- Migración 0014 ensayada en la base live dentro de una transacción terminada en `ROLLBACK`; el ensayo no dejó cambios.
- Migración 0014 aplicada mediante el flujo de migraciones de Supabase.
- Verificación posterior de conteos: 1 carrera, 1 grupo, 51 materias, 2 horarios, 22 alumnos, 72 profesores, 44 inscripciones y 364 asistencias.
- Verificación del backfill: 2 asignaciones y 2 revisiones; 44 inscripciones y 364 asistencias vinculadas a las asignaciones históricas. No se insertaron ni eliminaron filas de esas tablas.
- Vercel Preview y build de producción ejecutaron `vite build` correctamente. Vite reporta advertencia de bundle mayor a 500 kB.
- No se ha podido ejecutar una prueba autenticada de extremo a extremo con las cuentas institucionales desde esta sesión. La compilación correcta no sustituye esa prueba.


## Pendientes / límites

Periodo académico y catálogo de aulas reales requieren captura de Secretaría. Hasta completar esos datos, el módulo ya está instalado y el horario histórico permanece visible como legado sin verificar; las nuevas asignaciones no deben publicarse con datos inventados.

La prueba funcional autenticada debe confirmar permisos reales para administración, profesor y alumno, además de la lectura de horarios y el registro de asistencia con una impartición concreta. Si se detecta un error, corregir hacia adelante y conservar las filas históricas; no borrar ni reconstruir asistencias o matrículas.
