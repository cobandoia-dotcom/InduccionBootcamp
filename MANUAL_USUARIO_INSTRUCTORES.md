# Manual de Usuario para Instructores y Administración — Cultura SENA

**Aplicativo:** Cultura SENA – Inducción y Sensibilización  
**Dirigido a:** Instructores autorizados y administración de la plataforma  
**Uso sugerido:** Guía operativa autónoma y documento fuente para presentaciones en NotebookLM

---

## 1. Propósito del módulo de gestión docente y alcance

El módulo docente de **Cultura SENA – Inducción y Sensibilización** permite a los instructores administrar fichas de formación de forma aislada, configurar recursos audiovisuales y criterios pedagógicos por cohorte, hacer seguimiento detallado al avance de cada aprendiz y dirigir dinámicas sincrónicas de sensibilización.

### Alcance operativo principal

- **Aislamiento por ficha:** cada instructor administra únicamente las fichas bajo su responsabilidad, garantizando confidencialidad de aprendices, evaluaciones y trazabilidad.
- **Evaluación verificable y gamificación controlada:** la calificación diagnóstica se valida en el servidor y se separa claramente de los puntos, rachas e insignias motivacionales.
- **Trazabilidad en tiempo real:** registro automático de hitos de ingreso, identidad, videos (apertura vs. visualización efectiva), reglamento, evaluación y sala en vivo.
- **Reportes listos para análisis:** descarga en formato CSV compatible con hojas de cálculo sin desplazamiento de columnas.

---

## 2. Diferencias de permisos: Instructor autorizado vs. Administrador principal

La plataforma distingue dos niveles de acceso docente, protegidos desde las reglas de seguridad de Firestore y el servidor:

| Funcionalidad | Instructor autorizado | Administrador principal |
| :--- | :---: | :---: |
| Ingresar con Google + PIN de instructor | Sí | Sí |
| Crear, editar, cerrar y reactivar sus propias fichas | Sí | Sí (todas las fichas) |
| Ver y actualizar el código de aula de sus fichas | Sí | Sí |
| Configurar modalidad, jornada, regional, centro y fechas | Sí | Sí |
| Configurar videos YouTube (Presentación e Himno) por ficha | Sí | Sí |
| Configurar umbral de apropiación (`50%–95%`) y modo de ranking | Sí | Sí |
| Habilitar/deshabilitar evaluación y restablecer PIN de aprendices | Sí | Sí |
| Consultar **Evaluación** (Analítica) y **Trazabilidad** de sus fichas | Sí | Sí (consolidado o por ficha) |
| Dirigir la **Sala en Vivo** y lanzar cápsulas | Sí | Sí |
| Habilitar o suspender otros correos en **Instructores Autorizados** | No | **Exclusivo** |
| Cargar, reemplazar o retirar **Imágenes Oficiales SENA** (Escudo, Bandera, Logosímbolo) | No | **Exclusivo** |

> **Importante:** Para operar como instructor autorizado, tu correo de Google debe estar previamente habilitado en la lista blanca por **la cuenta administradora principal configurada en la plataforma**.

---

## 3. Inicio de sesión institucional con Google y validación del PIN de instructor

El acceso docente consta de **dos factores verificados**: autenticación con Google y validación de PIN de instructor.

### Procedimiento paso a paso

1. En **Inicio**, haz clic en la tarjeta **Soy instructor** (o abre la pestaña **Acceso** → **Soy Instructor**).
2. En el **Paso 1**, haz clic en **Conectar con Google** y selecciona tu cuenta autorizada.
3. Si tu correo está autorizado, se habilitará el **Paso 2**:
   - **Primera activación de un instructor nuevo:** crea tu clave en el campo **PIN de instructor (4 a 24 caracteres)** y haz clic en **Guardar PIN y activar consola**.
   - **Ingresos posteriores:** digita tu clave en **PIN de instructor** y haz clic en **Desbloquear panel de Instructor**.
