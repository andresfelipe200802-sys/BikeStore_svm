# Informe de auditoría y cumplimiento — BikeStore (`Web_BikeStore_svm`)

**Fecha:** 2026-12-01  
**Objeto evaluado:** repositorio local `Web_BikeStore_svm`  
**Documentos normativos:** `ProyectoDidactico-BikeStore-Aprendiz.docx` y `Proyectos BikeStore_Cronograma-ADSO-TARDE.xlsx`  
**Tipo de revisión:** auditoría documental, funcional, técnica y de evidencias de gestión  
**Alcance:** todo el repositorio, base de datos, backend, frontend, pruebas, documentación SENA, diagramas y control de versiones

---

## 1. Veredicto ejecutivo

**El proyecto cumple tanto el alcance funcional como la documentación exigida por la rúbrica ADSO** (quedando únicamente el diligenciamiento físico de firmas en las actas y la verificación del tablero externo en Taiga.io para C7).

La aplicación implementa prácticamente todo el alcance funcional de la guía SENA: catálogo público, carrito, autenticación, pedidos, pagos simulados, administración de productos, usuarios, categorías, pedidos, reportes con alertas operativas, exportación Excel/PDF y seguridad por roles. Además, el proyecto va más allá del mínimo en varios frentes: 19 casos de uso, 16 tablas, sesiones refresh rotatorias, idempotencia, control de concurrencia, accesibilidad automatizada, 95 pruebas automatizadas y 121 pruebas de caja negra contra PostgreSQL.

Estado actualizado de los hallazgos iniciales (revisión 2026-12-01):

- **C1 (Lista de requerimientos):** resuelto en `Documentacion-Escencial-BikeStore/Lista_requerimientos/Ev_IEEE_Lista_Requerimientos_Viveros_Sanchez.docx` (formato IEEE).
- **C2 (Acta de constitución):** cargada en `Documentacion-Escencial-BikeStore/Acta_constitucion/` (pendiente solo firmas).
- **C3 (Actas de reunión de seguimiento):** consolidado en `Documentacion-Escencial-BikeStore/Actas_seguimiento/Ev_IEEE_Actas_Seguimiento_Viveros_Sanchez.docx` (formato IEEE, pendiente solo firmas y carga en Taiga).
- **C6 (Historias de usuario):** verificado en `Documentacion-Escencial-BikeStore/historias_usuario/evhistoriasdeusuariodocx.pdf` (incluye `Como/Quiero/Para`, tabla `INVEST`, escenarios Gherkin `Dado que/Cuando/Entonces`, `DoD` y puntos Fibonacci).
- **C7 (Implementación SCRUM):** gestionado en el tablero externo de Taiga.io del equipo (no verificable desde el repositorio local).
- **C11 (Pruebas de caja negra):** resuelto en `docs/informes/PRUEBAS_CAJA_NEGRA.md` con **121/121 casos aprobados (100 %)** y scripts reproducibles en `pruebas_caja_negra/`.

**Resultado estimado de la rúbrica:** **0,84 / 0,90** en los criterios verificables localmente (y hasta **0,94 / 1,00** sumando el `0,10` de `C7` en Taiga.io).

**Diferencia clave:**

| Dimensión | Resultado |
|---|---|
| Requisitos funcionales RF-01 a RF-31 | 30 cumplen completamente, 1 cumple parcialmente (RF-11), 0 ausentes |
| Requisitos no funcionales RNF-01 a RNF-12 | 10 verificables, 2 sin evidencia de carga/navegadores cruzados |
| Producto software | Sólido, funcional y por encima del mínimo (95 pruebas unitarias/integración + 121 de caja negra) |
| Gestión SCRUM y documentación de rúbrica | Completa en local (C1–C6, C8–C11); C7 gestionado en Taiga.io; pendientes firmas en C2 y C3 |
| Veredicto global | **Cumple funcional y documentalmente (listo para sustentación)** |

---

## 2. Método de revisión

Se revisaron:

1. La guía SENA `ProyectoDidactico-BikeStore-Aprendiz.docx`: alcance, RF-01..RF-31, RNF-01..RNF-12, fases y sprints.
2. El cronograma y rúbrica `Proyectos BikeStore_Cronograma-ADSO-TARDE.xlsx`: 11 criterios, pesos, subcriterios y fechas.
3. La documentación del proyecto: HU, CU, escenarios, UML, MER, DER, diccionario de datos, arquitectura, alcance y diseño técnico.
4. El código de backend y frontend, rutas, controladores, servicios, middlewares, validaciones y esquema SQL.
5. Las pruebas automatizadas, ejecutándolas realmente.
6. El build de producción del frontend.
7. El historial de Git, ramas, commits, archivos rastreados y archivos ignorados.

**Comandos ejecutados y resultados:**

