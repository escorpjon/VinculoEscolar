# Especificación de Seguridad Zero-Trust — VínculoEscolar

## 1. Invariantes de Datos y Aislamiento (Multi-Tenant + Privacidad Familiar)
1. **Aislamiento por Plantel (`schoolId`)**: Ningún miembro del personal (`directivo`, `secretaria`, `profesor`, `portero`, `enfermeria`, `orientador`) puede leer o modificar colecciones de otro `schoolId` salvo el `super_admin` verificado.
2. **Privacidad Estricta del Representante**: Un usuario con rol `representante` solo puede leer expedientes (`students`), asistencias (`attendance`), alertas (`alerts`), autorizaciones de retiro (`pickups`), justificaciones (`justifications`), pagos (`payments`) y fichas médicas (`medicalSheets`) donde `request.auth.uid in resource.data.authorizedParentUids`. Jamás puede ejecutar un listado abierto sobre alumnos de otros padres.
3. **Separación de Privilegios por Rol Interno**:
   - `portero`: No puede leer `medicalSheets` ni `payments`.
   - `profesor`: No puede leer `payments` ni ejecutar limpieza maestra ni borrar alumnos.
   - `secretaria`: No puede cambiar `ownerUid` ni escalar a `super_admin`.
4. **Integridad de Identidad y Verificación**: Todas las escrituras sensibles exigen `request.auth != null && request.auth.token.email_verified == true`.
5. **Validación Estricta de Esquemas y Límites**: Todas las listas (`authorizedParentUids`, `allergies`, `ackUids`, etc.) tienen límites máximos explícitos y los campos de texto exigen `.size() <= MAX`.

## 2. "Dirty Dozen" — 12 Vectores de Ataque Bloqueados
1. **Escalada de Privilegios en `/users/{uid}`**: Padre intenta crear o actualizar `preferredRole: "super_admin"` o añadir su UID a `/superAdmins`. -> Bloqueado (`allow write: if false` para no superAdmins y restricciones en `/users`).
2. **Lectura Cruzada de Hijos Ajenos**: Padre A consulta `/schools/colegio1/students` sin filtrar por `authorizedParentUids`. -> Bloqueado por `allow list: if resource.data.authorizedParentUids.hasAny([request.auth.uid])`.
3. **Lectura de Ficha Médica por Portero**: Portero intenta hacer `get` en `/schools/colegio1/medicalSheets/alu1`. -> Bloqueado por exclusión explícita del rol `portero`.
4. **Lectura de Pagos por Docente o Padre Ajeno**: Profesor o Padre B consulta `/schools/colegio1/payments`. -> Bloqueado por validación de rol administrativo o `authorizedParentUids`.
5. **Auto-Aprobación de Vínculo Familiar**: Padre intenta crear `/parentLinks/{id}` con `status: "activo"` y `canPickup: true`. -> Bloqueado en `create`: auto-registro solo permite `status == "pendiente"` y `canPickup == false`.
6. **Inyección de Campo Fantasma (Shadow Update)**: Atacante envía `{ "isVerified": true }` o `{ "adminOverride": true }` al crear un retiro o justificación. -> Bloqueado por `keys().hasOnly(...)` y `affectedKeys().hasOnly(...)`.
7. **Suplantación de Email Sin Verificar**: Token con `email: "rapidcomputercaracas@gmail.com"` pero `email_verified: false`. -> Bloqueado por `request.auth.token.email_verified == true`.
8. **Envenenamiento de ID de Documento (ID Poisoning)**: Documento creado con ID de 1,000 caracteres o caracteres de ruta `/../`. -> Bloqueado por `isValidId(id)` (`size() <= 128 && matches('^[a-zA-Z0-9_\\-]+$')`).
9. **Reutilización de Código de Retiro Ya Usado**: Padre o tercero intenta reabrir un documento `pickups/{id}` que ya alcanzó el estado terminal `usada`. -> Bloqueado por bloqueo de estado terminal.
10. **Falsificación de Marca Temporal**: Cliente envía `createdAt` distinto de `request.time`. -> Bloqueado por `incoming().createdAt == request.time`.
11. **Modificación de `schoolId` o `ownerUid` en Actualizaciones**: Usuario intenta transferir un alumno o alerta a otro `schoolId`. -> Bloqueado por inmutabilidad (`incoming().schoolId == existing().schoolId`).
12. **Denial of Wallet con Arreglos Ilimitados**: Envío de 5,000 alergias o 10,000 UIDs en un documento. -> Bloqueado por `list.size() <= MAX` en todas las listas.
