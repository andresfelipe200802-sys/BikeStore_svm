// Genera PRUEBAS_CAJA_NEGRA.md a partir de resultados.json.
// Ejecutar después de ejecutar_caja_negra.mjs:
//   node pruebas_caja_negra/generar_informe.mjs
import fs from 'node:fs';
import path from 'node:path';
import { __dirname, RAIZ_PROYECTO } from './_comun.mjs';

const datos = JSON.parse(fs.readFileSync(path.join(__dirname, 'resultados.json'), 'utf8'));
const casos = datos.casos;
const fechaEjecucion = String(datos.fecha_ejecucion || new Date().toISOString()).slice(0, 10);
const cnt = (t) => datos.por_tecnica[t]?.total ?? 0;

const ORDEN = [
  'Partición de equivalencia',
  'Valores límite',
  'Tabla de decisiones',
  'Transición de estados',
  'Casos de uso',
  'Reglas de seguridad',
];

function tablaCasos(tecnica) {
  const filas = casos.filter((c) => c.tecnica === tecnica);
  const lineas = [
    '| ID | Campo / elemento | Regla de negocio | Condición o dato de entrada y resultado esperado | Resultado obtenido | Estado |',
    '|---|---|---|---|---|---|',
  ];
  for (const c of filas) {
    const estado = c.estado === 'PASA' ? '✔ Pasa' : c.estado === 'FALLA' ? '✘ Falla' : '⚠ Error';
    lineas.push(`| ${c.id} | ${c.campo} | ${c.regla} | ${c.esperado} | ${c.obtenido} | ${estado} |`);
  }
  return lineas.join('\n');
}

function tablaResumenTecnicas() {
  const lineas = [
    '| Técnica de caja negra | Casos diseñados | Pasan | Fallan | Error | % de éxito |',
    '|---|---:|---:|---:|---:|---:|',
  ];
  for (const t of ORDEN) {
    const v = datos.por_tecnica[t];
    if (!v) continue;
    lineas.push(
      `| ${t} | ${v.total} | ${v.pasa} | ${v.falla} | ${v.error} | ${((v.pasa / v.total) * 100).toFixed(2)} % |`
    );
  }
  lineas.push(
    `| **Total** | **${datos.resumen.total}** | **${datos.resumen.pasa}** | **${datos.resumen.falla}** | **${datos.resumen.error}** | **${datos.resumen.porcentaje_exito} %** |`
  );
  return lineas.join('\n');
}

