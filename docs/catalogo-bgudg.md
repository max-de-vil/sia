# Catálogo BGUDG sin CRN — pendiente de revisión y autorización

No se ejecutó SQL ni escritura en Supabase, commit, push o despliegue. La fuente utilizada es la lista de 53 nombres del propietario; no está disponible el PDF curricular adjunto en este entorno.

## Diseño preparado

0014 (todavía no aplicada) permite subjects.code NULL y conserva la identidad UUID. Mantiene el índice por código/semestre/carrera y añade un índice parcial para CRN NULL por carrera/semestre/nombre normalizado (mayúsculas, espacios colapsados y tildes conservadas). save_catalog_subject acepta p_code NULL u omitido; no genera claves. La rama sin CRN no actualiza filas existentes ni relaciones y rechaza una coincidencia existente con CRN.

0015 requiere 0014 revisada; en una transacción registra exclusivamente los 53 nombres en docs/bgudg-catalogo-oficial.json (8/9/9/9/9/9). TAEV está separado por semestre 3–6. Solo busca la carrera BGUDG ya existente. No crea grupos, profesores, periodos, aulas, imparticiones, matrículas ni horarios. Repetir el import devuelve cero nuevas filas. Conserva materias previas y todos sus campos/UUID. Aborta ante coincidencias ambiguas con nombre distinto, CRN existente o campos de impartición; no corrige ni sobrescribe automáticamente.

El RPC público import_bgudg_official_catalog no acepta contenido arbitrario y valida is_admin. Su implementación interna está revocada para usuarios, anon y service_role; solo el propietario y el wrapper con comprobación de rol pueden usarla. Un bloqueo de subjects serializa la conciliación. Ningún lector/UI ejecuta automáticamente este RPC. Aplicar 0015 sí ejecutará el import fijo: necesita autorización explícita.

Bootstrap conserva NULL en catalog_code y utiliza UUID exclusivamente como referencia interna. Pantallas muestran Sin CRN, incluidos selector y horario/PDF. CSV permite CRN vacío y lo envía como NULL; si falta la migración se bloquea antes del antiguo upsert_subject.

## Preflight y recuperación hacia adelante

1. Con autorización de lectura, ejecutar únicamente supabase/tests/catalog.preflight.readonly.sql y el preflight de asignaciones. Revisar versiones live, NOT NULL, índices, constraints, funciones/RLS/grants y coincidencias de nombre con los 53 registros. No asumir que las ocho versiones live equivalen al repo.
2. Exportar el baseline de subjects y los fingerprints/conteos de horarios, matrículas y asistencias. Verificar respaldo y restauración bajo control del propietario; comparar con sus conteos reales, no los fixtures.
3. Revisar 0014 y 0015 como autorizaciones de aplicación separadas, en ventana sin clientes antiguos escribiendo. 0014 toca otras entidades por su backfill de horarios; 0015 no las toca. No volver a ejecutar schema.sql.
4. Si una transacción falla antes del COMMIT, usar ROLLBACK en esa misma sesión, inspeccionar causa y corregir una versión revisada. Ningún rollback posterior al COMMIT se promete.
5. Si el catálogo ya está confirmado y hay un error, suspender nuevas importaciones, preservar las 53 filas y sus referencias; comparar baseline y corregir hacia adelante mediante SQL específico autorizado y probado. No DELETE, no quitar columnas, no reinstalar NOT NULL mientras existan CRN NULL, no retornar al cliente antiguo.
6. Si hay duplicados previos o coincidencias con CRN, no fusionar ni asignar códigos; identificar UUID afectados y decidir con el propietario. El import debe abortar sin cambios parciales.

## Riesgos y pendientes

No se verificó el esquema real ni se aplicó ninguna migración. La fuente PDF falta y la comparación debe hacerse antes de aplicar. La normalización no elimina tildes; grafías diferentes requieren revisión. La importación usa bloqueo de tabla y requiere ventana de baja actividad. La modificación de 0014 solo es válida porque está pendiente de aplicación; si se descubre que ya fue aplicada, no reescribir su historia: preparar otra migración correctiva autorizada.

Las pruebas sintéticas añadidas cubren 53 nombres, distribución, TAEV, preservación de todas las entidades, repetición, permisos y duplicados sin CRN. La revisión completa en navegador y revisión independiente quedan pendientes por agotamiento de créditos. Consultar los resultados de ejecución entregados, sin confundir fixtures con producción.