4. Al desbloquearse, verás tu correo verificado, el indicador de rol y se habilitarán en la barra superior las pestañas **Fichas** y **Trazabilidad**, además del modo **Analítica de Cohorte (Instructor)** en **Evaluación**.

> **Bloqueo por seguridad:** Si se ingresan **5 intentos fallidos** de PIN, el sistema aplica un bloqueo temporal antes de permitir nuevos reintentos. No compartas tu PIN de instructor ni credenciales del servidor con terceros.

**Captura sugerida:** Vista **Acceso** → **Soy Instructor** mostrando el botón **Conectar con Google**, el campo **PIN de instructor** y el botón **Desbloquear panel de Instructor**.

---

## 4. Creación, edición, cierre y reactivación de fichas de formación

Desde la pestaña **Fichas** gestionas todo el ciclo de vida de tus grupos de formación.

### A. Crear una nueva ficha

1. Abre la pestaña **Fichas**.
2. En el formulario superior (**Crear nueva ficha de formación**), completa:
   - **Número de ficha** (ej. `2894512`) y **Nombre del programa** (ej. `Análisis y Desarrollo de Software`).
   - **Modalidad de formación:** selecciona `Presencial`, `Virtual` o `A distancia`.
   - **Jornada:** selecciona `Diurna`, `Nocturna`, `Mixta`, `Fines de Semana` o `No aplica` (ideal para programas virtuales cuando corresponda).
   - **Regional SENA** y **Centro de formación**.
   - **Fecha de inicio** y **Fecha de finalización** (opcionales o de cohorte).
   - **Código de aula** (4 a 20 caracteres, ej. `AULA-2894`).
   - **Umbral de apropiación diagnóstica (%)**: entre `50%` y `95%` (por defecto `70%`).
   - **Visibilidad de ranking por ficha:** `Ranking completo por ficha`, `Solo Top 3 visible` o `Ranking oculto (solo progreso propio)`.
3. Haz clic en **Crear ficha**.

### B. Buscar, filtrar, editar, cerrar y reactivar fichas

- **Buscador y filtros:** filtra por texto (**Número de ficha** o programa), **Modalidad**, **Regional** y **Estado** (`Activas y cerradas`, `Solo fichas activas`, `Solo fichas cerradas (histórico)`). Usa **Limpiar filtros** para restablecer la vista.
- **Indicador de aprendices:** cada ficha muestra el número de aprendices vinculados registrados.
- **Editar ficha:** haz clic en **Editar ficha** en la tarjeta correspondiente, ajusta programa, modalidad, jornada, regional, centro, fechas o umbral y confirma con **Guardar cambios de ficha**.
- **Cerrar / Reactivar ficha:** usa el botón **Cerrar ficha** para mover una ficha terminada al histórico sin perder evaluaciones ni trazabilidad, o **Reactivar ficha** si necesitas reabrirla.
- **Habilitar o pausar evaluación:** alterna el estado de la evaluación diagnóstica (`Abierta` / `Cerrada por instructor`) y la visibilidad del **Ranking:** directamente desde los controles de la tarjeta.

> **Compatibilidad histórica:** Las fichas cerradas conservan íntegramente sus registros históricos de evaluaciones y trazabilidad para consulta y exportación posterior.

**Captura sugerida:** Pestaña **Fichas** mostrando la barra de filtros (búsqueda, modalidad, regional y estado) y una tarjeta de ficha con el conteo de aprendices vinculados y botones de edición y cierre.

---

## 5. Gestión del código de aula de cada ficha

El **código de aula** protege el ingreso inicial de los aprendices a tu ficha para que solo personas de tu grupo puedan vincularse.

1. En la tarjeta de la ficha dentro de **Fichas**, el código permanece oculto por defecto por privacidad en proyección.
2. Haz clic en **Mostrar código** para visualizarlo en pantalla (y **Ocultar código** al terminar).
3. Haz clic en **Copiar código de aula** para enviarlo a tus aprendices por el canal de comunicación del grupo.
4. Si necesitas rotar la clave por seguridad, haz clic en **Cambiar**, ingresa el nuevo código (4 a 20 caracteres) y guarda el cambio.