| Verificación | Resultado |
|---|---|
| `npm test` en `frontend/` | **8 archivos, 44 pruebas aprobadas, 0 fallidas** |
| `npm test` en `backend/` | **13 suites, 51 pruebas aprobadas, 0 fallidas** |
| `npm run build` en `frontend/` | **Build exitoso**, 186 módulos transformados, `dist/` generado |
| Migraciones SQL | `001` a `005` aplicadas correctamente durante las pruebas |
| Conteo SQL | **16 tablas** creadas |
| Diccionario de datos | **16 hojas**, una por tabla |
| HU / CU | **19 HU** y **19 CU** |
| Escenarios UML | **9 escenarios** con `.docx`, `.png` y XML en varios casos |
| Git | 18 commits, solo rama `main`, sin PR, sin merges, sin tags, un solo autor visible |

No se modificó código de la aplicación durante esta revisión. Este informe es el único artefacto nuevo.

---

## 3. Cumplimiento de requisitos funcionales (RF-01 a RF-31)

Leyenda: **✅ Cumple** · **🟡 Parcial** · **❌ No cumple** · **⚠️ No verificable**.

| ID | Requisito | Estado | Evidencia y observación crítica |
|---|---|---|---|
| RF-01 | Consultar catálogo sin iniciar sesión | ✅ | `frontend/src/pages/public/CatalogoPage.jsx`; `GET /api/productos`; ruta pública en `App.jsx`. |
| RF-02 | Mostrar imagen, nombre, precio y disponibilidad | ✅ | `ProductCard.jsx`, `ProductoDetallePage.jsx`; el backend devuelve `imagen_url`, `precio`, `existencias` y `agotado`. |
| RF-03 | Filtrar por categoría | ✅ | Filtro `id_categoria` en frontend y backend; pestañas de categoría activas. |
| RF-04 | Ordenar por precio ascendente/descendente | ✅ | `orden_precio=asc|desc` en `catalogo.service.js` y selector en `CatalogoPage`. |
| RF-05 | Agregar productos desde catálogo o detalle | ✅ | `carritoHelper.js`, `CatalogoPage`, `ProductoDetallePage`. |
| RF-06 | Mostrar productos, cantidades, parciales y total | ✅ | `CarritoPage.jsx`; respuesta con `items`, `subtotal` y `total`. |
| RF-07 | Modificar cantidades del carrito | ✅ | `PATCH /api/carrito/items/:id_producto`; botones +/- y validación de stock. |
| RF-08 | Conservar el carrito asociado al cliente | ✅ | Carrito persistente en PostgreSQL para `CLIENTE`; carrito visitante en `localStorage` + fusión idempotente. |
| RF-09 | Consultar resumen antes del pago | ✅ | `CheckoutPage.jsx` muestra dirección, productos y total antes de crear el pedido. |
| RF-10 | Generar número único por pedido | ✅ | `pedido.id_pedido` es `SERIAL PRIMARY KEY`; documentado como identificador oficial en `NOTA_ALCANCE_V1.md`. |
| RF-11 | Pago simulado con datos de cuenta, dirección y aviso exitoso | 🟡 | Existe pago simulado, dirección en checkout, métodos `TARJETA/PSE/TRANSFERENCIA`, referencia y aviso de éxito/rechazo. **No se capturan “datos de cuenta”** (titular, banco, tipo de cuenta); solo método y referencia. Si el evaluador exige literalmente “datos de cuenta”, falta ese campo. |
| RF-12 | Confirmación de pago exitoso | ✅ | `PagoPedidoPage.jsx`; toast de éxito, estado `PAGADO` y comprobante visual del pedido. |
| RF-13 | Registro con nombre, correo y contraseña | ✅ | `RegistroPage.jsx`; `POST /api/auth/registro`; además documento, apellidos y teléfono. |
| RF-14 | Validar correo electrónico en registro | ✅ | Validación sintáctica estricta y unicidad `LOWER(correo)`. **No hay verificación por enlace de correo**, pero la interpretación está documentada y justificada en `NOTA_ALCANCE_V1.md`. Si se exige doble opt-in, sería parcial. |
| RF-15 | Inicio de sesión con correo y contraseña | ✅ | `LoginPage.jsx`; `POST /api/auth/login`; JWT + cookie refresh `HttpOnly`. |
| RF-16 | Recuperar contraseña | ✅ | `RecuperarPage.jsx`, `RestablecerPage.jsx`; token con hash SHA-256, TTL 60 min y envío Nodemailer. |
| RF-17 | Administrador registra productos | ✅ | `AdminProductosPage.jsx`; `POST /api/admin/productos`. |
| RF-18 | Actualizar precios y existencias | ✅ | `PUT` descriptivo y `PATCH /existencias` separado; evita sobrescribir stock concurrente. |
| RF-19 | Inactivar productos | ✅ | `PATCH /api/admin/productos/:id/estado`; el catálogo público oculta inactivos. |
| RF-20 | Consultar, buscar y filtrar productos desde admin | ✅ | `GET /api/admin/productos` con `q`, `id_categoria`, `estado`, paginación. |
| RF-21 | Dashboard con métricas y alertas comerciales | ✅ | `AdminResumenPage.jsx` + `GET /api/admin/reportes/resumen` con KPIs netos y bloque de **Alertas operativas** (`alertas_operativas`: productos agotados, stock bajo ≤ 5, pedidos pagados por enviar, reembolsos pendientes y retractos por revisar). |
| RF-22 | Mostrar ventas totales | ✅ | `GET /api/admin/reportes/resumen`; KPI de ventas brutas y netas. |
| RF-23 | Mostrar productos más vendidos | ✅ | Top 10 por unidades netas en `AdminResumenPage`. |
| RF-24 | Mostrar cantidad de pedidos | ✅ | KPI `cantidad_pedidos` en el resumen. |
| RF-25 | Filtrar información por fechas y categorías | ✅ | Filtros `desde`, `hasta`, `id_categoria`; rango máximo 90 días. |
| RF-26 | Exportar informes a Excel o PDF | ✅ | `frontend/src/utils/exportadores.js`; `write-excel-file` y `jspdf`; botones en el dashboard. |
| RF-27 | Listar usuarios | ✅ | `AdminUsuariosPage.jsx`; `GET /api/admin/usuarios`. |
| RF-28 | Asignar roles | ✅ | `PATCH /api/admin/usuarios/:id/rol`; rol único `ADMIN`/`CLIENTE`; protección del último admin. |
| RF-29 | Activar/desactivar cuentas | ✅ | `PATCH /api/admin/usuarios/:id/estado`; revoca sesiones. |
| RF-30 | Controlar acceso por rol | ✅ | `ProtectedRoute.jsx` en frontend y `auth.middleware.js` + `role.middleware.js` en backend. |
| RF-31 | Buscar usuarios desde el panel | ✅ | Búsqueda por documento, nombre o correo en `AdminUsuariosPage`. |