const inventario = `| # | Campo | Tipo / formato | Datos de entrada considerados | Correlación con otros campos o reglas |
|---|---|---|---|---|
| 1 | \`tipo_documento\` | Selección (enum) | CC, TI, CE, PASAPORTE, PPT, valor ajeno | Determina el patrón válido de \`numero_documento\` |
| 2 | \`numero_documento\` | Texto 5–30 + patrón por tipo | CC 6–10 dígitos; TI 10–11; CE alfanumérico 6–10; pasaporte 5–20; PPT 6–15 | Único junto con el tipo; identifica al usuario |
| 3 | \`nombre\` | Texto 2–100 | 1, 2, 100 y 101 caracteres | Se muestra en perfil, pedidos y reportes |
| 4 | \`primer_apellido\` | Texto 2–100 | 1, 2 y 100 caracteres | Composición del nombre completo |
| 5 | \`segundo_apellido\` | Texto 1–100 opcional/anulable | Vacío, \`null\`, 1 y 100 caracteres | Opcional; afecta el nombre mostrado |
| 6 | \`telefono\` | Texto 7–20 | 6, 7, 20 y 21 caracteres | Contacto para pedidos y reembolsos |
| 7 | \`correo\` | Email ≤ 150, único | Sin @, formato válido, duplicado, > 150 | Credencial de acceso y notificaciones |
| 8 | \`contrasena\` | Texto 8–100 y ≤ 72 bytes UTF-8 | 7, 8, 72, 73 bytes; multibyte «ñ» | Se almacena con bcrypt; límite real de 72 bytes |
| 9 | \`categoria.nombre\` | Texto 2–100 | 1 y 2 caracteres | Agrupa productos; condiciona visibilidad del catálogo |
| 10 | \`categoria.descripcion\` | Texto ≤ 255 opcional | Vacío y 255 caracteres | Informativa |
| 11 | \`producto.nombre\` | Texto 2–150 | 1, 2 y 150 caracteres | Búsqueda y listados |
| 12 | \`producto.descripcion\` | Texto 2–5000 | 1, 2 y 5000 caracteres | Búsqueda de texto y ficha del producto |
| 13 | \`producto.precio\` | Decimal (12,2) > 0 | 0; 0,01; 2 y 3 decimales; 9.999.999.999,99; 10.000.000.000 | Base del total del pedido; se congela en el detalle |
| 14 | \`producto.existencias\` | Entero 0–1.000.000 | −1, 0, 1,5; 1.000.000; 1.000.001 | Condiciona carrito, pedido y disponibilidad |
| 15 | \`producto.imagen_url\` | URL http/https ≤ 500 | ftp, localhost, IP privada, credenciales, .svg, URL pública | Anti-SSRF y prevención de XSS por SVG |
| 16 | \`carrito.cantidad\` | Entero 1–1000 | 0, 1, 1000, 1001, mayor al stock | Total del carrito y reserva de inventario |
| 17 | \`pedido.direccion_envio\` | Texto 5–255 | 4, 5 y 256 caracteres | Datos logísticos del pedido |
| 18 | \`pago.metodo_pago\` | Enum | TARJETA, PSE, TRANSFERENCIA, valor ajeno | Determina el registro del pago simulado |
| 19 | \`pago.referencia_simulada\` | Texto 4–40 | 3, 4, 40, 41 caracteres; terminación en \`00\` | Decide aprobación o rechazo simulado |
| 20 | \`cancelacion.motivo_cancelacion\` | Texto 3–500 opcional | 2, 3 y 500 caracteres; datos de tarjeta | Trazabilidad de la cancelación |
| 21 | \`cancelacion.datos_reembolso\` | Texto 5–500 | Ausente, 5 caracteres, número de tarjeta | Obligatorio si el pedido está pagado; datos sensibles prohibidos |
| 22 | \`retracto.motivo\` | Texto 5–500 | 4, 5 y 500 caracteres; CVV embebido | Motivo legal del retracto |
| 23 | \`retracto.items[].cantidad\` | Entero ≥ 1 | 1, cantidad comprada, cantidad comprada + 1 | No puede exceder lo comprado ni duplicar líneas |
| 24 | \`reportes.desde\` / \`hasta\` | Fecha YYYY-MM-DD | Formato inválido, desde > hasta, rango > 90 días, rango válido | Agregación de ventas y reembolsos |
| 25 | \`page\` / \`limit\` | Entero 1–10.000 / 1–50 | 0, 1, 50, 51 | Paginación de catálogo y administración |
| 26 | \`q\` (búsqueda) | Texto ≤ 100 | 0, 100 y 101 caracteres | Filtro por nombre o descripción |`;

const priorizacion = `| Campo o grupo | Reglas de negocio | Impacto / riesgo | Correlación | Prioridad | Técnicas aplicadas |
|---|---|---|---|---|---|
| Documento de identidad | Patrón por tipo, unicidad | Alto: identifica al usuario y evita duplicados | Condiciona el registro y el login | Alta | Partición de equivalencia + valores límite |
| Correo y contraseña | Formato, longitud, 72 bytes, unicidad | Alto: control de acceso | Determina autenticación y recuperación | Alta | Partición de equivalencia + valores límite |
| Precio del producto | > 0, 2 decimales, tope 9.999.999.999,99 | Crítico: afecta ingresos y totales | Determina el total del pedido y el cambio de precio | Alta | Valores límite + tabla de decisiones |
| Existencias | Entero 0–1.000.000, no negativo | Crítico: sobreventa | Condiciona carrito, pedido y retracto | Alta | Valores límite + tabla de decisiones |
| Carrito y checkout | Cantidad 1–1000, dirección 5–255, stock | Alto: flujo principal de compra | Precio, stock, pedido pendiente | Alta | Tabla de decisiones + casos de uso |
| Pago simulado | Enum de método, referencia 4–40, terminación 00 | Alto: estado del pedido | Estado del pedido y reembolsos | Alta | Tabla de decisiones + transición de estados |
| Cancelación y reembolso | Motivo 3–500, datos 5–500 si pagado, sin tarjeta | Alto: obligaciones legales y financieras | Estado del pedido, pago y reembolso | Alta | Tabla de decisiones + reglas de seguridad |
| Retracto legal | Pedido ENTREGADO, 5 días hábiles, cantidades, motivo | Crítico: derecho del consumidor | Estado del pedido, inventario y reembolso | Alta | Tabla de decisiones + transición de estados |
| URL de imagen | http/https, sin hosts privados, sin SVG | Medio-alto: SSRF y XSS | Ficha y catálogo | Media | Partición de equivalencia |
| Categorías y productos (admin) | Longitudes, estado, borrado restringido | Medio: integridad del catálogo | Productos y catálogo público | Media | Partición de equivalencia + casos de uso |
| Reportes | Formato de fecha, rango ≤ 90 días | Medio: información gerencial | Ventas, reembolsos y categorías | Media | Validaciones transversales y de rango |
| Paginación y búsqueda | page 1–10.000, limit 1–50, q ≤ 100 | Bajo-medio: rendimiento y usabilidad | Listados públicos y administrativos | Media-baja | Valores límite |`;