> **Buena práctica:** Recuerda a tus aprendices que el código de aula **solo** se usa en su primer registro o durante un restablecimiento de PIN autorizado. En reingresos normales solo usan su **PIN personal de 4 dígitos**.

**Captura sugerida:** Bloque de código de aula en la tarjeta de una ficha con los botones **Mostrar código**, **Copiar código de aula** y **Cambiar**.

---

## 6. Configuración de recursos audiovisuales (YouTube) por ficha

Cada ficha posee su propia configuración independiente de enlaces de YouTube para la presentación institucional y el himno del SENA.

1. En **Fichas**, ubica la ficha que deseas configurar y haz clic en **Configurar videos**.
2. Pega únicamente **enlaces verificados de YouTube** (`youtube.com/watch?v=...`, `youtu.be/...` o `youtube.com/embed/...`) en:
   - **Video de presentación institucional SENA (YouTube)**
   - **Video del Himno del SENA (YouTube)**
3. Haz clic en **Guardar enlaces de video**.
4. Para verificar cómo lo ven los aprendices, ingresa a **Identidad SENA**, selecciona tu ficha en el selector **Ficha:** (o usa el acceso directo **Configurar videos en Fichas**) y comprueba la carga del reproductor.

> **Política de contenido:** No se incluyen enlaces inventados por defecto. Si dejas un campo vacío o lo limpias, la plataforma notificará al aprendiz que el recurso está pendiente de configuración.

**Captura sugerida:** Panel **Configurar videos** dentro de una ficha con los campos para enlaces de YouTube y el botón **Guardar enlaces de video**.

---

## 7. Administración de instructores autorizados e imágenes oficiales (Solo Administrador)

Quien accede mediante **la cuenta administradora principal configurada en la plataforma** dispone de dos paneles adicionales al final de la pestaña **Fichas**:

### A. Administración de Instructores Autorizados

1. En el panel **Administración de Instructores Autorizados**, escribe el correo de Google y nombre del instructor que deseas habilitar (ej. `instructor.prueba@gmail.com`).
2. Confirma el alta en la lista blanca para que pueda iniciar sesión en el Paso 1 y configurar su propio PIN en el Paso 2.
3. Desde la misma lista puedes **suspender** o **reactivar** el acceso de un instructor cuando finalice su asignación, sin afectar las fichas históricas.

### B. Administración de Imágenes Institucionales Oficiales SENA

1. En el panel **Administración de Imágenes Institucionales Oficiales SENA**, selecciona la pieza a gestionar:
   - **Escudo del SENA**
   - **Bandera del SENA**
   - **Logosímbolo del SENA**
2. Carga un archivo oficial verificado en formato `PNG`, `JPG` o `WebP` y registra su referencia o fuente institucional.
3. Las imágenes publicadas se muestran automáticamente en **Identidad SENA** para todas las fichas; si retiras una imagen, el módulo vuelve a mostrar el aviso de carga pendiente sin usar gráficos no oficiales.

**Captura sugerida:** Vista inferior de **Fichas** exclusiva de administración, mostrando los paneles **Administración de Instructores Autorizados** y **Administración de Imágenes Institucionales Oficiales SENA**.

---

## 8. Habilitación del restablecimiento de PIN para aprendices

Por seguridad, un aprendiz no puede cambiar su PIN por sí solo si olvidó el anterior; el instructor debe autorizar el restablecimiento para ese documento específico:

1. Ve a **Fichas** y abre **Gestionar aprendices y PINs** en la ficha del aprendiz.
2. Si acabas de registrar un aprendiz o necesitas refrescar el listado, haz clic en **Recargar lista**.
3. Localiza el nombre o documento ficticio del aprendiz en el listado.
4. Haz clic en **Restablecer PIN** junto a su registro.
5. Indica al aprendiz que ingrese a **Acceso** → **Soy Aprendiz** → **Ya estoy registrado / Iniciar sesión** con su número de ficha y documento; la plataforma detectará automáticamente la habilitación y le solicitará el **código de aula de la ficha** para definir su nuevo PIN.