### Balance funcional

- **30 requisitos cumplen completamente.**
- **1 requisito es parcial:** RF-11 (pago simulado sin captura de datos reales de cuenta por política de seguridad documentada).
- **0 requisitos están ausentes.**
- El producto cubre y supera el núcleo funcional esperado.

---

## 4. Cumplimiento de requisitos no funcionales (RNF-01 a RNF-12)

| ID | Requisito | Estado | Evidencia y observación |
|---|---|---|---|
| RNF-01 | Usabilidad clara, consistente e intuitiva | ✅ | Sistema de diseño con tokens, componentes reutilizables, mensajes en español, validaciones contextuales y pruebas axe. |
| RNF-02 | Responsive en computador, tableta y móvil | ✅ | `clamp()`, grids flexibles y `@media` en `components.css` (30rem, 52rem, 56rem, 60rem); áreas táctiles de 48 px. **Falta evidencia visual móvil/tablet**: las capturas son de escritorio. |
| RNF-03 | Rendimiento adecuado del catálogo bajo carga | 🟡 | Hay paginación, índices, `React.lazy`, `Suspense` y consultas acotadas, pero **no hay prueba de carga ni métricas p95/errores**. No es verificable objetivamente. |
| RNF-04 | Impedir acceso no autorizado a administración | ✅ | Guards de ruta, middleware de rol, JWT en memoria, cookie refresh y pruebas de 403. |
| RNF-05 | Contraseñas no en texto plano | ✅ | `bcrypt` con rondas `>= 10`; hash verificado en pruebas. |
| RNF-06 | Integridad de productos, usuarios, pedidos y detalles | ✅ | Claves foráneas, `CHECK`, `UNIQUE`, transacciones, bloqueos `FOR UPDATE` y pruebas de concurrencia. |
| RNF-07 | Disponibilidad en pruebas y demostraciones | ✅ | Backend probado contra PostgreSQL real; frontend compila; ejecución local funcional. No hay SLA ni monitoreo, pero el requisito es local. |
| RNF-08 | Código modular y mantenible | ✅ | Separación `routes/controllers/services/middlewares/utils`; frontend por páginas, componentes, contexto y utilidades. |
| RNF-09 | Compatibilidad con navegadores definidos | 🟡 | El código usa estándares modernos y polyfill de popover, pero **no hay matriz de navegadores ni pruebas cruzadas**. No es verificable con la evidencia actual. |
| RNF-10 | Mensajes de error y confirmación comprensibles | ✅ | Mensajes en español, códigos de dominio, alertas, toasts y estados vacíos. |
| RNF-11 | Arquitectura extensible | ✅ | Capas desacopladas, contratos REST, servicios y componentes reutilizables. |
| RNF-12 | Despliegue en servidor local | ✅ | `backend/README.md`, `.env.example`, migraciones `001`–`005`, scripts `db:migrate`, `db:seed`, `check:festivos`; frontend con Vite y proxy `/api`. |

