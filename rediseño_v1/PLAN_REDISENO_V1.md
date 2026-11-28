# Plan Maestro de Rediseño Visual, Interactivo y 3D — BikeStore (`rediseño_v1`)

> **Estado:** Planificación aprobada previa a ejecución (no modifica código ni base de datos hasta autorización explícita).  
> **Principio rector:** Transformar la identidad visual y la experiencia interactiva de BikeStore manteniendo **intacta el 100 % de la lógica de negocio, la seguridad (A1/B1, CSRF, CSP, RBAC) y la arquitectura del backend PostgreSQL (16 tablas)**.

---

## 1. Identidad de Marca y Regla Cromática Estricta (`idea2` — 60 / 30 / 10)

Todo el rediseño debe ser estrictamente fiel a la paleta elegida en `ideas_colores/idea2.jpeg` y al propósito de **BikeStore**: una tienda colombiana de ciclismo de alto desempeño, precisa, confiable y transparente (stock en tiempo real, reserva de 15 minutos y derecho de retracto legal de 5 días hábiles).

### 1.1. Distribución obligatoria de color (`frontend/src/styles/tokens.css`)

| Proporción | Rol visual | Valores cromáticos exactos | Uso permitido en BikeStore |
| :---: | :--- | :--- | :--- |
| **60 %** | **Dominante — Negro Carbón / Jet Black** | Lienzo principal `#0B0C0E`, superficies elevadas `#121316`, hover `#1A1C21`, negro puro `#000000` solo en contrastes de profundidad y bordes `rgb(255 255 255 / 0.14)` | Fondo maestro de portada, vitrina del catálogo, sección 3D, barra de navegación, pie de página y tarjetas oscuras de producto. *(Se usa `#0B0C0E` / `#121316` como base operativa para preservar nitidez de bordes y profundidad).* |
| **30 %** | **Secundario — Blanco Puro / Suave** | Blanco `#FFFFFF`, superficie clara operativa `#F8F9FA`, texto secundario sobre oscuro `#C4C7CE`, texto sobre claro `#111216` | Tipografía principal sobre oscuro, bloques editoriales de alto contraste y **superficies limpias de operación crítica** (formularios de registro/login, carrito, checkout, pago, detalle de pedido/retracto y tablas del panel administrativo) para garantizar lectura cómoda y accesibilidad WCAG AA (`>= 4.5:1`). |
| **10 %** | **Acento — Naranja Vibrante (*Flame Orange*)** | Naranja principal `#FE5101`, hover `#E04600`, brillo sutil `rgb(254 81 1 / 0.22)` | Botones principales (*Explorar bicicletas*, *Agregar al carrito*, *Confirmar pedido*, *Pagar*), indicadores activos del selector, anillos de foco (`:focus-visible`), acentos mecánicos en la rueda/3D y distintivos clave. *(Prohibido abusar del naranja en fondos extensos para no saturar la vista).* |

### 1.2. Fidelidad de marca
* Se conserva el logotipo aprobado **`BS / Plato-Cadena` + `BIKESTORE`** adaptado al esquema `#FFFFFF` + `#FE5101` sobre `#0B0C0E` (y versión contrastada sobre claro si aplica) en `Navbar`, `Footer` y `favicon.svg`.
* Los colores semánticos de estado (`PAGADO`, `PENDIENTE`, `CANCELADO`, `APROBADO`, `RECHAZADO`, `Agotado`) se mantienen legibles con icono + texto, evitando que el naranja `#FE5101` se confunda con errores críticos (`#DC2626`).

---

## 2. Alcance del Rediseño Visual, Movimientos Interactivos y 3D

*(Reemplaza la idea previa de videos pesados por animaciones reactivas, vectores y 3D en navegador sin depender de créditos externos ni penalizar el tiempo de carga).*