> **Control de estado:** Una vez el aprendiz guarda su nuevo PIN, la autorización de restablecimiento se consume automáticamente para evitar reutilizaciones no autorizadas.

**Captura sugerida:** Panel desplegable **Gestionar aprendices y PINs** con el listado de aprendices vinculados y el botón **Restablecer PIN**.

---

## 9. Analítica de cohorte en Evaluación y exportación CSV

Ingresa a la pestaña **Evaluación** y selecciona el botón superior **Analítica de Cohorte (Instructor)**.

### Controles y KPIs principales

- **Filtros:** selecciona **Filtrar por ficha** (`Todas las fichas` o una ficha específica) y busca por nombre o documento en **Buscar aprendiz o documento...**.
- **Acciones:** usa **Sincronizar Firestore** para actualizar registros, **Cargar datos ficticios** (cuando no hay registros en pruebas) y **Exportar CSV de cohorte**.
- **Indicadores separados:**
  1. **Evaluaciones enviadas:** total de diagnósticos registrados.
  2. **Promedio académico:** promedio porcentual de aciertos (`Acuerdo 009 de 2024`).
  3. **Sobre umbral diagnóstico (`≥X%`):** porcentaje de aprendices que igualan o superan el umbral configurado para la ficha.
  4. **Promedio gamificado (juego):** promedio de puntos motivacionales independiente de la nota académica.

### Configuración rápida de ranking y umbral

En la tarjeta **Visibilidad del ranking y umbral diagnóstico** puedes cambiar al instante el **Umbral:** (`50%` a `95%`) y la visibilidad del ranking (`Ranking completo por ficha`, `Solo Top 3 visible`, `Ranking oculto (solo progreso propio)`).

### Exportación CSV de evaluaciones (`diagnostico-induccion-sena-{ficha}.csv`)

El archivo descargado incluye **17 columnas** limpias y formato de fecha `YYYY-MM-DD HH:mm:ss` (sin coma entre fecha y hora para evitar desplazamientos de columnas):

`Fecha y Hora`, `Ficha`, `Programa`, `Aprendiz`, `Documento`, `Puntaje Académico`, `Resultado Académico (%)`, `Umbral Ficha (%)`, `Estado Apropiación`, `Identidad (%)`, `Derechos (%)`, `Deberes (%)`, `Debido Proceso (%)`, `Puntos Gamificados`, `Racha Máxima`, `Bono Racha`, `Insignias Desbloqueadas`.

**Captura sugerida:** Tablero **Analítica de Cohorte (Instructor)** en **Evaluación**, mostrando los 4 KPIs, las barras de **Nivel de apropiación diagnóstica por eje temático** y el botón **Exportar CSV de cohorte**.

---

## 10. Trazabilidad del aprendiz: matriz de avance, línea de tiempo y CSV ampliado

La pestaña **Trazabilidad** consolida la actividad completa de los aprendices dentro de una ficha seleccionada.

### 1. Selección y KPIs de ficha

1. Elige la cohorte en **Ficha aislada:**.
2. Usa **Actualizar** para recargar eventos en tiempo real (o **Cargar trazabilidad ficticia** durante demostraciones sin datos).
3. Revisa los 4 KPIs superiores: **Aprendices vinculados**, **Participación registrada**, **Avance en módulos** y **Apropiación diagnóstica**.

### 2. Matriz de avance por aprendiz y línea de tiempo

- **Matriz de avance:** muestra cada aprendiz con el cumplimiento de sus 4 hitos (**Identidad SENA**, **Reglamento**, **Evaluación**, **Sala en Vivo**) y su estado (`Consolidado` 3+ hitos, `En progreso` 2 hitos, `Ingreso inicial` 1 hito).
- **Filtro cruzado:** haz clic en cualquier fila de la matriz para filtrar la **Línea de tiempo cronológica** únicamente para ese aprendiz.
- **Filtros de eventos:** combina buscador por nombre/documento/detalle, filtro por estado y filtro por tipo de evento:
  - `Ingreso a plataforma`
  - `Identidad SENA`
  - `Simulador Reglamento`
  - `Evaluación completada`
  - `Sala en Vivo`
  - `Video abierto (apertura)` — evento `video_abierto`
  - `Video visto (visualización efectiva)` — evento `video_visto`