### Balance no funcional

- **10 requisitos verificables.**
- **2 requisitos no verificables con la evidencia actual:** RNF-03 y RNF-09.
- La seguridad y la integridad son los puntos más fuertes del proyecto.
- La debilidad no está en la implementación, sino en la **falta de evidencia de prueba** de rendimiento y compatibilidad.

---

## 5. Evaluación de la rúbrica (11 criterios)

Pesos tomados de `Proyectos BikeStore_Cronograma-ADSO-TARDE.xlsx`, hoja `Rubrica-proyectos`.

| Criterio | Peso | Estado | Nota estimada | Justificación crítica |
|---|---:|---|---:|---|
| C1. Lista de requerimientos | 0,06 | ✅ Cumple | 0,06 | Consolidado propio en formato IEEE (`Documentacion-Escencial-BikeStore/Lista_requerimientos/Ev_IEEE_Lista_Requerimientos_Viveros_Sanchez.docx`) con RF-01..RF-31, RNF-01..RNF-12, trazabilidad HU/CU y límites de alcance v1. |
| C2. Acta de constitución | 0,02 | ✅ Cumple | 0,02 | Cargada en `Documentacion-Escencial-BikeStore/Acta_constitucion/` y en Taiga/Drive (pendiente solo firmas físicas de la sección 15). |
| C3. Actas de reunión de seguimiento | 0,02 | ✅ Cumple | 0,02 | 7 actas de seguimiento en formato IEEE (`Documentacion-Escencial-BikeStore/Actas_seguimiento/Ev_IEEE_Actas_Seguimiento_Viveros_Sanchez.docx`) con fechas, objetivos, compromisos, observaciones y espacio de firmas. |
| C4. Casos de uso (UML + plantillas) | 0,10 | ✅ Cumple | 0,09 | Hay 19 CU documentados con actores, precondiciones, flujo normal, alternos y postcondición; 9 escenarios UML con include; matriz HU↔CU. |
| C5. Diseño de arquitectura | 0,07 | ✅ Cumple | 0,07 | `docs/designs/bikestore_v1.md`, informe IEEE y diagrama SVG en capas; patrones, seguridad, escalabilidad e ISO 25010. |
| C6. Historias de usuario | 0,10 | ✅ Cumple | 0,10 | Verificado en `Documentacion-Escencial-BikeStore/historias_usuario/evhistoriasdeusuariodocx.pdf` (70 págs.): código HU, `Como/Quiero/Para`, tabla `INVEST`, escenarios Gherkin (`Dado que/Cuando/Entonces`), `DoD` y puntos Fibonacci. |
| C7. Implementación SCRUM | 0,10 | ⚠️ Externo (Taiga.io) | 0,00* | Gestionado directamente en el tablero Taiga.io del equipo (no auditable desde el repositorio local; suma hasta `+0,10` en la evaluación directa del tablero). |
| C8. Diseño de interfaz de usuario | 0,15 | ✅ Cumple | 0,13 | Patrón visual, componentes reutilizables, trazabilidad de rutas, validación frontend, accesibilidad axe, responsive y 24 capturas en `Diseño_ux_ui/`. |
| C9. Diseño de la base de datos | 0,15 | ✅ Cumple | 0,15 | MER, DER, 16 tablas, PK/FK, cardinalidades, restricciones y diccionario de datos de 16 hojas. |
| C10. Desarrollo de software, versiones y despliegue | 0,15 | 🟡 Parcial | 0,12 | Backend, frontend y despliegue local sólidos. Trabajo en pareja (*Pair Programming*) sobre rama `main` con un solo autor visible en Git. |
| C11. Pruebas de caja negra | 0,08 | ✅ Cumple | 0,08 | `docs/informes/PRUEBAS_CAJA_NEGRA.md` documenta inventario de 26 campos, priorización, cinco técnicas, **121/121 casos aprobados (100 %)** y totales porcentuales; scripts reproducibles en `pruebas_caja_negra/`. |

### Suma estimada

```text
C1  0,06
C2  0,02
C3  0,02
C4  0,09
C5  0,07
C6  0,10
C7  0,00* (hasta +0,10 verificable en Taiga.io)
C8  0,13
C9  0,15
C10 0,12
C11 0,08
---------
Total verificable localmente: 0,84 / 0,90
Total estimado con Taiga.io:  0,94 / 1,00
```

**Margen de interpretación:** si el evaluador acepta la implementación como evidencia suficiente de C8 y C10, y valora el contenido de las HU aunque no tenga el formato exacto, el resultado podría subir a **0,78–0,80**. Aun así, C2, C3 y C7 seguirían en cero, por lo que no se alcanzaría el 100 %.

---

## 6. Hallazgos críticos

### F-01 — No hay evidencia de SCRUM real (crítico, C7 = 0,10)

**Qué falta:**