### 2.1. Portada y Hero Interactivo 3D (`InicioPage.jsx` + componente 3D dedicado)
* **Escena Hero 3D / Interactiva:**
  * Escena principal sobre fondo `#0B0C0E` con iluminación de estudio sutil y acentos `#FE5101`, integrando un **visor 3D interactivo** (Three.js / WebGL con geometría procedural/optimizada o escena 3D ligera interactiva al mover el cursor/arrastrar) acompañado de **respaldo automático CSS 3D / SVG** para dispositivos sin aceleración WebGL o con `prefers-reduced-motion: reduce`.
  * Tipografía contundente en blanco `#FFFFFF` con marca `BIKESTORE`, descripción breve de propuesta de valor y botón principal naranja `#FE5101` (**«Explorar bicicletas»**).
  * **Secciones inferiores al hacer scroll:**
    1. **Lo más recomendado / Destacados de tienda** (conectado a productos reales del backend).
    2. **Sellos de confianza y operación BikeStore** (reserva atómica de inventario de 15 min, envíos rastreables y derecho de retracto legal de 5 días hábiles).
    3. **Footer institucional de marca** (`@bikestore`, rutas acordes al rol y enlaces rápidos).

### 2.2. Animación de Carga y Transición de Acceso con Rueda de Bicicleta (`CargadorPagina`, `LoginPage`, `RegistroPage`)
* **Rueda vectorizada animada por código (SVG + CSS/WAAPI):**
  * Al abrir ingreso/registro o durante estados de carga, los componentes de la llanta (aro, radios, buje central naranja `#FE5101` y neumático) se ensamblan desde el centro (~`0.8–1.0 s`), giran suavemente si hay validación en curso y se expanden/abren dejando visible el formulario limpio en blanco/negro de alto contraste.
  * Incluye respeto estricto a `prefers-reduced-motion: reduce` y nunca bloquea ni retrasa el botón de envío si el usuario interactúa de inmediato.

### 2.3. Catálogo Interactivo (`especificaciones2` + `especificaciones3`) y Despiece 3D al Hacer Scroll
* **Vitrina principal deslizable (`especificaciones2`):**
  * Bicicleta seleccionada protagonista en el centro sobre fondo `#0B0C0E` con marca de agua tipográfica sutil, nombre, categoría y precio en grande.
  * **Tira inferior horizontal de miniaturas** (sin flechas invasivas como navegación principal): al hacer clic en cualquier bicicleta a la izquierda o derecha de la activa, la nueva bicicleta entra **deslizándose direccionalmente** hacia el centro desde el lado correspondiente (izquierda → centro o derecha → centro), con soporte táctil (*swipe*) y navegación por teclado.
  * **Productos agotados (`existencias === 0`):** siguen visibles en la vitrina y grilla, pero muestran un sello/candado visual claro de **«Agotado — No disponible temporalmente»** y deshabilitan la compra, aprovechando directamente la bandera `agotado` que ya entrega el backend.
* **Panel de características sin tapar la bicicleta (`especificaciones3`):**
  * Bloques técnicos limpios alrededor/debajo del modelo mostrando los datos actuales del producto (*precio, categoría, existencias disponibles, descripción y estado*), **sin superponer texto sobre la imagen de la bicicleta**.
  * Incluye **filtros rápidos** (categoría, búsqueda, rango de precio, «solo disponibles») y **comparador rápido lado a lado** entre 2 bicicletas seleccionadas.
* **Sección inferior interactiva «Despiece 3D al hacer scroll»:**
  * Debajo de la vitrina comercial, una sección demostrativa fija (*sticky* durante el tramo de scroll) presenta una bicicleta insignia interactiva que, conforme el usuario baja o sube el scroll (y con inclinación 3D al mover el puntero), **se separa en sus componentes clave** (frenos hidráulicos, suspensión delantera, cuadro, transmisión y ruedas), iluminando tarjetas técnicas laterales con acento `#FE5101` sin cubrir la geometría.

### 2.4. Coherencia en Todas las Vistas Privadas y Administrativas
* Actualización uniforme de `PerfilPage`, `CarritoPage`, `CheckoutPage`, `MisPedidosPage`, `DetallePedidoPage`, `PagoPedidoPage`, `MisRetractosPage`, `RetractoDetallePage`, `SolicitarRetractoPage` y las 6 vistas de `/admin/*` a la paleta **60 % carbón / 30 % blanco legible / 10 % `#FE5101`**, manteniendo intactos los flujos, contratos Zod `.strict()`, `Idempotency-Key` UUID y tablas/exportadores Excel y PDF.

---

## 3. Reglas Inamovibles de Protección de Lógica, Seguridad y Rendimiento

