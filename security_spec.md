# Security Specification · Cultura SENA (Etapa 2 · Firestore)

## 1. Data Invariants
1. Un usuario no autenticado (`request.auth == null`) no tiene acceso de lectura ni escritura en ninguna colección de negocio.
2. Únicamente el administrador inicial verificado (`cobando.ia@gmail.com`) o los instructores con correo verificado incluidos en `/instructores_autorizados/{emailLower}` (con `active == true`) pueden asumir el rol `instructor` y crear o administrar fichas.
3. Un instructor solo puede crear, leer, editar y eliminar fichas cuyo `instructorUid == request.auth.uid` (con respaldo exclusivo de `cobando.ia@gmail.com` como administrador inicial).
4. Los códigos secretos de aula y hashes de verificación (`/fichas/{fichaId}/credenciales/*`) son accesibles únicamente para el instructor propietario de la ficha o el administrador; ningún aprendiz puede leerlos.
5. Ningún aprendiz puede registrarse en una ficha ni presentar evaluaciones si la ficha no está `activa` o si no aporta el hash válido del código de aula verificado en `firestore.rules`.
6. El bloqueo de identidad `/fichas/{fichaId}/documentos/doc_{documentId}` permite verificar disponibilidad cuando el documento aún no existe (`resource == null`) sin exponer datos; una vez creado, impide lecturas por otros `uid` y solo permite re-vincular un nuevo `uid` mediante prueba criptográfica de PIN generada por servidor (`pinCheckHash` con bloqueo tras 5 intentos) o tras restablecimiento explícito (`pinResetRequired: true`) autorizado por el instructor propietario más Código de Aula.
7. Los aprendices tienen estrictamente prohibido alterar arbitrariamente sus puntajes o insignias: `evaluaciones` exige fórmulas exactas de `bonoRacha` y `puntosGamificados` en `firestore.rules` (y son inmutables tras crearse), mientras que `/aprendices/{uid}` solo admite sincronización atómica ligada a una evaluación recién creada o hitos acotados (+50 pts por módulo).
8. El tablero `/fichas/{fichaId}/ranking_tablero/general` no contiene PII ni `documentId`, solo es editable por el instructor propietario/administrador, y su lectura por aprendices está condicionada a que `rankingMode` sea `completo` o `solo_top3`.
9. Todas las marcas de tiempo (`createdAt`, `updatedAt`) deben coincidir con `request.time`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Lectura de `/fichas` o `/fichas/2894512/aprendices` con `request.auth == null`.
2. **Unauthorized Instructor Escalation**: Usuario Google no incluido en `/instructores_autorizados` intentando `create` en `/instructores/{uid}` o en `/fichas/9999999`.
3. **Self-Assigned Admin Role**: Instructor autorizado intentando `create` en `/instructores/{uid}` con `role: "admin"` o `update` escalando su `role`.
4. **Cross-Instructor Ficha Tampering**: Instructor B intentando leer, editar o eliminar `/fichas/{fichaA}` o `/fichas/{fichaA}/credenciales/aula` cuyo `instructorUid` pertenece al Instructor A.
5. **Email Spoofing**: Token con `email: "cobando.ia@gmail.com"` y `email_verified: false`.
6. **Classroom Code Bypass**: Aprendiz intentando `create` en `/fichas/2894512/aprendices/{uid}` con `aulaAccessHashSubmitted` falso o distinto al de `/credenciales/verificacion`.
7. **Credential Snooping**: Aprendiz intentando `get` o `list` sobre `/fichas/2894512/credenciales/aula` o `/credenciales/verificacion`.
8. **Apprentice Document Impersonation**: Atacante (`uid_B`) intentando leer `/documentos/doc_900100101` (de `uid_A`) o sobrescribirlo cuando `pinResetRequired == false`.
9. **Closed Ficha / Closed Evaluation Bypass**: Aprendiz intentando registrarse en ficha con `estado: "cerrada"` o enviar evaluación cuando `evaluacionAbierta: false`.
10. **Self-Tampering Gamification Fields**: Aprendiz intentando `update` en `/aprendices/{uid}` modificando `puntosTotales: 9999`, `mejorRacha: 50` o `insignias: ["Hack"]`, o intentando `create` en `/evaluaciones` con `puntosGamificados` inflados fuera de la fórmula determinística.
11. **Score/Percentage Mismatch or Classmate Eval Forgery**: Aprendiz intentando `create` en `/evaluaciones` con `score: 1, percentage: 100` o usando un `documentId` distinto al de su propio perfil en `/aprendices/{uid}`.
12. **Hidden Ranking Snooping or Tampering**: Aprendiz intentando leer `/fichas/2894512/ranking_tablero/general` cuando `rankingMode == 'oculto'`, o intentando sobrescribir el tablero de ranking.