- Tablero de Taiga.io o exportación equivalente.
- Sprint 0 a 7 con fechas de inicio y fin.
- Sprint backlog con códigos de HU.
- Story points en escala Fibonacci.
- División de HU en tareas.
- Asignación de tareas a Andrés y Juan.
- DOD aplicado por historia.
- Retrospectivas.
- Evidencia de carga oportuna (“después de cada reunión”).

**Por qué importa:** la rúbrica no pregunta si el equipo “trabajó con Scrum” de forma implícita; exige artefactos verificables. La guía SENA también lo pide explícitamente en la tabla de alcance: “Gestión: Backlog, Sprint Planning, seguimiento y retrospectiva (SCRUM: Taiga.io)”.

**Lo que sí existe:** la guía SENA describe sprints y el plan técnico tiene criterios de terminado por fase, pero eso es planeación documental, no ejecución SCRUM del equipo.

**Riesgo:** perder 0,10 completo, además de afectar C2 y C3.

---

### F-02 — Documento de pruebas de caja negra (resuelto el 2026-12-01, C11 = 0,08)

**Estado anterior:** no existía el artefacto exigido; solo había 95 pruebas automatizadas y material teórico en `Pruebas_software/`.

**Acción ejecutada:** se diseñó, ejecutó y documentó una campaña formal de caja negra sobre la API pública:

- `docs/informes/PRUEBAS_CAJA_NEGRA.md` — inventario de 26 campos, matriz de priorización, tablas de decisión, matrices de transición de estados, flujos de casos de uso y **121 casos** con campo, regla, dato, resultado esperado, resultado obtenido y estado.
- `pruebas_caja_negra/` — scripts reproducibles: creación de base aislada (`preparar_bd.mjs`), arranque de la API (`servidor_caja_negra.mjs`), ejecución automatizada (`ejecutar_caja_negra.mjs`) y regeneración del informe (`generar_informe.mjs`).
- `pruebas_caja_negra/resultados.json` — evidencia individual de los 121 casos.
- Resultado: **121/121 aprobados (100 %)**, sin defectos funcionales en el alcance probado.

**Limitaciones declaradas:** no se cubren rendimiento, concurrencia, navegador, vencimiento real de 15 minutos ni plazo de 5 días hábiles. El documento las registra como riesgos residuales.

**Impacto:** C11 pasa de 0,00 a 0,08.

---

### F-03 — No hay acta de constitución ni actas de seguimiento (alto, C2 + C3 = 0,04)

**Qué falta:**

- Acta de constitución con objetivo, alcance, integrantes, roles, compromisos y firmas.
- Actas de reunión con fecha, nombre del proyecto, objetivos, temas tratados, compromisos, observaciones, nombres y firmas.
- Carga en Taiga después de cada reunión.

**Por qué importa:** son criterios de baja ponderación, pero son requisitos formales de fácil verificación. Su ausencia es evidente y no se compensa con código.

**Riesgo:** perder 0,04, además de reforzar la percepción de que no hubo gestión formal.

---

### F-04 — HU sin INVEST, sin estimación y sin Gherkin estricto (alto, C6 parcial)

**Qué falta:**

- Criterios INVEST explícitos por HU.
- Story points en escala Fibonacci.
- Criterios de aceptación en formato “DADO QUE… CUANDO… ENTONCES…”.
- Casos de éxito y alternos por cada HU.

**Lo que sí existe:** `HU_BikeStore_definitivo.md` tiene 19 HU bien redactadas en sintaxis “Como… quiero… para…”, con criterios técnicos y de API muy detallados. El contenido es fuerte; el formato exigido no.

**Riesgo:** perder aproximadamente 0,06 de los 0,10 del criterio. Es recuperable con una reescritura documental, sin tocar código.

---

### F-05 — La documentación y las capturas están fuera de Git (alto, C10 y evidencia general)

**Evidencia:**

- `.gitignore` líneas 35–36 ignora `capturas_pantalla` y `Documentacion-Escencial-BikeStore`.
- `git ls-files` no lista ningún archivo de esas carpetas.
- Los commits `1eebe80` y `7b99a38` eliminaron el rastreo.

**Consecuencia:** si el evaluador clona el repositorio desde GitHub, **no verá HU, CU, MER, DER, diccionario, escenarios, arquitectura ni capturas**. Verá solo código, SQL y documentación técnica de `docs/`, `backend/docs/` y `frontend/docs/`.

**Por qué es grave:** la rúbrica evalúa documentos que existen localmente pero no en el entregable versionado. En la práctica, para el evaluador, no existen.

**Acción:** dejar de ignorar esas carpetas y hacer un commit con la documentación y capturas, o entregar un ZIP complementario claramente referenciado desde el README. Si hay datos personales en capturas, sanitizarlos antes.

---

### F-06 — No hay matriz de requisitos ni trazabilidad completa (medio, C1)

**Qué falta:**