### 3. Exportación CSV ampliado (`trazabilidad-ficha-{ficha}.csv`)

Haz clic en **Exportar CSV ampliado** para descargar un consolidado que unifica eventos de trazabilidad y evaluaciones de la ficha, con fecha `YYYY-MM-DD HH:mm:ss` sin coma y las columnas: `Tipo Registro`, `Fecha y Hora`, `Ficha`, `Programa`, `Aprendiz`, `Documento`, `Categoria / Estado`, `Detalle / Resultado Academico`.

**Captura sugerida:** Módulo **Trazabilidad** mostrando los 4 KPIs, la **Matriz de avance por aprendiz**, los filtros de eventos de video (`Video abierto` / `Video visto`) y el botón **Exportar CSV ampliado**.

---

## 11. Interpretación pedagógica de la apropiación vs. gamificación

Para tomar decisiones formativas acertadas, interpreta ambos planos por separado:

| Dimensión | Qué observar | Decisión pedagógica recomendada |
| :--- | :--- | :--- |
| **Apropiación diagnóstica por eje** | Ejes con porcentaje bajo en **Nivel de apropiación diagnóstica por eje temático** (`Consolidado ≥80%`, `En progreso 65–79%`, `Brecha prioritaria <65%`). | Si un eje aparece en *Brecha prioritaria* o *En progreso*, revisa el panel **Acciones para mejorar la inducción** y haz clic en **Abrir cápsula de sensibilización en Sala en Vivo →** para reforzar ese tema con tu grupo. |
| **Umbral de ficha** | Porcentaje de aprendices clasificados en **Apropiación lograda** vs. **Requiere refuerzo**. | Ajusta el umbral según la etapa de inducción (por ejemplo, `70%` inicial o `80%` en cierre) sin alterar las respuestas históricas guardadas. |
| **Gamificación y participación** | Puntos totales, mejor racha, insignias y eventos de **Trazabilidad**. | Úsalo para detectar aprendices participativos o desenganchados (`Ingreso inicial`). Si notas ansiedad por competencia en la ficha, cambia el ranking a **Solo Top 3 visible** o **Ranking oculto (solo progreso propio)**. |

> **Regla de oro:** Un puntaje alto en puntos gamificados (por completar módulos o rachas parciales) **no reemplaza** el cumplimiento del umbral académico en los cuatro ejes del Reglamento y la Identidad SENA.

---

## 12. Conducción de sesiones sincrónicas en la Sala en Vivo

La pestaña **Sala en Vivo** permite dirigir debates y votaciones en tiempo real durante encuentros presenciales o virtuales:

1. Ingresa a **Sala en Vivo** y confirma que la barra superior esté en **Vista Instructor**.
2. En **Configuración de sala**, verifica o ajusta el **Código de sala** (ej. `SENA-2026`) y la **Ficha activa**.
3. Comparte la invitación con tu grupo usando **Copiar enlace para aprendices** (puedes probar la experiencia de estudiante abriendo **Probar vista aprendiz en otra pestaña**).
4. Elige cómo plantear el dilema:
   - **Banco de cápsulas de sensibilización:** selecciona una de las 5 cápsulas predefinidas y haz clic en **Lanzar cápsula a aprendices**.
   - **Caso personalizado:** haz clic en **Crear caso propio**, escribe título, contexto, pregunta, 2 o 3 opciones y conclusión pedagógica, y presiona **Lanzar caso personalizado en vivo**.
5. Observa las barras de votación en vivo y la sección **Voz del Aprendiz · Compromisos en vivo**.
6. Cuando el grupo termine de responder, haz clic en **Mostrar Reflexión Institucional** para revelar el criterio SENA y el consenso porcentual en todos los dispositivos.
7. Usa **Reiniciar** para preparar la siguiente ronda o cápsula.