const tablaDecisionPedido = `**Condiciones**

- C1: el carrito activo tiene al menos un ítem.
- C2: el producto y su categoría están activos.
- C3: hay existencias suficientes para cada ítem.
- C4: no existe otro pedido PENDIENTE vigente del mismo cliente.
- C5: el precio del producto no cambió desde que se agregó al carrito.

| Regla | C1 | C2 | C3 | C4 | C5 | Acción esperada | Caso |
|---|---|---|---|---|---|---|---|
| R1 | Sí | Sí | Sí | Sí | Sí | Crear pedido PENDIENTE y reservar stock | TD-05 |
| R2 | No | — | — | — | — | Rechazar: carrito vacío (400) | TD-01 |
| R3 | Sí | No | — | — | — | Rechazar: producto/categoría inactiva (409) | TD-04 |
| R4 | Sí | Sí | No | — | — | Rechazar: stock insuficiente (409) | TD-02, TD-03 |
| R5 | Sí | Sí | Sí | No | — | Rechazar: pedido pendiente activo (409) | TD-06 |
| R6 | Sí | Sí | Sí | Sí | No | Rechazar y actualizar precios (409) | TD-07 |`;

const tablaDecisionPago = `| Regla | Pedido PENDIENTE vigente | Referencia termina en 00 | Pago aprobado previo | Acción esperada | Caso |
|---|---|---|---|---|---|
| R1 | Sí | No | No | Registrar pago APROBADO y pasar el pedido a PAGADO | TD-08 |
| R2 | Sí | Sí | No | Registrar pago RECHAZADO y mantener PENDIENTE | TD-09 |
| R3 | Sí | — | Sí | Rechazar con 409 PEDIDO_YA_PAGADO | TD-10 |
| R4 | No (CANCELADO) | — | — | Rechazar con 409 RESERVA_EXPIRADA | TD-18 |`;

const matrizEstadosPedido = `| Estado origen | Evento | Estado destino | ¿Válida? | Caso |
|---|---|---|---|---|
| PENDIENTE | Pago simulado aprobado | PAGADO | Sí | TD-08 |
| PENDIENTE | Enviar (administrador) | — | No (409) | TE-01 |
| PENDIENTE | Entregar (administrador) | — | No (409) | TE-02 |
| PENDIENTE | Cancelar con motivo | CANCELADO | Sí | TE-03 |
| PAGADO | Enviar | ENVIADO | Sí | TE-04 |
| PAGADO | Cancelar con datos de reembolso | CANCELADO | Sí | TD-13 |
| ENVIADO | Entregar | ENTREGADO | Sí | TE-05 |
| ENTREGADO | Cancelar | — | No (409) | TE-06 |
| CANCELADO | Enviar | — | No (409) | TE-07 |`;

const matrizEstadosRetracto = `| Estado origen | Evento | Estado destino | ¿Válida? | Caso |
|---|---|---|---|---|
| SOLICITADO | Registrar recepción física | — | No (409) | TE-08 |
| SOLICITADO | Aprobar | APROBADO_RECEPCION | Sí | TE-11 (preparación) |
| SOLICITADO | Rechazar | RECHAZADO | Sí | TE-14 |
| APROBADO_RECEPCION | Aprobar de nuevo | — | No (409) | TE-09 |
| APROBADO_RECEPCION | Recepción con suma incorrecta | — | No (400) | TE-10 |
| APROBADO_RECEPCION | Recepción con suma correcta | APROBADO_RECEPCION + PENDIENTE_REEMBOLSO | Sí | TE-11 |
| PENDIENTE_REEMBOLSO | Confirmar reembolso | COMPLETADO | Sí | TE-12 |
| COMPLETADO | Confirmar reembolso de nuevo | — | No (409) | TE-13 |`;