1. **Cero regresiones en Backend (`backend/`):** No se alteran rutas API, migración `005` (16 tablas), sesiones `bikestore_rt` (`HttpOnly` + `SameSite=Lax`), CSRF (`Origin` + `X-Requested-With`), `Idempotency-Key`, bloqueos transaccionales ni validaciones `imagenUrl` anti-SVG/SSRF.
2. **CSP (`frontend/index.html` y `vite.config.js`):** Cualquier motor 3D/animación (por ejemplo Three.js si se instala) debe operar **sin `eval()`, sin `new Function()` y sin scripts inline** (`script-src 'self'`), y manteniendo `0` `data:font/` en CSS (`assetsInlineLimit: 0`).
3. **Rendimiento y Code-Splitting:** Las escenas 3D pesadas deben cargarse de forma diferida (`React.lazy` + `Suspense`) o progresiva para no degradar el LCP inicial ni el tamaño del bundle principal.
4. **Accesibilidad (`vitest-axe`):** Todo componente nuevo (carrusel deslizable, comparador, candado de agotados, visor 3D, loader de rueda) debe mantener navegación por teclado, `aria-live` donde aplique, contraste WCAG AA y `0` violaciones `axe-core`.

---

## 4. División del Trabajo y Separación Estricta en Dos Fases

> **REGLA CRÍTICA DE EJECUCIÓN:** La **Fase 1** y la **Fase 2** **NO pueden mezclarse ni ejecutarse en paralelo**. La Fase 2 comienza **únicamente** cuando todos los hitos de la Fase 1 hayan terminado y superado sus verificaciones continuas.
>
> *(Nota operativa sobre modelos en `/swarm`: al momento de lanzar el swarm se consultará `swarm{action:"models", all:true}` para mapear exactamente los identificadores `Claude Opus 5.5`, `Gemini 4 Carbon`, `Gemini 4 Neon` y `Gemini 4 Hydrogen`. Si algún nombre exacto difiere o no estuviera disponible en el catálogo activo del servidor, se informará antes de sustituirlo).*

### FASE 1 — Construcción Iterativa + Verificación Continua de Seguridad y Lógica

En Fase 1 trabajan dos roles coordinados hito por hito (nunca sobre el mismo archivo al mismo tiempo):

| Rol en Fase 1 | Modelo asignado | Propiedad / Responsabilidad | Criterio de compuerta entre hitos |
| :--- | :--- | :--- | :--- |
| **Agente de Diseño e Implementación Visual** | **Claude Opus 5.5** | Modifica exclusivamente `frontend/` (`tokens.css`, componentes 3D/interactivos, rueda SVG, Hero, catálogo `especificaciones2`+`3`, comparador, vistas cliente/shared/admin, pruebas UI/accesibilidad). | Entrega cada hito limpio, sin advertencias de compilación ni violaciones a la regla 60/30/10 `idea2`. |
| **Agente Auditor de Seguridad, Lógica y Regresiones** | **Gemini 4 Carbon** | **Solo lectura sobre código fuente** + ejecución de pruebas/ataques tras **cada hito** construido por Claude Opus 5.5. | **Bloquea el paso al siguiente hito** si detecta fugas de sesión/lógica, errores CSP, fallos de idempotencia, regresiones en pruebas (`44/44` backend, `38+` frontend) o desvíos del backend. |

#### Hitos secuenciales de la Fase 1
1. **Hito 1.1 — Tokens `idea2` (`60/30/10`), Logo, Tipografía y Rueda SVG:**
   * *Claude Opus 5.5:* migra `tokens.css` y estilos base a `#0B0C0E` / `#FFFFFF` / `#FE5101`, adapta el logo `BS`, implementa la rueda SVG animada de carga/login/registro.
   * *Gemini 4 Carbon:* verifica `npm test` + `npm run build`, contraste WCAG AA, `vitest-axe`, comportamiento de login/registro + fusión de carrito visitante con `Idempotency-Key` UUID y cero fugas de `bikestore_rt` / JWT.
2. **Hito 1.2 — Portada Hero 3D / Interactiva y Secciones de Marca:**
   * *Claude Opus 5.5:* implementa la escena 3D/interactiva del Hero con fallback CSS/SVG, botón «Explorar bicicletas», bloque de recomendados, sellos de confianza y footer `@bikestore`.
   * *Gemini 4 Carbon:* ataca rutas, verifica ausencia de errores CSP (`script-src 'self'`), rendimiento del bundle (`React.lazy`), recarga silenciosa F5 (`POST /api/auth/refresh`), `prefers-reduced-motion` y enlaces de navegación por rol.