**Captura sugerida:** Consola de **Vista Instructor** en **Sala en Vivo** con el banco de cápsulas a la izquierda, las barras de votación en tiempo real a la derecha y el botón **Mostrar Reflexión Institucional**.

---

## 13. Recomendaciones de seguridad, privacidad y aislamiento entre fichas

- **Protección de credenciales:** nunca escribas ni compartas variables sensibles del servidor, claves de sesión ni tu PIN de instructor en documentos, chats o pantallas proyectadas.
- **Privacidad en proyección:** mantén oculto el **código de aula** en **Fichas** cuando compartas pantalla; muéstralo únicamente en el momento de entregarlo al grupo.
- **Aislamiento garantizado:** las reglas de Firestore impiden que un instructor consulte aprendices o evaluaciones de fichas que no administra (excepto la cuenta administradora principal) y bloquean cualquier escritura directa de puntos o insignias desde el cliente.
- **Uso de datos ficticios en pruebas:** durante demostraciones o capacitaciones internas, utiliza nombres y documentos ficticios claramente identificables y usa las opciones de cierre de ficha para organizar históricos.

---

## 14. Solución de incidencias frecuentes

| Incidencia | Causa probable | Solución recomendada |
| :--- | :--- | :--- |
| **"Correo no autorizado" al conectar con Google** | El correo no ha sido habilitado en la lista blanca. | Solicita a **la cuenta administradora principal configurada en la plataforma** que agregue tu correo en **Administración de Instructores Autorizados**. |
| **Un aprendiz indica que olvidó su PIN** | El aprendiz intentó ingresar en **Ya estoy registrado / Iniciar sesión** sin recordar su clave de 4 dígitos. | Abre **Fichas** → **Gestionar aprendices y PINs**, pulsa **Restablecer PIN** junto al aprendiz y compártele el **código de aula** de la ficha para que active el restablecimiento. |
| **Bloqueo temporal tras 5 intentos de PIN** | Medida automática de protección contra fuerza bruta. | Espera unos minutos antes de reintentar, tanto en acceso de aprendiz como de instructor. |
| **El aprendiz ve "Evaluación cerrada por el instructor"** | La evaluación diagnóstica está pausada en esa ficha. | Entra a **Fichas**, localiza la tarjeta y habilita nuevamente la evaluación de la ficha. |
| **Los aprendices no ven videos en Identidad SENA** | No se han guardado enlaces de YouTube para esa ficha específica. | Entra a **Fichas** → **Configurar videos** en esa ficha, pega enlaces válidos de YouTube y haz clic en **Guardar enlaces de video**. |
| **No aparecen los paneles de imágenes oficiales o lista blanca** | Iniciaste sesión como instructor regular, no con la cuenta administradora principal. | Es el comportamiento esperado; solo la cuenta administradora principal gestiona esos dos paneles. |

---

## 15. Funcionalidades pendientes de validación manual

De acuerdo con el estado actual de revisión del aplicativo, las siguientes funcionalidades cuentan con implementación técnica completa pero permanecen **pendientes de validación manual final** en ambiente real con datos ficticios:

- Validación manual del flujo completo de acceso del aprendiz: registro inicial, reingreso entre navegadores, bloqueo tras 5 intentos fallidos y restablecimiento de PIN habilitado desde **Gestionar aprendices y PINs**.
- Validación manual de configuración de enlaces de YouTube por ficha (por ejemplo en ficha de prueba), junto con el registro diferenciado entre apertura (`video_abierto`) y visualización efectiva (`video_visto`) en **Identidad SENA** y **Trazabilidad**.
- Validación manual de carga, reemplazo y retiro de imágenes oficiales del Escudo, Bandera y Logosímbolo desde el panel exclusivo de administración.
- Validación manual de la descarga y apertura en hoja de cálculo del **CSV de cohorte** y del **CSV ampliado** de trazabilidad, así como la verificación en vivo del cambio de umbral de apropiación y asignación efectiva de puntos, rachas e insignias.