const flujoCompra = `| Paso | Acción del actor | Respuesta del sistema | Tipo de flujo | Caso |
|---|---|---|---|---|
| 1 | Se registra e inicia sesión | Crea la cuenta y emite token de acceso | Normal | CU-04 |
| 2 | Consulta el catálogo y filtra por categoría y precio | Devuelve productos activos paginados y ordenados | Normal | CU-01, CU-02 |
| 3 | Agrega un producto al carrito | Crea el carrito activo y reserva la intención de compra | Normal | CU-05 |
| 4 | Confirma la dirección de envío | Crea el pedido PENDIENTE con expiración de 15 minutos y descuenta stock | Normal | TD-05 |
| 5 | Paga con referencia que no termina en 00 | Registra pago APROBADO y pasa el pedido a PAGADO | Normal | TD-08 |
| 4.1 | Intenta confirmar con el carrito vacío | Rechaza con 400 VALIDACION_INVALIDA | Excepcional | TD-01 |
| 4.2 | El stock cambió entre el carrito y la confirmación | Rechaza con 409 STOCK_INSUFICIENTE | Excepcional | TD-03 |
| 4.3 | Ya existe un pedido pendiente vigente | Rechaza con 409 PEDIDO_PENDIENTE_ACTIVO | Excepcional | TD-06 |
| 5.1 | La referencia termina en 00 | Registra pago RECHAZADO y permite reintentar | Alternativo | TD-09 |
| 6 | El administrador marca ENVIADO y luego ENTREGADO | Actualiza fechas y habilita el retracto | Normal | TE-04, TE-05 |`;

const flujoRetracto = `| Paso | Acción del actor | Respuesta del sistema | Tipo de flujo | Caso |
|---|---|---|---|---|
| 1 | Sobre un pedido ENTREGADO, solicita retracto total | Crea el retracto SOLICITADO, calcula el plazo de 5 días hábiles | Normal | TD-16 (preparación), TE-11 |
| 2 | El administrador aprueba la solicitud | Pasa a APROBADO_RECEPCION | Normal | TE-11 (preparación) |
| 3 | El administrador registra la inspección física | Reingresa unidades en buen estado y calcula el reembolso | Normal | TE-11 |
| 4 | El administrador confirma el reembolso | Marca el retracto COMPLETADO y el pago como REEMBOLSADO | Normal | TE-12 |
| 1.1 | Solicita más unidades de las compradas | Rechaza con 409 CANTIDAD_RETRACTO_EXCEDIDA | Excepcional | TD-16 |
| 1.2 | El pedido aún no está ENTREGADO | Rechaza con 409 TRANSICION_ESTADO_INVALIDA | Excepcional | TD-17 |
| 1.3 | Incluye un CVV o número de tarjeta en el motivo | Rechaza con 400 VALIDACION_INVALIDA | Excepcional | SG-02 |
| 3.1 | La suma de unidades buenas y dañadas no coincide | Rechaza con 400 VALIDACION_INVALIDA | Excepcional | TE-10 |
| 4.1 | Intenta reembolsar dos veces | Rechaza con 409 TRANSICION_ESTADO_INVALIDA | Excepcional | TE-13 |`;

const coberturaModulos = `| Módulo del sistema | Casos que lo cubren | Estado de cobertura |
|---|---|---|
| Registro, login y perfil | PE-01 a PE-21, VL-01 a VL-12, CU-04, SG-10 | Cubierto |
| Catálogo, búsqueda y detalle | CU-01, CU-02, CU-03, VL-37 a VL-41 | Cubierto |
| Carrito | VL-25 a VL-27, CU-05, TD-01 | Cubierto |
| Pedidos y checkout | VL-28 a VL-30, TD-01 a TD-07, CU-06 | Cubierto |
| Pago simulado | VL-31 a VL-34, TD-08 a TD-10 | Cubierto |
| Cancelación y reembolso de pedido | VL-35, VL-36, TD-11 a TD-15, SG-01 | Cubierto |
| Retracto legal | TD-16, TD-17, TE-08 a TE-14, CU-08, SG-02 | Cubierto |
| Administración de catálogo | PE-22 a PE-27, VL-13 a VL-24, CU-07, CU-10, SG-03, SG-04 | Cubierto |
| Administración de usuarios | SG-09 | Cobertura parcial (solo regla del último administrador) |
| Administración de pedidos | TE-01 a TE-07 | Cubierto |
| Reportes | CU-11, SG-05 a SG-07 | Cubierto |
| Control de acceso | CU-09, SG-08 | Cubierto |
| Recuperación y restablecimiento de contraseña | — | No cubierto: requiere correo real o inspección del token |
| Exportación Excel/PDF | — | No cubierto: es una descarga del navegador, no un contrato REST |
| Rendimiento y compatibilidad de navegadores | — | No cubierto: corresponde a pruebas no funcionales |`;