3. **Hito 1.3 — Catálogo Deslizable (`especificaciones2`+`3`), Agotados, Comparador y Despiece 3D por Scroll:**
   * *Claude Opus 5.5:* implementa la vitrina con desplazamiento direccional izquierda/derecha, especificaciones fuera de la bici, bloqueo visual en agotados, comparador lado a lado, filtros y sección de despiece 3D por scroll.
   * *Gemini 4 Carbon:* verifica sincronización real con stock PostgreSQL, bloqueo efectivo de compra en agotados (`409 STOCK_INSUFICIENTE` / UI deshabilitada), pruebas con payloads XSS en descripciones/búsquedas (`ILIKE %/_`), y todas las pruebas unitarias/integración.
4. **Hito 1.4 — Unificación Visual de Vistas Cliente, Compartidas y Admin (`idea2`):**
   * *Claude Opus 5.5:* aplica la paleta `60/30/10` en carrito, checkout, pagos, pedidos, retractos, perfil y las 6 pantallas admin, más pruebas `flujosCriticosUi` y `accesibilidad`.
   * *Gemini 4 Carbon:* ejecuta batería completa end-to-end (`backend` + `frontend` + `build` + ataques CSRF/SSRF/SVG/JWT/idempotencia en checkout, pago `00`, cancelación, `volver-al-carrito` y retractos).

---

### FASE 2 — Auditoría Final Independiente con Dos Agentes Sin Memoria *(Solo al cerrar Fase 1 al 100 %)*

Una vez cerrada y aprobada toda la **Fase 1**, se lanzan **dos agentes completamente nuevos y sin memoria previa** (sin heredar historial de conversación ni contexto de Fase 1; reciben únicamente la URL/repositorio compilado y los requisitos de prueba):

| Rol en Fase 2 (Sin Memoria) | Modelo asignado | Enfoque de ataque y búsqueda de fallos | Entregable |
| :--- | :--- | :--- | :--- |
| **Agente Atacante A — Seguridad, Lógica y Estrés** | **Gemini 4 Neon** | Ataca de forma hostil todo el sitio desde navegador y peticiones directas: CSRF (`Origin`/`X-Requested-With`), rotación/reúso de refresh tokens, carreras paralelas en carrito/checkout/pago/`volver-al-carrito`, bypasses SSRF/SVG/XSS, escalación de roles (`CLIENTE` → `/admin`), manipulación de parámetros URL y recargas F5 bajo estrés. | Reporte de vulnerabilidades, fallos funcionales o confirmación `0` brechas. |
| **Agente Atacante B — UI/UX, Fidelidad `idea2`, 3D, A11y y Rendimiento** | **Gemini 4 Hydrogen** | Inspecciona visual e interactivamente todas las pantallas en Chrome (escritorio, móvil y zoom 200 %): valida cumplimiento estricto 60 % `#0B0C0E` / 30 % `#FFFFFF` / 10 % `#FE5101`, fluidez de la escena 3D y despiece por scroll, ausencia de solapamientos (sticky header/toasts), mensajes de error claros, SEO (`robots.txt`/`sitemap.xml`/`noindex`), consola limpia (`0` CSP/JS) y accesibilidad Lighthouse/`axe`. | Reporte de fallos visuales, UX, rendimiento o mejoras detectadas. |

* **Cierre tras Fase 2:** Todo hallazgo crítico o medio reportado por **Gemini 4 Neon** o **Gemini 4 Hydrogen** se corrige y se re-verifica antes de actualizar la documentación (`PLAN_FRONTEND_V1.md`, `REGISTRO_CAMBIOS.md`) y declarar el rediseño terminado.

---

## 5. Verificación Final Esperada para Aprobar el Proyecto
* **Backend:** `100 %` de pruebas aprobadas en PostgreSQL real sin modificaciones de lógica crítica.
* **Frontend:** `100 %` de pruebas Vitest + `vitest-axe` aprobadas y `vite build` sin errores ni violaciones CSP.
* **Navegador real (Chrome):** `0` errores en consola/CSP, `0` fallos de seguridad, fidelidad cromática `idea2` (`#0B0C0E` / `#FFFFFF` / `#FE5101`) verificada en todas las rutas y animaciones 3D/interactivas fluidas.