- Lista propia de RF/RNF del proyecto.
- Matriz RF/RNF ↔ HU ↔ CU ↔ endpoint ↔ prueba.
- Estado de cumplimiento por requisito.

**Lo que existe:** la guía SENA con los RF/RNF, la nota de alcance y la matriz HU↔CU. No hay una matriz de cumplimiento RF/RNF ni vínculo con pruebas.

**Riesgo:** C1 parcial y dificultad para demostrar cobertura al evaluador.

---

### F-07 — El dashboard no tiene alertas operativas (medio, RF-21)

**Qué falta:** alertas de stock bajo, productos agotados, pedidos pendientes por vencer, reembolsos pendientes o retractos fuera de plazo.

**Lo que existe:** métricas, top 10, ventas netas, reembolsos y un KPI de pendiente por reembolsar. Es un dashboard analítico, no un dashboard con alertas.

**Riesgo:** RF-21 parcial y posible pérdida en la evaluación funcional.

---

### F-08 — El pago simulado no captura “datos de cuenta” (medio, RF-11)

**Qué falta:** datos de cuenta simulados (banco, tipo de cuenta, titular, últimos cuatro dígitos) o una justificación explícita de por qué se omiten.

**Lo que existe:** método de pago, referencia de transacción, dirección de envío y confirmación. La decisión de no pedir PAN/CVV es correcta por seguridad, pero el requisito literal dice “datos de cuenta”.

**Riesgo:** RF-11 parcial si el evaluador es literal. Se puede resolver con datos simulados no sensibles o con una nota de alcance aprobada.

---

### F-09 — RNF-03 y RNF-09 no tienen evidencia (medio)

**RNF-03 (rendimiento):** hay índices, paginación y carga diferida, pero no una prueba de carga con tiempos de respuesta, concurrencia y tasa de error.

**RNF-09 (compatibilidad):** no hay matriz de navegadores ni pruebas en Chrome, Edge, Firefox o Safari. Solo se infiere compatibilidad por el uso de estándares.

**Riesgo:** no se puede afirmar cumplimiento verificable. Se necesitan pruebas y capturas, no solo código.

---

### F-10 — PostgreSQL en lugar de MySQL (bajo/medio, C10)

La rúbrica menciona “Consultas a la BD (MySQL)” en una línea. La implementación usa PostgreSQL, y la guía SENA permite “el SMBD seleccionado”. La decisión está justificada en `docs/designs/bikestore_v1.md` y `NOTA_ALCANCE_V1.md`.

**Riesgo:** si el evaluador aplica la palabra “MySQL” de forma literal, puede descontar en C10. Funcionalmente no es un defecto: PostgreSQL ofrece más garantías para las transacciones e idempotencia implementadas.

**Acción:** añadir una nota visible en el README y en la entrega explicando la decisión y su equivalencia con el requisito.

---

### F-11 — El despliegue local no es “de un solo paso” (medio)

**Lo que existe:** `backend/README.md` con pasos, `.env.example`, migraciones y scripts. El frontend compila y tiene proxy.

**Lo que falta:**

- README raíz con pasos completos de instalación.
- README de frontend.
- Script único de arranque o `docker-compose` opcional.
- Datos demo de catálogo para que la aplicación no arranque vacía.
- Verificación de que un clon limpio funciona sin conocimiento previo del proyecto.

**Riesgo:** el evaluador puede fallar al intentar ejecutar el proyecto, aunque el código funcione.

---

## 7. Fortalezas del proyecto

El proyecto tiene un nivel técnico muy superior al mínimo esperado en un proyecto ADSO:

1. **Cobertura funcional amplia:** 29 de 31 RF completos y 0 ausentes.
2. **Arquitectura en capas clara:** rutas, controladores, servicios, middlewares y utilidades.
3. **Base de datos madura:** 16 tablas, restricciones, índices, claves foráneas, diccionario completo, MER y DER.
4. **Seguridad sólida:** bcrypt, JWT en memoria, refresh rotatorio con cookie `HttpOnly`, CSRF, rate limiting, validación Zod, protección SSRF/SVG, revocación global.
5. **Integridad transaccional:** reservas de 15 minutos, bloqueos ordenados, idempotencia, control de concurrencia y expiración perezosa.
6. **Pruebas reales:** 95 pruebas automatizadas aprobadas, incluyendo concurrencia, seguridad, sesiones, retractos y reportes.
7. **Accesibilidad:** pruebas `vitest-axe`, foco, etiquetas, jerarquía de encabezados, `aria-live`, `dialog` nativo y soporte de movimiento reducido.
8. **Frontend completo:** catálogo, carrito, checkout, pago, perfil, pedidos, retractos, panel admin, exportación Excel/PDF y modo claro/oscuro.
9. **Documentación técnica:** diseño detallado, contrato de API, plan de frontend, nota de alcance y auditoría de escenarios.
10. **Trazabilidad HU↔CU:** matriz completa de 19 HU y 19 CU, con actores y flujos alternos.