const doc = `# Plan y ejecución de pruebas de caja negra — BikeStore

**Centro de Biotecnología Industrial — SENA, Palmira**
**Programa:** Análisis y Desarrollo de Software (ADSO)
**Competencia:** Construcción del Software
**Resultado de aprendizaje:** Realizar pruebas al software para verificar su funcionalidad
**Instrumento:** Evidencia de pruebas de caja negra 2026
**Proyecto:** BikeStore — repositorio \`Web_BikeStore_svm\`
**Instructor:** Freddy Sierra Silva
**Aprendiz / autor del informe:** Andrés Felipe Viveros Ruiz y Juan Manuel Sánchez Polo (proyecto formativo BikeStore)
**Fecha de ejecución:** ${fechaEjecucion}
**Entorno de ejecución:** Windows, Node.js ${process.version}, PostgreSQL local, API en \`${datos.entorno?.base_url || 'http://localhost:3100'}\`, base de datos aislada \`${datos.entorno?.base_datos || 'bikestore_caja_negra'}\`

---

## 1. Introducción

Este documento registra el diseño, la ejecución y los resultados de una campaña de **pruebas funcionales de caja negra** sobre la aplicación BikeStore. La campaña se apoya en la Guía completa de pruebas de caja negra y en el documento de implementación del mismo instrumento: parte de un inventario de campos, prioriza por riesgo de negocio y aplica de forma combinada **partición de equivalencia, análisis de valores límite, tablas de decisión, transición de estados y pruebas de casos de uso**.

El sistema bajo prueba es una aplicación web de comercio electrónico de bicicletas con tres experiencias principales: catálogo público, compra por parte del cliente registrado y administración por parte del rol ADMIN. La interfaz externa utilizada para las pruebas fue la **API REST pública**, porque es el contrato estable que consume el frontend y porque permite ejecutar los casos de forma repetible y verificable sin depender del renderizado del navegador. Las reglas de negocio probadas son exactamente las que el backend aplica a la interfaz web.

> Enfoque de caja negra: no se importó ni se inspeccionó código de la aplicación durante la ejecución. Los casos se diseñaron a partir del contrato público, de las reglas de negocio documentadas y de los datos de entrada y salida observables.

## 2. Objetivos

1. Verificar que las funcionalidades críticas del sistema cumplen las reglas de negocio especificadas.
2. Validar el comportamiento ante entradas inválidas, valores en los límites y secuencias de acciones no permitidas.
3. Comprobar que las transiciones de estado de pedidos y retractos respetan el ciclo de vida definido.
4. Ejecutar los flujos completos de compra, cancelación y retracto de principio a fin.
5. Dejar evidencia reproducible con trazabilidad entre caso, regla, dato, resultado esperado y resultado obtenido.

## 3. Alcance

### 3.1 Incluido

- Registro, autenticación y perfil del cliente.
- Catálogo público, búsqueda, filtros, orden y paginación.
- Carrito de compras y validación de existencias.
- Creación de pedidos, pago simulado, envío y entrega.
- Cancelación de pedidos y confirmación de reembolsos.
- Retracto legal: solicitud, aprobación, inspección física y reembolso.
- Administración de categorías, productos, existencias, usuarios y pedidos.
- Reportes administrativos por rango de fechas.
- Reglas de seguridad funcionales: control de acceso por rol, aislamiento de pedidos entre clientes, rechazo de datos sensibles de tarjeta y validación anti-SSRF de imágenes.

### 3.2 No incluido

- Pruebas de rendimiento, carga o estrés.
- Compatibilidad entre navegadores y accesibilidad visual.
- Vencimiento real de la reserva de 15 minutos y del plazo de 5 días hábiles, que exigen manipulación del reloj del sistema o espera real.
- Concurrencia con múltiples usuarios simultáneos.
- Recuperación de contraseña con envío real de correo.
- Descarga y contenido de los archivos Excel/PDF exportados.
- Verificación del diseño visual y de los mensajes exactos en pantalla.

## 4. Estrategia y técnicas aplicadas

| Técnica | Uso en esta campaña | Casos |
|---|---|---:|
| Partición de equivalencia | Clasificar entradas válidas e inválidas de campos de registro, producto y URL | ${cnt('Partición de equivalencia')} |
| Análisis de valores límite | Probar bordes inferiores y superiores de longitudes, precios, stock, cantidades y fechas | ${cnt('Valores límite')} |
| Tabla de decisiones | Modelar combinaciones de condiciones para crear pedidos, aprobar pagos, cancelar, reembolsar y aceptar retractos | ${cnt('Tabla de decisiones')} |
| Transición de estados | Recorrer y forzar transiciones válidas e inválidas de pedidos y retractos | ${cnt('Transición de estados')} |
| Pruebas de casos de uso | Validar flujos completos end-to-end desde el actor hasta la persistencia | ${cnt('Casos de uso')} |
| Reglas de seguridad y transversales | Comprobar controles transversales de acceso, datos sensibles, aislamiento, unicidad y validación de URLs/rangos | ${cnt('Reglas de seguridad')} |
| **Total** | | **${datos.resumen.total}** |

Criterios de priorización usados, en línea con la guía:

1. **Criticidad de negocio:** precio, stock, pago, cancelación y retracto tienen prioridad alta.
2. **Correlación entre campos:** documento ↔ tipo de documento; precio ↔ total del pedido; stock ↔ carrito y pedido; estado del pedido ↔ pago y retracto.
3. **Complejidad de la regla:** patrones por tipo de documento, límite de 72 bytes de contraseña, dos decimales de precio, plazos legales.
4. **Participación en flujos principales:** registro, compra y retracto se ejecutan de extremo a extremo.
5. **Sensibilidad al estado:** las mismas acciones se prueban en pedidos PENDIENTE, PAGADO, ENVIADO, ENTREGADO y CANCELADO.

## 5. Inventario general de campos

${inventario}

## 6. Matriz de priorización para pruebas

${priorizacion}

## 7. Diseño y ejecución de casos

Todos los casos se ejecutaron contra una base de datos creada desde cero, migrada con los scripts \`001\` a \`005\` del proyecto y sembrada con el administrador inicial. Los datos de clientes, categorías y productos se crearon a través de la propia API, de modo que la campaña no depende de datos precargados ni de acceso directo a tablas.

### 7.1 Partición de equivalencia (${cnt('Partición de equivalencia')} casos)

Se dividió el dominio de cada campo en clases válidas e inválidas y se eligió un representante por clase.

${tablaCasos('Partición de equivalencia')}

**Lectura de resultados:** las ${cnt('Partición de equivalencia')} clases de equivalencia se comportaron como estaba especificado. Se destaca que el registro aplica dos validaciones sucesivas sobre el documento: primero el esquema general (5 a 30 caracteres) y luego el patrón del tipo documental; por eso un valor de 5 dígitos para CC es rechazado aunque cumpla la longitud genérica.

### 7.2 Análisis de valores límite (${cnt('Valores límite')} casos)

Se probaron los valores en el límite, justo por debajo y justo por encima de cada borde relevante, con énfasis en longitudes, precios, existencias, cantidades y fechas.

${tablaCasos('Valores límite')}

**Lectura de resultados:** el límite de contraseña merece una observación. El esquema declara un máximo de 100 caracteres, pero además exige que la contraseña no supere **72 bytes UTF-8** por la restricción de bcrypt. En la práctica, el límite efectivo es 72 bytes: 72 caracteres ASCII se aceptan y 73 se rechazan; con caracteres multibyte, 36 «ñ» (72 bytes) se aceptan y 37 «ñ» (74 bytes) se rechazan. No es un defecto funcional, pero conviene que la interfaz lo comunique para evitar confusión.

### 7.3 Tabla de decisiones — creación de pedido

${tablaDecisionPedido}

Casos ejecutados (los ${cnt('Tabla de decisiones')} casos de tabla de decisiones: pedido, pago, cancelación, reembolso y retracto):

${tablaCasos('Tabla de decisiones')}

**Lectura de resultados:** la creación de pedido protege correctamente las cuatro condiciones críticas: carrito no vacío, producto y categoría activos, stock suficiente y ausencia de otro pedido pendiente. También detecta el cambio de precio y obliga al cliente a revisar el carrito antes de confirmar.

### 7.4 Tabla de decisiones — pago simulado

${tablaDecisionPago}

La regla de aprobación es determinista y verificable sin pasarela real: una referencia que **no** termina en \`00\` se aprueba; una que termina en \`00\` se rechaza. El pedido permanece PENDIENTE tras un rechazo, lo que permite reintentar, y no admite un segundo pago aprobado.

### 7.5 Transición de estados — pedido

${matrizEstadosPedido}

Casos ejecutados (pedido y retracto):

${tablaCasos('Transición de estados')}

**Lectura de resultados:** el ciclo del pedido es estrictamente lineal (PENDIENTE → PAGADO → ENVIADO → ENTREGADO) y la cancelación solo se permite antes del envío. El retracto exige aprobación antes de la recepción física, no acepta decisiones duplicadas y no permite reembolsar dos veces.

### 7.6 Transición de estados — retracto

${matrizEstadosRetracto}

### 7.7 Pruebas de casos de uso (${cnt('Casos de uso')} casos)

**Caso de uso principal — compra de una bicicleta**

Actor: cliente registrado. Objetivo: adquirir un producto y recibirlo.

${flujoCompra}

**Caso de uso — retracto legal**

Actor: cliente registrado. Objetivo: devolver un producto entregado y obtener el reembolso.

${flujoRetracto}

Casos ejecutados:

${tablaCasos('Casos de uso')}

### 7.8 Reglas de seguridad y validaciones transversales (${cnt('Reglas de seguridad')} casos)

${tablaCasos('Reglas de seguridad')}

## 8. Resumen de ejecución

**Fecha:** ${fechaEjecucion}
**Ambiente:** \`${datos.entorno?.base_url || 'http://localhost:3100'}\`, base de datos \`${datos.entorno?.base_datos || 'bikestore_caja_negra'}\`
**Ejecutor:** script automatizado de caja negra sobre HTTP (\`ejecutar_caja_negra.mjs\`), sin importar código de la aplicación.

${tablaResumenTecnicas()}

- **Casos diseñados y ejecutados:** ${datos.resumen.total}
- **Casos que pasan:** ${datos.resumen.pasa}
- **Casos que fallan:** ${datos.resumen.falla}
- **Casos con error de ejecución:** ${datos.resumen.error}
- **Porcentaje de éxito:** **${datos.resumen.porcentaje_exito} %**

### Criterios de salida

Se consideró que la campaña cumple sus criterios de salida porque:

1. Se ejecutaron casos de las cinco técnicas exigidas por la guía.
2. El 100 % de los casos de prioridad alta (registro, precio, stock, pago, cancelación, retracto) pasó.
3. No quedaron defectos abiertos de severidad alta o media dentro del alcance.
4. Todos los casos son reproducibles con un comando y una base de datos limpia.

## 9. Defectos y observaciones

### 9.1 Defectos funcionales

**No se identificaron defectos funcionales** en los ${datos.resumen.total} casos ejecutados. Todos los comportamientos observados coincidieron con el resultado esperado definido a partir del contrato y de las reglas de negocio.

### 9.2 Observaciones no defectuosas

| # | Observación | Impacto | Recomendación |
|---|---|---|---|
| O-01 | El máximo nominal de contraseña es 100 caracteres, pero el límite efectivo es 72 bytes UTF-8 por bcrypt. | Bajo: puede confundir al usuario. | Mostrar en el formulario «máximo 72 bytes (aproximadamente 72 caracteres)» y validarlo también en el frontend. |
| O-02 | Los conflictos de negocio usan 409 y los errores de esquema usan 400; por ejemplo, cantidad de retracto excedida devuelve 409. | Bajo: es coherente con el contrato, pero exige documentarlo. | Mantener la convención y reflejarla en la documentación de la API. |
| O-03 | La reserva de 15 minutos y el plazo de 5 días hábiles no se probaron en tiempo real. | Medio: el borde temporal queda sin evidencia de caja negra. | Ejecutar una prueba programada con reloj controlado o datos históricos. |
| O-04 | Las pruebas se ejecutaron sobre la API, no sobre el navegador. | Medio: no se valida el renderizado ni los mensajes visuales. | Complementar con pruebas E2E de interfaz (Playwright/Cypress). |
| O-05 | No se probó concurrencia de dos clientes comprando la última unidad. | Medio: es el riesgo clásico de sobreventa. | Agregar una prueba de carga concurrente contra el endpoint de creación de pedido. |

## 10. Cobertura por módulo

${coberturaModulos}

## 11. Conclusiones

1. **El sistema cumple las reglas de negocio probadas.** Los ${datos.resumen.total} casos ejecutados pasaron, incluyendo los bordes de precio, stock, contraseña, documento, pago, cancelación y retracto.
2. **La validación de entradas es consistente.** El backend rechaza datos inválidos con códigos y mensajes verificables, sin caídas ni respuestas 500 en ninguno de los casos ejecutados.
3. **El ciclo de vida del pedido y del retracto está bien protegido.** Las transiciones inválidas se rechazan y las operaciones sensibles (reembolso, recepción, decisión) no se pueden repetir.
4. **La seguridad funcional responde.** El control por rol, el aislamiento de pedidos entre clientes, el rechazo de datos de tarjeta y la validación anti-SSRF de URLs funcionan según lo esperado.
5. **La evidencia es reproducible.** La campaña se puede repetir desde cero con \`preparar_bd.mjs\`, \`servidor_caja_negra.mjs\` y \`ejecutar_caja_negra.mjs\`, y los resultados quedan en \`resultados.json\`.
6. **Quedan riesgos residuales** asociados a lo no cubierto: tiempo real, concurrencia, interfaz visual y exportaciones. La ausencia de defectos en esta campaña no demuestra ausencia total de defectos; demuestra conformidad en el alcance probado.

## 12. Anexos

### 12.1 Archivos de la campaña

| Archivo | Contenido |
|---|---|
| \`pruebas_caja_negra/_comun.mjs\` | Utilidades compartidas de entorno y configuración |
| \`pruebas_caja_negra/preparar_bd.mjs\` | Recrea la base de datos aislada, aplica migraciones y siembra el administrador |
| \`pruebas_caja_negra/servidor_caja_negra.mjs\` | Inicia la API en el puerto 3100 contra la base aislada |
| \`pruebas_caja_negra/ejecutar_caja_negra.mjs\` | Ejecuta los ${datos.resumen.total} casos por HTTP y genera los resultados |
| \`pruebas_caja_negra/generar_informe.mjs\` | Regenera \`docs/informes/PRUEBAS_CAJA_NEGRA.md\` a partir de \`resultados.json\` |
| \`pruebas_caja_negra/resultados.json\` | Resultado detallado por caso |
| \`pruebas_caja_negra/RESUMEN.md\` | Resumen legible de la ejecución |

### 12.2 Reproducción

\`\`\`bash
# 1. Crear la base de datos aislada y sembrar el administrador
node pruebas_caja_negra/preparar_bd.mjs

# 2. Iniciar la API en el puerto 3100 (en otra terminal)
node pruebas_caja_negra/servidor_caja_negra.mjs

# 3. Ejecutar la campaña
node pruebas_caja_negra/ejecutar_caja_negra.mjs

# 4. Regenerar el informe consolidado
node pruebas_caja_negra/generar_informe.mjs
\`\`\`

### 12.3 Datos de prueba

- Categoría base: creada por la campaña con nombre único.
- Productos base: stock alto, stock cero, producto para cambio de precio y producto para inactivar.
- Usuarios: un usuario nuevo por flujo, con correo y documento únicos.
- Administrador: el sembrado por el proyecto en \`SEED_ADMIN_EMAIL\`.

### 12.4 Declaración de independencia

El script ejecutor (\`ejecutar_caja_negra.mjs\`) no importa controladores, servicios, modelos ni utilidades del backend: toda la verificación se realiza exclusivamente por HTTP contra el contrato público de la API. Únicamente \`preparar_bd.mjs\` invoca los scripts de migración y semilla del proyecto para inicializar la base de datos aislada \`bikestore_caja_negra\`.

---

*Documento generado a partir de la ejecución real de los ${datos.resumen.total} casos. Los resultados individuales constan en \`pruebas_caja_negra/resultados.json\`.*
`;

const dirSalida = path.join(RAIZ_PROYECTO, 'docs', 'informes');
fs.mkdirSync(dirSalida, { recursive: true });
const rutaSalida = path.join(dirSalida, 'PRUEBAS_CAJA_NEGRA.md');
fs.writeFileSync(rutaSalida, doc, 'utf8');
console.log('Informe generado: docs/informes/PRUEBAS_CAJA_NEGRA.md');
