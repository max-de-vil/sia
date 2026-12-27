# Lista interactiva de asistencia
- [x] Integrar tarjetas junto a QR con guardado existente, revisión y confirmación.
- [x] Preparar sonido solicitado e informar ausencia del adjunto; copiar el MP3 original requiere que el usuario lo proporcione.
- [x] Verificar reglas (7 pruebas), lint de archivos cambiados, TypeScript y pantalla escritorio/móvil con respuestas simuladas; autenticación y persistencia alojada no verificables sin sesión externa.

# Historial por materia del alumno
- [ ] Añadir acceso desde cada materia y retirar únicamente el enlace lateral del alumno.
- [ ] Reutilizar historial con filtro por clave, nombre seleccionado y estado vacío.
- [ ] Verificar aislamiento por materia, navegación, pruebas y diagnósticos; sin cambiar datos ni desplegar.
# Asignación de horarios — revisión antes de commit
- [x] Preparar migración aditiva/idempotente y pruebas aisladas; NO ejecutar SQL real.
- [x] Implementar editor, acuerdo, confirmación, consultas y PDF institucional.
- [x] Adaptar bootstrap, identidad de impartición, asistencia y calendarios sin mezclar grupos.
- [x] Verificar pruebas, TypeScript, build, lint de archivos afectados y navegador simulado; documentar límites.
- [ ] Comparar preflight live y verificar sesiones institucionales: espera lectura autorizada y aplicación SQL aprobada.
- [ ] Lint global preexistente fuera del alcance: espera autorización de limpieza separada.
- [ ] Esperar autorización antes de cualquier commit/push a main o migración/despliegue.

# Catálogo oficial BGUDG sin CRN — revisión pendiente
- [x] Preparar 0014 nullable/índice/RPC y 0015 con los 53 nombres exactos, sin códigos ficticios.
- [x] Adaptar tipos, lector, presentación e importador CSV sin usar upsert_subject para materias sin CRN.
- [x] Preparar preflight de solo lectura y recuperación no destructiva.
- [ ] Completar verificación local, navegador y revisión independiente; requiere créditos disponibles.
- [ ] Comparar esquema real y fuente adjunta; no hay PDF curricular disponible aquí.
- [ ] Esperar autorización de aplicación; NO SQL real, commit, push ni deploy.
