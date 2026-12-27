# Asignación de horarios — revisión previa, sin aplicación

## Estado

Código preparado en main, sin commit/push, SQL ni despliegue manual. No se creó proyecto, rama o base Supabase ni se habilitó Lovable Cloud. El PostgreSQL de prueba fue local y desechable, con datos ficticios, y está detenido.

El propietario identificó Supabase `ovausgmfnoalkwwhrevt` (SIA - PREPA TALA, PostgreSQL 17.12), Vercel `sia-prepatala-udg`, repo `max-de-vil/sia`, main. Reportó careers=1/BGUDG, groups=1/B/6, subjects=2, schedules=2, students=22, teachers=72, enrollments=44, attendances=364. **No se consultó la BD real en este trabajo**: no hay conexión autorizada de lectura disponible aquí. Los 8 registros de migración live de 20261112–20261116 no se consideran equivalentes a los SQL del repo 0002–0013, todos revisados.

## Antes de aplicar

1. Ejecutar únicamente `supabase/tests/preflight.readonly.sql` en SQL Editor del propietario y revisar resultados. Es SELECT, no modifica datos. Comparar definiciones reales de funciones, grants, policies, constraints y columnas con 0014. Revisar otras policies permisivas: PostgreSQL suma policies por OR. No ejecutar aún 0014.
2. Verificar los conteos indicados, que no hay catálogo duplicado por código normalizado/semestre/carrera y que las referencias históricas son válidas. Respaldar y verificar restauración según el procedimiento del propietario.
3. Revisar diff completo. Si nombres de constraints o policies efectivos difieren, ajustar la migración y repetir pruebas antes de autorización. No repetir schema ni seed, ni asumir que todos los archivos anteriores deben aplicarse.
4. Autorizar por separado commit/push (puede activar Vercel automáticamente) y aplicación de SQL. Se requiere una ventana coordinada para que no escriban clientes anteriores durante el cambio de unicidades. Sin aprobar estos pasos el módulo muestra «migración pendiente» y mantiene horarios antiguos.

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

## Pruebas

- 28 pruebas Bun pasan: reglas de horario/estado/identidad/PDF, backfill/RLS/transiciones/conflictos/cambio de grupo/revisiones/idempotencia y regresión de helpers de asistencia/historial.
- PGlite monta schema y 0002–0013 con identidades y datos ficticios. El enum 0008 se confirma por separado en el montaje; no se modifica ese archivo antiguo.
- PostgreSQL **17.12** local: migración ejecutada con fixture ficticio y confirmaciones concurrentes en dos sesiones: una publica, la otra falla por conflicto. Script guardado `supabase/tests/concurrency.local.py`, solo socket local `/tmp/sia-pg-check/socket`, BD `concurrent_fixture`; requiere fixture sintético previo, nunca producción.
- Navegador desktop 1280×1800 y móvil 390×844: editor, UUID enviados, borrador/envío, profesor acepta, admin confirma, alumno sin propuestas y descarga real PDF. Respuestas simuladas y sin errores de ejecución. No se probó cámara ni sesión institucional real.
- Build Vite pasa, con aviso de tamaño del bundle existente; TypeScript automático «build OK» tras últimos cambios.
- Lint de archivos afectados: 0 errores, 3 avisos preexistentes en profesor.manual. Lint global NO pasa: errores preexistentes fuera del alcance; no se modifican componentes ajenos para silenciarlos. Última ejecución global: 294 errores y 15 avisos, frente a 0 errores/3 avisos en archivos afectados.

## Pendientes / límites

Periodo real y catálogo de aulas pendientes de captura institucional; no se inventaron. Falta comparar schema/policies/funciones live, aplicar SQL y probar sesiones reales después de autorización. No afirmar que producción está lista o que datos live se migraron. No hay rollback seguro al cliente anterior tras crear múltiples imparticiones: mantener versión compatible, detener nuevas escrituras y corregir hacia adelante, sin borrar historia.