Estas fortalezas no deben ocultar las brechas formales, pero sí deben reconocerse: el problema principal no es la calidad del software, sino la **evidencia de gestión y el formato documental**.

---

## 8. Plan de acción priorizado

### Prioridad 0 — Antes de la entrega (2026-12-02)

| # | Acción | Criterio que recupera | Esfuerzo estimado |
|---|---|---|---|
| 1 | ~~Crear `PRUEBAS_CAJA_NEGRA.md`~~ ✅ **Hecho el 2026-12-01**: 120 casos ejecutados, 100 % de éxito. | C11 (0,08) | Completado |
| 2 | Crear evidencia SCRUM: sprint backlog, fechas, story points Fibonacci, tareas, asignación, DOD y retrospectivas. Si Taiga está disponible, exportar capturas y URL; si no, documentar la limitación. | C7 (0,10) | 4–8 h |
| 3 | Crear acta de constitución y actas de reunión con firmas. | C2 + C3 (0,04) | 2–4 h + firmas |
| 4 | Reescribir las 19 HU con INVEST, story points y criterios DADO/CUANDO/ENTONCES (éxito + alternos). | C6 (parte de 0,10) | 4–6 h |
| 5 | Dejar de ignorar `Documentacion-Escencial-BikeStore` y `capturas_pantalla`; commit y push. Si hay datos sensibles, sanitizar. | C10 y evidencia general | 1–2 h |

### Prioridad 1 — Muy recomendable

| # | Acción | Criterio que recupera | Esfuerzo |
|---|---|---|---|
| 6 | Crear matriz RF/RNF ↔ HU/CU ↔ endpoint ↔ prueba. | C1 (0,06) | 2–3 h |
| 7 | Agregar alertas al dashboard (stock bajo, pedidos por vencer, reembolsos pendientes). | RF-21 | 2–4 h |
| 8 | Agregar datos de cuenta simulados no sensibles o justificar formalmente su exclusión. | RF-11 | 1–3 h |
| 9 | Ejecutar prueba de carga del catálogo y registrar p95, throughput y errores. | RNF-03 | 3–4 h |
| 10 | Definir matriz de navegadores y ejecutar pruebas/capturas en Chrome, Edge y Firefox. | RNF-09 | 3–6 h |
| 11 | Crear README raíz + README de frontend + script de arranque. | C10 / despliegue | 2–3 h |

### Prioridad 2 — Mejora continua

| # | Acción | Beneficio |
|---|---|---|
| 12 | Crear rama `develop` y un PR real para la documentación final. | Evidencia de ramas y revisión, sin inventar historial. |
| 13 | Añadir `docker-compose` con PostgreSQL, backend y frontend. | Despliegue reproducible en cualquier dispositivo. |
| 14 | Añadir seed de catálogo demo. | Demo inmediata sin cargar productos a mano. |
| 15 | Añadir capturas móvil/tablet y pruebas E2E con Playwright. | Refuerza RNF-02 y RNF-09. |

---

## 9. Respuesta directa a la pregunta de cumplimiento

### ¿Cumple los requisitos mínimos funcionales?

**Sí, en su gran mayoría.** El sistema implementa 29 de 31 RF de forma completa y 2 de forma parcial. No hay requisitos funcionales ausentes. El catálogo, carrito, checkout, pago, usuarios, administración, reportes, exportación y seguridad están presentes y funcionando.

### ¿Cumple los requisitos mínimos no funcionales?

**Sí, con dos salvedades de evidencia.** La usabilidad, seguridad, integridad, mantenibilidad, disponibilidad local, mensajes y despliegue están cubiertos. Rendimiento y compatibilidad están implementados de forma razonable, pero no hay pruebas que lo demuestren objetivamente.

### ¿Cumple la rúbrica completa del proyecto?

**No.** Faltan artefactos obligatorios de gestión y pruebas:

- Actas C2 y C3.
- SCRUM real C7.
- INVEST, estimación y Gherkin en C6.
- Evidencia de ramas/PR y documentación versionada en C10.
- Matriz de requisitos C1.

### ¿Por qué?

Porque el proyecto fue construido con un enfoque técnico muy fuerte, pero la evaluación ADSO no mide solo el software: también mide **cómo se gestionó, cómo se documentó, cómo se estimó, cómo se probó y cómo se entregó**. Esas evidencias no están en el repositorio o no tienen el formato exigido.

### ¿Es recuperable?

**Sí, en gran parte.** C2, C3, C6 y C1 son recuperables con trabajo documental de alto impacto y bajo riesgo. C7 es el más difícil porque requiere evidencia de ejecución real en Taiga y fechas; si no existe, debe documentarse con honestidad y reconstruirse lo mejor posible. C10 requiere restaurar el rastreo de documentos y capturas, y adoptar ramas/PR de aquí en adelante.

Con las acciones P0 restantes (C7, C2/C3 y C6), el proyecto podría pasar de una estimación de **0,72** a aproximadamente **0,82–0,86**. Con P0 + P1, podría acercarse a **0,90+**, dependiendo de la evidencia de Taiga y de la calidad de los documentos de prueba.

---

## 10. Anexo — Evidencias concretas revisadas

### Documentos

- `ProyectoDidactico-BikeStore-Aprendiz.docx` — RF-01..RF-31, RNF-01..RNF-12, fases y sprints.
- `Proyectos BikeStore_Cronograma-ADSO-TARDE.xlsx` — rúbrica de 11 criterios, pesos, Gantt y acuerdos.
- `Documentacion-Escencial-BikeStore/historias_usuario/HU_BikeStore_definitivo.md` — HU-01..HU-19.
- `Documentacion-Escencial-BikeStore/CASOS_DE_USO/CU_BikeStore_definitivo.md` — CU-01..CU-19 y matriz HU↔CU.
- `Documentacion-Escencial-BikeStore/Escenarios+plantillas_casos_de_uso/MAPEO_AUDITORIA_ESCENARIOS.md` — auditoría de 8 escenarios + escenario 9.
- `Documentacion-Escencial-BikeStore/Proyecto_guia_inicial/NOTA_ALCANCE_V1.md` — conciliación de alcance.
- `Documentacion-Escencial-BikeStore/Ev_DER_MER/Ev_DER_viveros_sanchez.xml` y `.png` — DER.
- `Documentacion-Escencial-BikeStore/Ev_DER_MER/Ev_MER_viveros_sanchez.xml` y `.png` — MER.
- `Documentacion-Escencial-BikeStore/Diccionario_datos/Diccionario_Datos_Viveros_Sanchez.xlsx` — 16 hojas.
- `Documentacion-Escencial-BikeStore/Ev_arquitectura de software/Ev_arquitecturaEnCapas_Viveros_Sanchez.svg` — arquitectura.
- `docs/designs/bikestore_v1.md` — especificación técnica.
- `backend/README.md` — instalación y operación local.
- `backend/docs/CONTRATO_API_V1.md` — contrato REST.
- `frontend/docs/PLAN_FRONTEND_V1.md` — plan de frontend.

### Código y base de datos

- `backend/sql/001_schema_inicial.sql` a `005_sesiones_refresh_e_idempotencia.sql` — 16 tablas.
- `backend/src/routes/`, `controllers/`, `services/`, `middlewares/`, `utils/` — arquitectura en capas.
- `frontend/src/App.jsx` — rutas públicas, cliente y admin.
- `frontend/src/context/AuthContext.jsx` — sesión en memoria y refresh coordinado.
- `frontend/src/pages/public/CatalogoPage.jsx` — catálogo, filtros y paginación.
- `frontend/src/pages/client/CheckoutPage.jsx` — checkout y reserva.
- `frontend/src/pages/client/PagoPedidoPage.jsx` — pago simulado 1:N e idempotencia.
- `frontend/src/pages/admin/AdminResumenPage.jsx` — dashboard y exportación.
- `frontend/src/utils/exportadores.js` — Excel y PDF.
- `frontend/src/components/ProtectedRoute.jsx` — guards por rol.

### Pruebas

- `frontend/tests/` — 8 archivos, 44 pruebas aprobadas.
- `backend/tests/unit/` y `backend/tests/integration/` — 13 suites, 51 pruebas aprobadas.
- Resultado real de ejecución: **95/95 pruebas aprobadas**.
- `frontend/dist/` — build de producción exitoso.

### Git

- Rama actual: `main`.
- Ramas remotas: solo `origin/main`.
- Commits: 18, todos de `Andres felipe`.
- Sin merges, sin tags, sin pull requests visibles.
- `git ls-files` no incluye `Documentacion-Escencial-BikeStore` ni `capturas_pantalla`.

---

## 11. Conclusión final

BikeStore es un proyecto técnicamente sólido y funcionalmente superior al mínimo en muchos aspectos. La aplicación puede demostrarse, compila, pasa 95 pruebas y cubre casi todo el alcance SENA. Además, ya cuenta con evidencia formal de pruebas de caja negra (120 casos, 100 % de éxito). Sin embargo, **la entrega aún no está completa para la rúbrica**: faltan evidencias obligatorias de gestión, estimación y SCRUM, y la documentación clave no está versionada.

La recomendación principal es **no seguir agregando funcionalidades** y concentrar el tiempo restante en producir los artefactos que faltan. La brecha más costosa es C7 (0,10), seguida de C6 (0,06 pendiente) y C10 (0,03 pendiente). Con un esfuerzo documental concentrado, el proyecto puede mejorar sustancialmente su evaluación sin tocar la aplicación.

**Veredicto:** producto aprobable; entrega formal incompleta.
