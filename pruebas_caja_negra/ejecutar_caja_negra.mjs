// Campaña de pruebas de caja negra de BikeStore.
// Interactúa SOLO por HTTP contra la API pública (sin importar código interno).
// Requisitos: base de datos recreada con preparar_bd.mjs y servidor en el puerto 3100.
// Ejecutar: node pruebas_caja_negra/ejecutar_caja_negra.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { BASE_URL, __dirname, leerEnvBackend } from './_comun.mjs';

const resultados = [];
let secuencia = 0;

// ---------- Infraestructura HTTP ----------
async function api(method, ruta, { token, body, headers = {} } = {}) {
  const res = await fetch(`${BASE_URL}${ruta}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, body: json };
}

function describir(r) {
  return `HTTP ${r.status}${r.body?.codigo ? ` / ${r.body.codigo}` : ''}`;
}

async function caso(meta, fn) {
  try {
    const r = await fn();
    resultados.push({
      ...meta,
      estado: r.ok ? 'PASA' : 'FALLA',
      obtenido: r.actual,
      observacion: r.nota || '',
    });
  } catch (e) {
    resultados.push({ ...meta, estado: 'ERROR', obtenido: `Excepción del caso: ${e.message}`, observacion: '' });
  }
}

const cumple = (cond, actual, nota = '') => ({ ok: Boolean(cond), actual, nota });
const uuid = () => crypto.randomUUID();

// ---------- Datos y utilidades de negocio ----------
function datosRegistro(over = {}) {
  secuencia += 1;
  return {
    tipo_documento: 'CC',
    numero_documento: String(1000000000 + secuencia),
    nombre: 'Aprendiz',
    primer_apellido: 'BikeStore',
    telefono: '3001234567',
    correo: `caja.negra.${Date.now()}.${secuencia}@example.com`,
    contrasena: 'ClaveSegura123',
    ...over,
  };
}

async function registrar(over = {}) {
  const payload = datosRegistro(over);
  const r = await api('POST', '/api/auth/registro', { body: payload });
  return { r, payload };
}

async function login(correo, contrasena) {
  const r = await api('POST', '/api/auth/login', { body: { correo, contrasena } });
  return { r, token: r.body?.datos?.token, usuario: r.body?.datos?.usuario };
}

async function usuarioNuevo(over = {}) {
  const { r, payload } = await registrar(over);
  if (r.status !== 201) throw new Error(`fixture de usuario: ${describir(r)}`);
  const l = await login(payload.correo, payload.contrasena);
  if (!l.token) throw new Error(`fixture de login: ${describir(l.r)}`);
  return { payload, usuario: r.body.datos, token: l.token };
}

let adminToken = null;
let catId = null;
let prodBase = null;
let prodCero = null;
let prodPrecio = null;
let prodInactivo = null;

async function crearCategoria(nombre) {
  const r = await api('POST', '/api/admin/categorias', {
    token: adminToken,
    body: { nombre, descripcion: 'Categoría creada para la campaña de caja negra' },
  });
  return r;
}

async function crearProducto(over = {}) {
  const r = await api('POST', '/api/admin/productos', {
    token: adminToken,
    body: {
      id_categoria: catId,
      nombre: `Bicicleta de prueba ${++secuencia}`,
      descripcion: 'Bicicleta de montaña con marco de aluminio para pruebas funcionales',
      precio: 100000,
      existencias: 100,
      imagen_url: 'https://example.com/imagenes/bicicleta.jpg',
      ...over,
    },
  });
  return r;
}

async function agregar(token, idProducto, cantidad = 1) {
  return api('POST', '/api/carrito/items', { token, body: { id_producto: idProducto, cantidad } });
}

async function crearPedido(token, direccion = 'Calle 10 # 20-30, Bogotá') {
  return api('POST', '/api/pedidos', { token, body: { direccion_envio: direccion } });
}

async function pagar(token, idPedido, referencia = 'REF-1234', metodo = 'TARJETA') {
  return api('POST', `/api/pedidos/${idPedido}/pagos`, {
    token,
    body: { metodo_pago: metodo, referencia_simulada: referencia },
    headers: { 'Idempotency-Key': uuid() },
  });
}

async function cambiarEstadoPedido(idPedido, estado, motivo) {
  return api('PATCH', `/api/admin/pedidos/${idPedido}/estado`, {
    token: adminToken,
    body: { estado_pedido: estado, ...(motivo ? { motivo_cancelacion: motivo } : {}) },
  });
}

async function pedidoPagado(over = {}) {
  const u = await usuarioNuevo();
  const idProducto = over.idProducto ?? prodBase.id_producto;
  const add = await agregar(u.token, idProducto, over.cantidad ?? 1);
  if (add.status !== 201) throw new Error(`fixture carrito: ${describir(add)}`);
  const ped = await crearPedido(u.token, over.direccion);
  if (ped.status !== 201) throw new Error(`fixture pedido: ${describir(ped)}`);
  const idPedido = ped.body.datos.id_pedido;
  const pay = await pagar(u.token, idPedido, over.referencia ?? 'REF-1234');
  if (pay.status !== 201) throw new Error(`fixture pago: ${describir(pay)}`);
  return { u, idPedido, detalles: ped.body.datos.detalles, ped, pay };
}

async function pedidoEntregado(over = {}) {
  const base = await pedidoPagado(over);
  const env = await cambiarEstadoPedido(base.idPedido, 'ENVIADO');
  if (env.status !== 200) throw new Error(`fixture ENVIADO: ${describir(env)}`);
  const ent = await cambiarEstadoPedido(base.idPedido, 'ENTREGADO');
  if (ent.status !== 200) throw new Error(`fixture ENTREGADO: ${describir(ent)}`);
  return base;
}

async function solicitarRetracto(token, idPedido, items, over = {}) {
  return api('POST', `/api/pedidos/${idPedido}/retractos`, {
    token,
    body: {
      motivo: over.motivo ?? 'El producto no satisface mis expectativas',
      datos_reembolso: over.datos_reembolso ?? 'Cuenta de ahorros Banco de Prueba 1234567890',
      items,
    },
  });
}

async function detalleRetractoAdmin(idRetracto) {
  return api('GET', `/api/admin/retractos/${idRetracto}`, { token: adminToken });
}

// ---------- Preparación de fixtures ----------
const env = leerEnvBackend();
const loginAdmin = await login(env.SEED_ADMIN_EMAIL, env.SEED_ADMIN_PASSWORD);
if (!loginAdmin.token) {
  console.error('No fue posible autenticar el administrador semilla:', describir(loginAdmin.r));
  process.exit(1);
}
adminToken = loginAdmin.token;

const rCat = await crearCategoria(`Categoría Caja Negra ${Date.now()}`);
if (rCat.status !== 201) {
  console.error('No fue posible crear la categoría base:', describir(rCat));
  process.exit(1);
}
catId = rCat.body.datos.id_categoria;

const rBase = await crearProducto({ nombre: 'Bicicleta Base Caja Negra', existencias: 1000000, precio: 100000 });
const rCero = await crearProducto({ nombre: 'Bicicleta Sin Stock', existencias: 0, precio: 120000 });
const rPrecio = await crearProducto({ nombre: 'Bicicleta Cambio de Precio', existencias: 100, precio: 200000 });
const rInactivo = await crearProducto({ nombre: 'Bicicleta Para Inactivar', existencias: 100, precio: 150000 });
if ([rBase, rCero, rPrecio, rInactivo].some((r) => r.status !== 201)) {
  console.error('No fue posible crear los productos base.');
  process.exit(1);
}
prodBase = rBase.body.datos;
prodCero = rCero.body.datos;
prodPrecio = rPrecio.body.datos;
prodInactivo = rInactivo.body.datos;
console.log(`Fixtures listos: categoría ${catId}, productos ${[prodBase, prodCero, prodPrecio, prodInactivo].map((p) => p.id_producto).join(', ')}`);

// =====================================================================
// PE — Partición de equivalencia
// =====================================================================
await caso(
  { id: 'PE-01', tecnica: 'Partición de equivalencia', campo: 'tipo_documento', regla: 'Debe pertenecer al catálogo CC, TI, CE, PASAPORTE, PPT', esperado: 'Rechazo 400 VALIDACION_INVALIDA' },
  async () => {
    const { r } = await registrar({ tipo_documento: 'DNI' });
    return cumple(r.status === 400 && r.body?.codigo === 'VALIDACION_INVALIDA', describir(r));
  }
);

await caso(
  { id: 'PE-02', tecnica: 'Partición de equivalencia', campo: 'numero_documento (CC)', regla: 'CC exige 6 a 10 dígitos', esperado: 'Rechazo 400 por 5 dígitos' },
  async () => {
    const { r } = await registrar({ tipo_documento: 'CC', numero_documento: '12345' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'PE-03', tecnica: 'Partición de equivalencia', campo: 'numero_documento (CC)', regla: 'CC válida de 6 dígitos', esperado: 'Aceptación 201' },
  async () => {
    const { r } = await registrar({ tipo_documento: 'CC', numero_documento: '654321' });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'PE-04', tecnica: 'Partición de equivalencia', campo: 'numero_documento (CC)', regla: 'CC no admite 11 dígitos', esperado: 'Rechazo 400' },
  async () => {
    const { r } = await registrar({ tipo_documento: 'CC', numero_documento: '12345678901' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'PE-05', tecnica: 'Partición de equivalencia', campo: 'numero_documento (CC)', regla: 'CC solo admite dígitos', esperado: 'Rechazo 400 con letras' },
  async () => {
    const { r } = await registrar({ tipo_documento: 'CC', numero_documento: 'ABC123' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'PE-06', tecnica: 'Partición de equivalencia', campo: 'numero_documento (TI)', regla: 'TI exige 10 u 11 dígitos', esperado: 'Rechazo 400 con 9 dígitos' },
  async () => {
    const { r } = await registrar({ tipo_documento: 'TI', numero_documento: '123456789' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'PE-07', tecnica: 'Partición de equivalencia', campo: 'numero_documento (PASAPORTE)', regla: 'PASAPORTE alfanumérico de 5 a 20', esperado: 'Aceptación 201 con AB123' },
  async () => {
    const { r } = await registrar({ tipo_documento: 'PASAPORTE', numero_documento: 'AB123' });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'PE-08', tecnica: 'Partición de equivalencia', campo: 'nombre', regla: 'Longitud mínima 2', esperado: 'Rechazo 400 con 1 carácter' },
  async () => {
    const { r } = await registrar({ nombre: 'A' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'PE-09', tecnica: 'Partición de equivalencia', campo: 'nombre', regla: 'Cadena alfabética normal', esperado: 'Aceptación 201' },
  async () => {
    const { r } = await registrar({ nombre: 'Ana María' });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'PE-10', tecnica: 'Partición de equivalencia', campo: 'correo', regla: 'Formato de correo válido', esperado: 'Rechazo 400 sin @' },
  async () => {
    const { r } = await registrar({ correo: 'correo.invalido.example.com' });
    return cumple(r.status === 400, describir(r));
  }
);

const usuarioCorreoValido = await usuarioNuevo();
await caso(
  { id: 'PE-11', tecnica: 'Partición de equivalencia', campo: 'correo', regla: 'Correo único y bien formado', esperado: 'Aceptación 201' },
  async () => cumple(Boolean(usuarioCorreoValido.token), 'Registro y login correctos')
);

await caso(
  { id: 'PE-12', tecnica: 'Partición de equivalencia', campo: 'correo', regla: 'No se admite correo duplicado', esperado: 'Rechazo 409 CORREO_DUPLICADO' },
  async () => {
    const { r } = await registrar({ correo: usuarioCorreoValido.payload.correo });
    return cumple(r.status === 409 && r.body?.codigo === 'CORREO_DUPLICADO', describir(r));
  }
);

await caso(
  { id: 'PE-13', tecnica: 'Partición de equivalencia', campo: 'telefono', regla: 'Longitud mínima 7', esperado: 'Rechazo 400 con 6 dígitos' },
  async () => {
    const { r } = await registrar({ telefono: '123456' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'PE-14', tecnica: 'Partición de equivalencia', campo: 'telefono', regla: 'Teléfono válido en rango 7–20', esperado: 'Aceptación 201 con 3101234567' },
  async () => {
    const { r } = await registrar({ telefono: '3101234567' });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'PE-15', tecnica: 'Partición de equivalencia', campo: 'contrasena', regla: 'Longitud mínima 8', esperado: 'Rechazo 400 con 7 caracteres' },
  async () => {
    const { r } = await registrar({ contrasena: 'Abc1234' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'PE-16', tecnica: 'Partición de equivalencia', campo: 'contrasena', regla: 'Contraseña válida en rango 8–72 bytes', esperado: 'Aceptación 201 con ClaveSegura2026' },
  async () => {
    const { r } = await registrar({ contrasena: 'ClaveSegura2026' });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'PE-17', tecnica: 'Partición de equivalencia', campo: 'segundo_apellido', regla: 'Si se envía, longitud mínima 1', esperado: 'Rechazo 400 con cadena vacía' },
  async () => {
    const { r } = await registrar({ segundo_apellido: '' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'PE-18', tecnica: 'Partición de equivalencia', campo: 'segundo_apellido', regla: 'Campo opcional anulable', esperado: 'Aceptación 201 con null' },
  async () => {
    const { r } = await registrar({ segundo_apellido: null });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'PE-19', tecnica: 'Partición de equivalencia', campo: 'Cuerpo de registro', regla: 'Esquema estricto sin campos adicionales', esperado: 'Rechazo 400 con campo extra' },
  async () => {
    const { r } = await registrar({ campo_extra: 'no permitido' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'PE-20', tecnica: 'Partición de equivalencia', campo: 'login.correo', regla: 'Usuario inexistente', esperado: 'Rechazo 401' },
  async () => {
    const r = await api('POST', '/api/auth/login', { body: { correo: 'no.existe@example.com', contrasena: 'ClaveSegura123' } });
    return cumple(r.status === 401, describir(r));
  }
);

await caso(
  { id: 'PE-21', tecnica: 'Partición de equivalencia', campo: 'login.contrasena', regla: 'Contraseña incorrecta', esperado: 'Rechazo 401' },
  async () => {
    const r = await api('POST', '/api/auth/login', {
      body: { correo: usuarioCorreoValido.payload.correo, contrasena: 'ContrasenaErrada9' },
    });
    return cumple(r.status === 401, describir(r));
  }
);

await caso(
  { id: 'PE-22', tecnica: 'Partición de equivalencia', campo: 'categoria.nombre', regla: 'Longitud mínima 2', esperado: 'Rechazo 400 con 1 carácter' },
  async () => {
    const r = await crearCategoria('X');
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'PE-23', tecnica: 'Partición de equivalencia', campo: 'producto.descripcion', regla: 'Longitud mínima 2', esperado: 'Rechazo 400 con 1 carácter' },
  async () => {
    const r = await crearProducto({ descripcion: 'X' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'PE-24', tecnica: 'Partición de equivalencia', campo: 'producto.imagen_url', regla: 'Solo http/https', esperado: 'Rechazo 400 con ftp://' },
  async () => {
    const r = await crearProducto({ imagen_url: 'ftp://example.com/bici.jpg' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'PE-25', tecnica: 'Partición de equivalencia', campo: 'producto.imagen_url', regla: 'Prohibido host local', esperado: 'Rechazo 400 con localhost' },
  async () => {
    const r = await crearProducto({ imagen_url: 'http://localhost/bici.jpg' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'PE-26', tecnica: 'Partición de equivalencia', campo: 'producto.imagen_url', regla: 'Prohibido formato SVG', esperado: 'Rechazo 400 con .svg' },
  async () => {
    const r = await crearProducto({ imagen_url: 'https://example.com/bici.svg' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'PE-27', tecnica: 'Partición de equivalencia', campo: 'producto.imagen_url', regla: 'URL https pública', esperado: 'Aceptación 201' },
  async () => {
    const r = await crearProducto({ imagen_url: 'https://cdn.example.com/bicicletas/modelo-2026.jpg' });
    return cumple(r.status === 201, describir(r));
  }
);

// =====================================================================
// VL — Análisis de valores límite
// =====================================================================
await caso(
  { id: 'VL-01', tecnica: 'Valores límite', campo: 'nombre', regla: 'Límite inferior permitido = 2', esperado: 'Aceptación 201 con 2 caracteres' },
  async () => {
    const { r } = await registrar({ nombre: 'Jo' });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-02', tecnica: 'Valores límite', campo: 'nombre', regla: 'Límite superior permitido = 100', esperado: 'Aceptación 201 con 100 caracteres' },
  async () => {
    const { r } = await registrar({ nombre: 'A'.repeat(100) });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-03', tecnica: 'Valores límite', campo: 'nombre', regla: 'Límite superior permitido = 100', esperado: 'Rechazo 400 con 101 caracteres' },
  async () => {
    const { r } = await registrar({ nombre: 'A'.repeat(101) });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-04', tecnica: 'Valores límite', campo: 'telefono', regla: 'Límite inferior permitido = 7', esperado: 'Aceptación 201 con 7 dígitos' },
  async () => {
    const { r } = await registrar({ telefono: '1234567' });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-05', tecnica: 'Valores límite', campo: 'telefono', regla: 'Límite superior permitido = 20', esperado: 'Aceptación 201 con 20 dígitos' },
  async () => {
    const { r } = await registrar({ telefono: '1'.repeat(20) });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-06', tecnica: 'Valores límite', campo: 'telefono', regla: 'Límite superior permitido = 20', esperado: 'Rechazo 400 con 21 dígitos' },
  async () => {
    const { r } = await registrar({ telefono: '1'.repeat(21) });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-07', tecnica: 'Valores límite', campo: 'contrasena', regla: 'Límite inferior permitido = 8', esperado: 'Aceptación 201 con 8 caracteres' },
  async () => {
    const { r } = await registrar({ contrasena: 'Abc12345' });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-08', tecnica: 'Valores límite', campo: 'contrasena', regla: 'Justo por encima del mínimo', esperado: 'Aceptación 201 con 9 caracteres' },
  async () => {
    const { r } = await registrar({ contrasena: 'Abc123456' });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-09', tecnica: 'Valores límite', campo: 'contrasena (bytes UTF-8)', regla: 'Máximo 72 bytes', esperado: 'Aceptación 201 con 72 caracteres ASCII = 72 bytes' },
  async () => {
    const { r } = await registrar({ contrasena: 'A'.repeat(72) });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-10', tecnica: 'Valores límite', campo: 'contrasena (bytes UTF-8)', regla: 'Máximo 72 bytes', esperado: 'Rechazo 400 con 73 caracteres ASCII = 73 bytes' },
  async () => {
    const { r } = await registrar({ contrasena: 'A'.repeat(73) });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-11', tecnica: 'Valores límite', campo: 'contrasena (bytes UTF-8)', regla: 'Máximo 72 bytes', esperado: 'Aceptación 201 con 36 «ñ» = 72 bytes' },
  async () => {
    const { r } = await registrar({ contrasena: 'ñ'.repeat(36) });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-12', tecnica: 'Valores límite', campo: 'contrasena (bytes UTF-8)', regla: 'Máximo 72 bytes', esperado: 'Rechazo 400 con 37 «ñ» = 74 bytes' },
  async () => {
    const { r } = await registrar({ contrasena: 'ñ'.repeat(37) });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-13', tecnica: 'Valores límite', campo: 'producto.precio', regla: 'Debe ser mayor que 0', esperado: 'Rechazo 400 con 0' },
  async () => {
    const r = await crearProducto({ precio: 0 });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-14', tecnica: 'Valores límite', campo: 'producto.precio', regla: 'Precio mínimo positivo', esperado: 'Aceptación 201 con 0.01' },
  async () => {
    const r = await crearProducto({ precio: 0.01 });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-15', tecnica: 'Valores límite', campo: 'producto.precio', regla: 'Máximo 2 decimales', esperado: 'Aceptación 201 con 1234.56' },
  async () => {
    const r = await crearProducto({ precio: 1234.56 });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-16', tecnica: 'Valores límite', campo: 'producto.precio', regla: 'Máximo 2 decimales', esperado: 'Rechazo 400 con 1234.567' },
  async () => {
    const r = await crearProducto({ precio: 1234.567 });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-17', tecnica: 'Valores límite', campo: 'producto.precio', regla: 'No admite negativos', esperado: 'Rechazo 400 con -1' },
  async () => {
    const r = await crearProducto({ precio: -1 });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-18', tecnica: 'Valores límite', campo: 'producto.precio', regla: 'Máximo 9.999.999.999,99', esperado: 'Aceptación 201 en el límite' },
  async () => {
    const r = await crearProducto({ precio: 9999999999.99 });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-19', tecnica: 'Valores límite', campo: 'producto.precio', regla: 'Máximo 9.999.999.999,99', esperado: 'Rechazo 400 con 10.000.000.000' },
  async () => {
    const r = await crearProducto({ precio: 10000000000 });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-20', tecnica: 'Valores límite', campo: 'producto.existencias', regla: 'Mínimo 0', esperado: 'Aceptación 201 con 0' },
  async () => {
    const r = await crearProducto({ existencias: 0 });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-21', tecnica: 'Valores límite', campo: 'producto.existencias', regla: 'Mínimo 0', esperado: 'Rechazo 400 con -1' },
  async () => {
    const r = await crearProducto({ existencias: -1 });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-22', tecnica: 'Valores límite', campo: 'producto.existencias', regla: 'Máximo 1.000.000', esperado: 'Aceptación 201 en el límite' },
  async () => {
    const r = await crearProducto({ existencias: 1000000 });
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-23', tecnica: 'Valores límite', campo: 'producto.existencias', regla: 'Máximo 1.000.000', esperado: 'Rechazo 400 con 1.000.001' },
  async () => {
    const r = await crearProducto({ existencias: 1000001 });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-24', tecnica: 'Valores límite', campo: 'producto.existencias', regla: 'Entero obligatorio', esperado: 'Rechazo 400 con 1.5' },
  async () => {
    const r = await crearProducto({ existencias: 1.5 });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-25', tecnica: 'Valores límite', campo: 'carrito.cantidad', regla: 'Mínimo 1', esperado: 'Rechazo 400 con 0' },
  async () => {
    const u = await usuarioNuevo();
    const r = await agregar(u.token, prodBase.id_producto, 0);
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-26', tecnica: 'Valores límite', campo: 'carrito.cantidad', regla: 'Mínimo 1', esperado: 'Aceptación 201 con 1' },
  async () => {
    const u = await usuarioNuevo();
    const r = await agregar(u.token, prodBase.id_producto, 1);
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-27', tecnica: 'Valores límite', campo: 'carrito.cantidad', regla: 'Máximo 1.000', esperado: 'Rechazo 400 con 1.001' },
  async () => {
    const u = await usuarioNuevo();
    const r = await agregar(u.token, prodBase.id_producto, 1001);
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-28', tecnica: 'Valores límite', campo: 'pedido.direccion_envio', regla: 'Longitud mínima 5', esperado: 'Rechazo 400 con 4 caracteres' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const r = await crearPedido(u.token, 'Cll1');
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-29', tecnica: 'Valores límite', campo: 'pedido.direccion_envio', regla: 'Longitud mínima 5', esperado: 'Aceptación 201 con 5 caracteres' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const r = await crearPedido(u.token, 'Cll 1');
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-30', tecnica: 'Valores límite', campo: 'pedido.direccion_envio', regla: 'Longitud máxima 255', esperado: 'Rechazo 400 con 256 caracteres' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const r = await crearPedido(u.token, 'C'.repeat(256));
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-31', tecnica: 'Valores límite', campo: 'pago.referencia_simulada', regla: 'Longitud mínima 4', esperado: 'Rechazo 400 con 3 caracteres' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const ped = await crearPedido(u.token);
    const r = await pagar(u.token, ped.body.datos.id_pedido, '123');
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-32', tecnica: 'Valores límite', campo: 'pago.referencia_simulada', regla: 'Longitud mínima 4', esperado: 'Aceptación 201 con 4 caracteres' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const ped = await crearPedido(u.token);
    const r = await pagar(u.token, ped.body.datos.id_pedido, '1234');
    return cumple(r.status === 201 && r.body?.datos?.pago?.estado_pago === 'APROBADO', describir(r));
  }
);

await caso(
  { id: 'VL-33', tecnica: 'Valores límite', campo: 'pago.referencia_simulada', regla: 'Longitud máxima 40', esperado: 'Aceptación 201 con 40 caracteres' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const ped = await crearPedido(u.token);
    const r = await pagar(u.token, ped.body.datos.id_pedido, 'R'.repeat(40));
    return cumple(r.status === 201, describir(r));
  }
);

await caso(
  { id: 'VL-34', tecnica: 'Valores límite', campo: 'pago.referencia_simulada', regla: 'Longitud máxima 40', esperado: 'Rechazo 400 con 41 caracteres' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const ped = await crearPedido(u.token);
    const r = await pagar(u.token, ped.body.datos.id_pedido, 'R'.repeat(41));
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-35', tecnica: 'Valores límite', campo: 'cancelacion.motivo_cancelacion', regla: 'Mínimo 3 si se envía', esperado: 'Rechazo 400 con 2 caracteres' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const ped = await crearPedido(u.token);
    const r = await api('POST', `/api/pedidos/${ped.body.datos.id_pedido}/cancelar`, {
      token: u.token,
      body: { motivo_cancelacion: 'No' },
    });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-36', tecnica: 'Valores límite', campo: 'cancelacion.motivo_cancelacion', regla: 'Mínimo 3 si se envía', esperado: 'Aceptación 200 con 3 caracteres ("Mal")' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const ped = await crearPedido(u.token);
    const r = await api('POST', `/api/pedidos/${ped.body.datos.id_pedido}/cancelar`, {
      token: u.token,
      body: { motivo_cancelacion: 'Mal' },
    });
    return cumple(r.status === 200 && r.body?.datos?.estado_pedido === 'CANCELADO', describir(r));
  }
);

await caso(
  { id: 'VL-37', tecnica: 'Valores límite', campo: 'catalogo.q', regla: 'Longitud máxima 100', esperado: 'Aceptación 200 con 100 caracteres' },
  async () => {
    const r = await api('GET', `/api/productos?q=${'a'.repeat(100)}`);
    return cumple(r.status === 200, describir(r));
  }
);

await caso(
  { id: 'VL-38', tecnica: 'Valores límite', campo: 'catalogo.q', regla: 'Longitud máxima 100', esperado: 'Rechazo 400 con 101 caracteres' },
  async () => {
    const r = await api('GET', `/api/productos?q=${'a'.repeat(101)}`);
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-39', tecnica: 'Valores límite', campo: 'paginacion.page', regla: 'Mínimo 1', esperado: 'Rechazo 400 con 0' },
  async () => {
    const r = await api('GET', '/api/productos?page=0');
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'VL-40', tecnica: 'Valores límite', campo: 'paginacion.limit', regla: 'Máximo 50', esperado: 'Aceptación 200 con 50' },
  async () => {
    const r = await api('GET', '/api/productos?limit=50');
    return cumple(r.status === 200, describir(r));
  }
);

await caso(
  { id: 'VL-41', tecnica: 'Valores límite', campo: 'paginacion.limit', regla: 'Máximo 50', esperado: 'Rechazo 400 con 51' },
  async () => {
    const r = await api('GET', '/api/productos?limit=51');
    return cumple(r.status === 400, describir(r));
  }
);

// =====================================================================
// TD — Tabla de decisiones
// =====================================================================
await caso(
  { id: 'TD-01', tecnica: 'Tabla de decisiones', campo: 'pedido (carrito con ítems)', regla: 'C1=No (carrito vacío) => no crear pedido', esperado: 'Rechazo 400 VALIDACION_INVALIDA' },
  async () => {
    const u = await usuarioNuevo();
    const r = await crearPedido(u.token);
    return cumple(r.status === 400 && r.body?.codigo === 'VALIDACION_INVALIDA', describir(r));
  }
);

await caso(
  { id: 'TD-02', tecnica: 'Tabla de decisiones', campo: 'pedido (stock suficiente)', regla: 'C3=No (stock 0) => rechazar al agregar', esperado: 'Rechazo 409 STOCK_INSUFICIENTE' },
  async () => {
    const u = await usuarioNuevo();
    const r = await agregar(u.token, prodCero.id_producto, 1);
    return cumple(r.status === 409 && r.body?.codigo === 'STOCK_INSUFICIENTE', describir(r));
  }
);

await caso(
  { id: 'TD-03', tecnica: 'Tabla de decisiones', campo: 'pedido (stock suficiente)', regla: 'C3=No al confirmar (stock reducido tras agregar)', esperado: 'Rechazo 409 STOCK_INSUFICIENTE' },
  async () => {
    const u = await usuarioNuevo();
    const p = prodCero.id_producto;
    // Se abastece, se agrega y luego se agota por el administrador.
    await api('PATCH', `/api/admin/productos/${p}/existencias`, { token: adminToken, body: { existencias: 1 } });
    const add = await agregar(u.token, p, 1);
    if (add.status !== 201) throw new Error(`fixture: ${describir(add)}`);
    await api('PATCH', `/api/admin/productos/${p}/existencias`, { token: adminToken, body: { existencias: 0 } });
    const r = await crearPedido(u.token);
    return cumple(r.status === 409 && r.body?.codigo === 'STOCK_INSUFICIENTE', describir(r));
  }
);

await caso(
  { id: 'TD-04', tecnica: 'Tabla de decisiones', campo: 'pedido (producto activo)', regla: 'C2=No (producto inactivo) => rechazar', esperado: 'Rechazo 409 STOCK_INSUFICIENTE' },
  async () => {
    const u = await usuarioNuevo();
    const add = await agregar(u.token, prodInactivo.id_producto, 1);
    if (add.status !== 201) throw new Error(`fixture: ${describir(add)}`);
    await api('PATCH', `/api/admin/productos/${prodInactivo.id_producto}/estado`, {
      token: adminToken,
      body: { estado: false },
    });
    const r = await crearPedido(u.token);
    return cumple(r.status === 409 && r.body?.codigo === 'STOCK_INSUFICIENTE', describir(r));
  }
);

await caso(
  { id: 'TD-05', tecnica: 'Tabla de decisiones', campo: 'pedido (Todas condiciones válidas)', regla: 'C1..C5=Sí => crear pedido PENDIENTE', esperado: 'Aceptación 201 PENDIENTE' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const r = await crearPedido(u.token);
    return cumple(r.status === 201 && r.body?.datos?.estado_pedido === 'PENDIENTE', describir(r));
  }
);

await caso(
  { id: 'TD-06', tecnica: 'Tabla de decisiones', campo: 'pedido (sin pedido pendiente)', regla: 'C4=No (ya existe pendiente vigente) => rechazar', esperado: 'Rechazo 409 PEDIDO_PENDIENTE_ACTIVO' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const primero = await crearPedido(u.token);
    if (primero.status !== 201) throw new Error(`fixture: ${describir(primero)}`);
    await agregar(u.token, prodBase.id_producto, 1);
    const r = await crearPedido(u.token);
    return cumple(r.status === 409 && r.body?.codigo === 'PEDIDO_PENDIENTE_ACTIVO', describir(r));
  }
);

await caso(
  { id: 'TD-07', tecnica: 'Tabla de decisiones', campo: 'pedido (precio sin cambios)', regla: 'C5=No (precio cambió) => 409 PRECIO_ACTUALIZADO', esperado: 'Rechazo 409 PRECIO_ACTUALIZADO' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodPrecio.id_producto, 1);
    const upd = await api('PUT', `/api/admin/productos/${prodPrecio.id_producto}`, {
      token: adminToken,
      body: {
        id_categoria: catId,
        nombre: prodPrecio.nombre,
        descripcion: 'Bicicleta con precio actualizado para la prueba de decisión',
        precio: 250000,
        imagen_url: 'https://example.com/imagenes/bicicleta.jpg',
      },
    });
    if (upd.status !== 200) throw new Error(`fixture precio: ${describir(upd)}`);
    const r = await crearPedido(u.token);
    return cumple(r.status === 409 && r.body?.codigo === 'PRECIO_ACTUALIZADO', describir(r));
  }
);

await caso(
  { id: 'TD-08', tecnica: 'Tabla de decisiones', campo: 'pago (aprobación simulada)', regla: 'Referencia que NO termina en 00 => APROBADO', esperado: '201 con estado_pago APROBADO y pedido PAGADO' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const ped = await crearPedido(u.token);
    const r = await pagar(u.token, ped.body.datos.id_pedido, 'AUTORIZO-2026');
    return cumple(
      r.status === 201 && r.body?.datos?.pago?.estado_pago === 'APROBADO' && r.body?.datos?.estado_pedido === 'PAGADO',
      describir(r)
    );
  }
);

await caso(
  { id: 'TD-09', tecnica: 'Tabla de decisiones', campo: 'pago (rechazo simulado)', regla: 'Referencia que termina en 00 => RECHAZADO', esperado: '201 con estado_pago RECHAZADO y pedido PENDIENTE' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const ped = await crearPedido(u.token);
    const r = await pagar(u.token, ped.body.datos.id_pedido, 'RECHAZO-1900');
    return cumple(
      r.status === 201 && r.body?.datos?.pago?.estado_pago === 'RECHAZADO' && r.body?.datos?.estado_pedido === 'PENDIENTE',
      describir(r)
    );
  }
);

await caso(
  { id: 'TD-10', tecnica: 'Tabla de decisiones', campo: 'pago (pedido ya pagado)', regla: 'Pago APROBADO previo => no permitir segundo pago', esperado: 'Rechazo 409 PEDIDO_YA_PAGADO' },
  async () => {
    const base = await pedidoPagado();
    const r = await pagar(base.u.token, base.idPedido, 'OTRA-REF-2026');
    return cumple(r.status === 409 && r.body?.codigo === 'PEDIDO_YA_PAGADO', describir(r));
  }
);

await caso(
  { id: 'TD-11', tecnica: 'Tabla de decisiones', campo: 'cancelación (pedido no pagado)', regla: 'PAGADO=No => reembolso NO_APLICA', esperado: '200 estado_reembolso_cancelacion NO_APLICA' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const ped = await crearPedido(u.token);
    const r = await api('POST', `/api/pedidos/${ped.body.datos.id_pedido}/cancelar`, {
      token: u.token,
      body: { motivo_cancelacion: 'Cambio de decisión' },
    });
    return cumple(r.status === 200 && r.body?.datos?.estado_reembolso_cancelacion === 'NO_APLICA', describir(r));
  }
);

await caso(
  { id: 'TD-12', tecnica: 'Tabla de decisiones', campo: 'cancelación (pedido pagado sin datos)', regla: 'PAGADO=Sí y datos_reembolso ausente => rechazar', esperado: 'Rechazo 400 VALIDACION_INVALIDA' },
  async () => {
    const base = await pedidoPagado();
    const r = await api('POST', `/api/pedidos/${base.idPedido}/cancelar`, {
      token: base.u.token,
      body: { motivo_cancelacion: 'Solicito cancelación' },
    });
    return cumple(r.status === 400 && r.body?.codigo === 'VALIDACION_INVALIDA', describir(r));
  }
);

await caso(
  { id: 'TD-13', tecnica: 'Tabla de decisiones', campo: 'cancelación (pedido pagado con datos)', regla: 'PAGADO=Sí y datos válidos => PENDIENTE_REEMBOLSO', esperado: '200 estado_reembolso_cancelacion PENDIENTE_REEMBOLSO' },
  async () => {
    const base = await pedidoPagado();
    const r = await api('POST', `/api/pedidos/${base.idPedido}/cancelar`, {
      token: base.u.token,
      body: {
        motivo_cancelacion: 'Solicito cancelación del pedido',
        datos_reembolso: 'Cuenta de ahorros Banco de Prueba 1234567890',
      },
    });
    return cumple(r.status === 200 && r.body?.datos?.estado_reembolso_cancelacion === 'PENDIENTE_REEMBOLSO', describir(r));
  }
);

await caso(
  { id: 'TD-14', tecnica: 'Tabla de decisiones', campo: 'reembolso de cancelación (admin)', regla: 'Solo si PENDIENTE_REEMBOLSO => REEMBOLSADO', esperado: '200 con estado_reembolso REEMBOLSADO' },
  async () => {
    const base = await pedidoPagado();
    await api('POST', `/api/pedidos/${base.idPedido}/cancelar`, {
      token: base.u.token,
      body: {
        motivo_cancelacion: 'Solicito cancelación del pedido',
        datos_reembolso: 'Cuenta de ahorros Banco de Prueba 1234567890',
      },
    });
    const r = await api('PATCH', `/api/admin/pedidos/${base.idPedido}/reembolso`, {
      token: adminToken,
      body: { observacion: 'Reembolso confirmado en la campaña' },
    });
    return cumple(r.status === 200 && r.body?.datos?.estado_reembolso_cancelacion === 'REEMBOLSADO', describir(r));
  }
);

await caso(
  { id: 'TD-15', tecnica: 'Tabla de decisiones', campo: 'reembolso de cancelación (admin)', regla: 'Reembolso ya aplicado => transición inválida', esperado: 'Rechazo 409 TRANSICION_ESTADO_INVALIDA' },
  async () => {
    const base = await pedidoPagado();
    await api('POST', `/api/pedidos/${base.idPedido}/cancelar`, {
      token: base.u.token,
      body: {
        motivo_cancelacion: 'Solicito cancelación del pedido',
        datos_reembolso: 'Cuenta de ahorros Banco de Prueba 1234567890',
      },
    });
    await api('PATCH', `/api/admin/pedidos/${base.idPedido}/reembolso`, { token: adminToken, body: {} });
    const r = await api('PATCH', `/api/admin/pedidos/${base.idPedido}/reembolso`, { token: adminToken, body: {} });
    return cumple(r.status === 409 && r.body?.codigo === 'TRANSICION_ESTADO_INVALIDA', describir(r));
  }
);

await caso(
  { id: 'TD-16', tecnica: 'Tabla de decisiones', campo: 'retracto (cantidad)', regla: 'Cantidad solicitada <= cantidad comprada', esperado: 'Rechazo 409 CANTIDAD_RETRACTO_EXCEDIDA' },
  async () => {
    const base = await pedidoEntregado({ cantidad: 1 });
    const linea = base.detalles[0];
    const r = await solicitarRetracto(base.u.token, base.idPedido, [
      { id_detalle_pedido: linea.id_detalle_pedido, cantidad: 2 },
    ]);
    return cumple(r.status === 409 && r.body?.codigo === 'CANTIDAD_RETRACTO_EXCEDIDA', describir(r));
  }
);

await caso(
  { id: 'TD-17', tecnica: 'Tabla de decisiones', campo: 'retracto (estado del pedido)', regla: 'Solo pedidos ENTREGADO', esperado: 'Rechazo 409 sobre pedido PAGADO' },
  async () => {
    const base = await pedidoPagado();
    const linea = base.detalles[0];
    const r = await solicitarRetracto(base.u.token, base.idPedido, [
      { id_detalle_pedido: linea.id_detalle_pedido, cantidad: 1 },
    ]);
    return cumple(r.status === 409 && r.body?.codigo === 'TRANSICION_ESTADO_INVALIDA', describir(r));
  }
);

await caso(
  { id: 'TD-18', tecnica: 'Tabla de decisiones', campo: 'pago (pedido cancelado)', regla: 'R4: pedido CANCELADO => no permitir pago', esperado: 'Rechazo 409 RESERVA_EXPIRADA' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const ped = await crearPedido(u.token);
    const idPedido = ped.body.datos.id_pedido;
    await api('POST', `/api/pedidos/${idPedido}/cancelar`, {
      token: u.token,
      body: { motivo_cancelacion: 'Cancelado antes de pagar' },
    });
    const r = await pagar(u.token, idPedido, 'REF-CANCEL-2026');
    return cumple(r.status === 409 && r.body?.codigo === 'RESERVA_EXPIRADA', describir(r));
  }
);

// =====================================================================
// TE — Transición de estados
// =====================================================================
await caso(
  { id: 'TE-01', tecnica: 'Transición de estados', campo: 'pedido PENDIENTE -> ENVIADO', regla: 'No se puede enviar sin pago', esperado: 'Rechazo 409 TRANSICION_ESTADO_INVALIDA' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const ped = await crearPedido(u.token);
    const r = await cambiarEstadoPedido(ped.body.datos.id_pedido, 'ENVIADO');
    return cumple(r.status === 409 && r.body?.codigo === 'TRANSICION_ESTADO_INVALIDA', describir(r));
  }
);

await caso(
  { id: 'TE-02', tecnica: 'Transición de estados', campo: 'pedido PENDIENTE -> ENTREGADO', regla: 'No se puede entregar sin pago ni envío', esperado: 'Rechazo 409 TRANSICION_ESTADO_INVALIDA' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const ped = await crearPedido(u.token);
    const r = await cambiarEstadoPedido(ped.body.datos.id_pedido, 'ENTREGADO');
    return cumple(r.status === 409 && r.body?.codigo === 'TRANSICION_ESTADO_INVALIDA', describir(r));
  }
);

await caso(
  { id: 'TE-03', tecnica: 'Transición de estados', campo: 'pedido PENDIENTE -> CANCELADO (admin)', regla: 'Cancelación administrativa exige motivo', esperado: 'Aceptación 200 CANCELADO con motivo' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const ped = await crearPedido(u.token);
    const r = await cambiarEstadoPedido(ped.body.datos.id_pedido, 'CANCELADO', 'Cancelación administrativa de prueba');
    return cumple(r.status === 200 && r.body?.datos?.estado_pedido === 'CANCELADO', describir(r));
  }
);

await caso(
  { id: 'TE-04', tecnica: 'Transición de estados', campo: 'pedido PAGADO -> ENVIADO', regla: 'Transición válida', esperado: 'Aceptación 200 ENVIADO' },
  async () => {
    const base = await pedidoPagado();
    const r = await cambiarEstadoPedido(base.idPedido, 'ENVIADO');
    return cumple(r.status === 200 && r.body?.datos?.estado_pedido === 'ENVIADO', describir(r));
  }
);

await caso(
  { id: 'TE-05', tecnica: 'Transición de estados', campo: 'pedido ENVIADO -> ENTREGADO', regla: 'Transición válida', esperado: 'Aceptación 200 ENTREGADO' },
  async () => {
    const base = await pedidoPagado();
    await cambiarEstadoPedido(base.idPedido, 'ENVIADO');
    const r = await cambiarEstadoPedido(base.idPedido, 'ENTREGADO');
    return cumple(r.status === 200 && r.body?.datos?.estado_pedido === 'ENTREGADO', describir(r));
  }
);

await caso(
  { id: 'TE-06', tecnica: 'Transición de estados', campo: 'pedido ENTREGADO -> CANCELADO', regla: 'Transición inválida', esperado: 'Rechazo 409 TRANSICION_ESTADO_INVALIDA' },
  async () => {
    const base = await pedidoEntregado();
    const r = await cambiarEstadoPedido(base.idPedido, 'CANCELADO', 'Intento inválido');
    return cumple(r.status === 409 && r.body?.codigo === 'TRANSICION_ESTADO_INVALIDA', describir(r));
  }
);

await caso(
  { id: 'TE-07', tecnica: 'Transición de estados', campo: 'pedido CANCELADO -> ENVIADO', regla: 'Transición inválida', esperado: 'Rechazo 409 TRANSICION_ESTADO_INVALIDA' },
  async () => {
    const u = await usuarioNuevo();
    await agregar(u.token, prodBase.id_producto, 1);
    const ped = await crearPedido(u.token);
    await cambiarEstadoPedido(ped.body.datos.id_pedido, 'CANCELADO', 'Cancelación previa de prueba');
    const r = await cambiarEstadoPedido(ped.body.datos.id_pedido, 'ENVIADO');
    return cumple(r.status === 409 && r.body?.codigo === 'TRANSICION_ESTADO_INVALIDA', describir(r));
  }
);

await caso(
  { id: 'TE-08', tecnica: 'Transición de estados', campo: 'retracto SOLICITADO -> recepción', regla: 'No se recibe sin aprobación previa', esperado: 'Rechazo 409 TRANSICION_ESTADO_INVALIDA' },
  async () => {
    const base = await pedidoEntregado();
    const linea = base.detalles[0];
    const ret = await solicitarRetracto(base.u.token, base.idPedido, [
      { id_detalle_pedido: linea.id_detalle_pedido, cantidad: 1 },
    ]);
    if (ret.status !== 201) throw new Error(`fixture retracto: ${describir(ret)}`);
    const det = await detalleRetractoAdmin(ret.body.datos.id_retracto);
    const idDetalleRetracto = det.body.datos.detalles[0].id_detalle_retracto;
    const r = await api('PATCH', `/api/admin/retractos/${ret.body.datos.id_retracto}/recepcion`, {
      token: adminToken,
      body: { items: [{ id_detalle_retracto: idDetalleRetracto, cantidad_buen_estado: 1, cantidad_danada: 0 }] },
    });
    return cumple(r.status === 409 && r.body?.codigo === 'TRANSICION_ESTADO_INVALIDA', describir(r));
  }
);

await caso(
  { id: 'TE-09', tecnica: 'Transición de estados', campo: 'retracto decision duplicada', regla: 'Solo se decide una vez', esperado: 'Rechazo 409 TRANSICION_ESTADO_INVALIDA' },
  async () => {
    const base = await pedidoEntregado();
    const linea = base.detalles[0];
    const ret = await solicitarRetracto(base.u.token, base.idPedido, [
      { id_detalle_pedido: linea.id_detalle_pedido, cantidad: 1 },
    ]);
    const idRet = ret.body.datos.id_retracto;
    await api('PATCH', `/api/admin/retractos/${idRet}/decision`, { token: adminToken, body: { decision: 'APROBAR' } });
    const r = await api('PATCH', `/api/admin/retractos/${idRet}/decision`, { token: adminToken, body: { decision: 'APROBAR' } });
    return cumple(r.status === 409 && r.body?.codigo === 'TRANSICION_ESTADO_INVALIDA', describir(r));
  }
);

const retractoRecepcion = await (async () => {
  const base = await pedidoEntregado({ cantidad: 2 });
  const linea = base.detalles[0];
  const ret = await solicitarRetracto(base.u.token, base.idPedido, [
    { id_detalle_pedido: linea.id_detalle_pedido, cantidad: 2 },
  ]);
  if (ret.status !== 201) throw new Error('fixture retracto recepción');
  const idRet = ret.body.datos.id_retracto;
  await api('PATCH', `/api/admin/retractos/${idRet}/decision`, { token: adminToken, body: { decision: 'APROBAR' } });
  const det = await detalleRetractoAdmin(idRet);
  return { idRet, idDetalle: det.body.datos.detalles[0].id_detalle_retracto, cantidad: 2 };
})();

await caso(
  { id: 'TE-10', tecnica: 'Transición de estados', campo: 'retracto recepción (suma de unidades)', regla: 'buen estado + dañadas = devueltas', esperado: 'Rechazo 400 VALIDACION_INVALIDA' },
  async () => {
    const r = await api('PATCH', `/api/admin/retractos/${retractoRecepcion.idRet}/recepcion`, {
      token: adminToken,
      body: { items: [{ id_detalle_retracto: retractoRecepcion.idDetalle, cantidad_buen_estado: 1, cantidad_danada: 0 }] },
    });
    return cumple(r.status === 400 && r.body?.codigo === 'VALIDACION_INVALIDA', describir(r));
  }
);

await caso(
  { id: 'TE-11', tecnica: 'Transición de estados', campo: 'retracto APROBADO_RECEPCION -> inspección', regla: 'Inspección válida genera reembolso pendiente', esperado: '200 estado_reembolso PENDIENTE_REEMBOLSO' },
  async () => {
    const r = await api('PATCH', `/api/admin/retractos/${retractoRecepcion.idRet}/recepcion`, {
      token: adminToken,
      body: { items: [{ id_detalle_retracto: retractoRecepcion.idDetalle, cantidad_buen_estado: 2, cantidad_danada: 0 }] },
    });
    return cumple(r.status === 200 && r.body?.datos?.estado_reembolso === 'PENDIENTE_REEMBOLSO', describir(r));
  }
);

await caso(
  { id: 'TE-12', tecnica: 'Transición de estados', campo: 'retracto PENDIENTE_REEMBOLSO -> COMPLETADO', regla: 'Confirmación de reembolso completa el retracto', esperado: '200 estado_retracto COMPLETADO' },
  async () => {
    const r = await api('PATCH', `/api/admin/retractos/${retractoRecepcion.idRet}/reembolso`, {
      token: adminToken,
      body: { observacion_admin: 'Reembolso confirmado en la campaña' },
    });
    return cumple(r.status === 200 && r.body?.datos?.estado_retracto === 'COMPLETADO', describir(r));
  }
);

await caso(
  { id: 'TE-13', tecnica: 'Transición de estados', campo: 'retracto COMPLETADO -> reembolso', regla: 'No se reembolsa dos veces', esperado: 'Rechazo 409 TRANSICION_ESTADO_INVALIDA' },
  async () => {
    const r = await api('PATCH', `/api/admin/retractos/${retractoRecepcion.idRet}/reembolso`, {
      token: adminToken,
      body: {},
    });
    return cumple(r.status === 409 && r.body?.codigo === 'TRANSICION_ESTADO_INVALIDA', describir(r));
  }
);

await caso(
  { id: 'TE-14', tecnica: 'Transición de estados', campo: 'retracto SOLICITADO -> RECHAZADO', regla: 'Decisión de rechazo cierra el flujo', esperado: '200 estado_retracto RECHAZADO' },
  async () => {
    const base = await pedidoEntregado();
    const linea = base.detalles[0];
    const ret = await solicitarRetracto(base.u.token, base.idPedido, [
      { id_detalle_pedido: linea.id_detalle_pedido, cantidad: 1 },
    ]);
    const r = await api('PATCH', `/api/admin/retractos/${ret.body.datos.id_retracto}/decision`, {
      token: adminToken,
      body: { decision: 'RECHAZAR', observacion_admin: 'Producto usado, no procede el retracto' },
    });
    return cumple(r.status === 200 && r.body?.datos?.estado_retracto === 'RECHAZADO', describir(r));
  }
);

// =====================================================================
// CU — Casos de uso / flujos E2E
// =====================================================================
await caso(
  { id: 'CU-01', tecnica: 'Casos de uso', campo: 'Catálogo público', regla: 'Lista solo productos y categorías activas con metadatos de paginación', esperado: '200 con items y meta' },
  async () => {
    const r = await api('GET', '/api/productos?limit=5');
    return cumple(
      r.status === 200 && Array.isArray(r.body?.datos) && typeof r.body?.meta?.total === 'number' && r.body.datos.length <= 5,
      describir(r)
    );
  }
);

await caso(
  { id: 'CU-02', tecnica: 'Casos de uso', campo: 'Catálogo: búsqueda y orden', regla: 'Filtro por texto, categoría y orden por precio', esperado: '200 con orden ascendente de precios' },
  async () => {
    const r = await api('GET', `/api/productos?id_categoria=${catId}&orden_precio=asc&limit=20`);
    const precios = (r.body?.datos || []).map((p) => Number(p.precio));
    const ordenado = precios.every((v, i) => i === 0 || precios[i - 1] <= v);
    return cumple(r.status === 200 && ordenado, describir(r) + `; precios=${precios.slice(0, 6).join(',')}`);
  }
);

await caso(
  { id: 'CU-03', tecnica: 'Casos de uso', campo: 'Detalle de producto inactivo', regla: 'Un producto inactivo no es visible públicamente', esperado: 'Rechazo 404' },
  async () => {
    const r = await api('GET', `/api/productos/${prodInactivo.id_producto}`);
    return cumple(r.status === 404, describir(r));
  }
);

await caso(
  { id: 'CU-04', tecnica: 'Casos de uso', campo: 'Registro + login + perfil', regla: 'El cliente autenticado consulta y actualiza su perfil', esperado: '200 con datos actualizados' },
  async () => {
    const u = await usuarioNuevo();
    const upd = await api('PUT', '/api/perfil', {
      token: u.token,
      body: { nombre: 'Perfil', primer_apellido: 'Actualizado', telefono: '3109998877' },
    });
    const get = await api('GET', '/api/perfil', { token: u.token });
    return cumple(
      upd.status === 200 && get.status === 200 && get.body?.datos?.nombre === 'Perfil' && get.body?.datos?.telefono === '3109998877',
      `actualizar=${describir(upd)}; consultar=${describir(get)}`
    );
  }
);

await caso(
  { id: 'CU-05', tecnica: 'Casos de uso', campo: 'Carrito: agregar, actualizar y eliminar', regla: 'Operaciones CRUD del carrito activo', esperado: '201, 200 y 200 con carrito vacío final' },
  async () => {
    const u = await usuarioNuevo();
    const add = await agregar(u.token, prodBase.id_producto, 2);
    const upd = await api('PATCH', `/api/carrito/items/${prodBase.id_producto}`, { token: u.token, body: { cantidad: 3 } });
    const del = await api('DELETE', `/api/carrito/items/${prodBase.id_producto}`, { token: u.token });
    const get = await api('GET', '/api/carrito', { token: u.token });
    return cumple(
      add.status === 201 && upd.status === 200 && del.status === 200 && get.body?.datos?.items?.length === 0,
      `agregar=${describir(add)}; actualizar=${describir(upd)}; eliminar=${describir(del)}`
    );
  }
);

await caso(
  { id: 'CU-06', tecnica: 'Casos de uso', campo: 'Compra E2E', regla: 'Carrito -> pedido -> pago -> envío -> entrega', esperado: 'Pedido ENTREGADO y pago APROBADO' },
  async () => {
    const base = await pedidoEntregado({ cantidad: 1 });
    const det = await api('GET', `/api/pedidos/${base.idPedido}`, { token: base.u.token });
    return cumple(
      det.status === 200 &&
        det.body?.datos?.estado_pedido === 'ENTREGADO' &&
        det.body?.datos?.pagos?.some((p) => p.estado_pago === 'APROBADO') &&
        Boolean(det.body?.datos?.fecha_entrega),
      describir(det)
    );
  }
);

await caso(
  { id: 'CU-07', tecnica: 'Casos de uso', campo: 'Administración de catálogo', regla: 'CRUD de categoría y producto, cambio de estado y ajuste de existencias', esperado: 'Todas las operaciones 200/201' },
  async () => {
    const cat = await crearCategoria(`Categoría E2E ${Date.now()}`);
    const idCat = cat.body.datos.id_categoria;
    const prod = await api('POST', '/api/admin/productos', {
      token: adminToken,
      body: {
        id_categoria: idCat,
        nombre: 'Producto E2E Administración',
        descripcion: 'Producto creado en el caso de uso de administración de catálogo',
        precio: 85000,
        existencias: 10,
        imagen_url: 'https://example.com/imagenes/producto-e2e.jpg',
      },
    });
    const idProd = prod.body.datos.id_producto;
    const upd = await api('PUT', `/api/admin/productos/${idProd}`, {
      token: adminToken,
      body: {
        id_categoria: idCat,
        nombre: 'Producto E2E Administración Editado',
        descripcion: 'Producto editado en el caso de uso de administración de catálogo',
        precio: 90000,
        imagen_url: 'https://example.com/imagenes/producto-e2e.jpg',
      },
    });
    const stock = await api('PATCH', `/api/admin/productos/${idProd}/existencias`, {
      token: adminToken,
      body: { existencias: 25 },
    });
    const estado = await api('PATCH', `/api/admin/productos/${idProd}/estado`, {
      token: adminToken,
      body: { estado: false },
    });
    return cumple(
      cat.status === 201 && prod.status === 201 && upd.status === 200 && stock.status === 200 && estado.status === 200,
      `categoría=${describir(cat)}; producto=${describir(prod)}; edición=${describir(upd)}; stock=${describir(stock)}; estado=${describir(estado)}`
    );
  }
);

await caso(
  { id: 'CU-08', tecnica: 'Casos de uso', campo: 'Retracto E2E', regla: 'Solicitud -> aprobación -> recepción -> reembolso', esperado: 'Retracto COMPLETADO' },
  async () => {
    const base = await pedidoEntregado({ cantidad: 1 });
    const linea = base.detalles[0];
    const ret = await solicitarRetracto(base.u.token, base.idPedido, [
      { id_detalle_pedido: linea.id_detalle_pedido, cantidad: 1 },
    ]);
    const idRet = ret.body.datos.id_retracto;
    await api('PATCH', `/api/admin/retractos/${idRet}/decision`, { token: adminToken, body: { decision: 'APROBAR' } });
    const det = await detalleRetractoAdmin(idRet);
    const idDet = det.body.datos.detalles[0].id_detalle_retracto;
    await api('PATCH', `/api/admin/retractos/${idRet}/recepcion`, {
      token: adminToken,
      body: { items: [{ id_detalle_retracto: idDet, cantidad_buen_estado: 1, cantidad_danada: 0 }] },
    });
    const fin = await api('PATCH', `/api/admin/retractos/${idRet}/reembolso`, { token: adminToken, body: {} });
    return cumple(ret.status === 201 && fin.status === 200 && fin.body?.datos?.estado_retracto === 'COMPLETADO', describir(fin));
  }
);

await caso(
  { id: 'CU-09', tecnica: 'Casos de uso', campo: 'Control de acceso por rol', regla: 'Cliente no accede a administración; anónimo no accede a recursos privados', esperado: '403 ROL_NO_AUTORIZADO y 401 TOKEN_INVALIDO' },
  async () => {
    const u = await usuarioNuevo();
    const clienteAdmin = await api('GET', '/api/admin/productos', { token: u.token });
    const anonimo = await api('GET', '/api/carrito');
    return cumple(
      clienteAdmin.status === 403 &&
        clienteAdmin.body?.codigo === 'ROL_NO_AUTORIZADO' &&
        anonimo.status === 401 &&
        anonimo.body?.codigo === 'TOKEN_INVALIDO',
      `cliente=${describir(clienteAdmin)}; anónimo=${describir(anonimo)}`
    );
  }
);

await caso(
  { id: 'CU-10', tecnica: 'Casos de uso', campo: 'Eliminación de categoría con productos', regla: 'No se elimina una categoría con productos asociados', esperado: 'Rechazo 409 CATEGORIA_CON_PRODUCTOS' },
  async () => {
    const r = await api('DELETE', `/api/admin/categorias/${catId}`, { token: adminToken });
    return cumple(r.status === 409 && r.body?.codigo === 'CATEGORIA_CON_PRODUCTOS', describir(r));
  }
);

await caso(
  { id: 'CU-11', tecnica: 'Casos de uso', campo: 'Reportes administrativos', regla: 'Resumen y ventas por rango de fechas', esperado: '200 con datos agregados' },
  async () => {
    const hoy = new Date();
    const desde = new Date(hoy.getTime() - 7 * 86400000).toISOString().slice(0, 10);
    const hasta = hoy.toISOString().slice(0, 10);
    const resumen = await api('GET', `/api/admin/reportes/resumen?desde=${desde}&hasta=${hasta}`, { token: adminToken });
    const ventas = await api('GET', `/api/admin/reportes/ventas?desde=${desde}&hasta=${hasta}`, { token: adminToken });
    return cumple(resumen.status === 200 && ventas.status === 200, `resumen=${describir(resumen)}; ventas=${describir(ventas)}`);
  }
);

// =====================================================================
// SG — Reglas de seguridad y validaciones transversales
// =====================================================================
await caso(
  { id: 'SG-01', tecnica: 'Reglas de seguridad', campo: 'cancelación.datos_reembolso', regla: 'No aceptar números completos de tarjeta', esperado: 'Rechazo 400 VALIDACION_INVALIDA' },
  async () => {
    const base = await pedidoPagado();
    const r = await api('POST', `/api/pedidos/${base.idPedido}/cancelar`, {
      token: base.u.token,
      body: {
        motivo_cancelacion: 'Solicito cancelación',
        datos_reembolso: 'Tarjeta 4111111111111111',
      },
    });
    return cumple(r.status === 400 && r.body?.codigo === 'VALIDACION_INVALIDA', describir(r));
  }
);

await caso(
  { id: 'SG-02', tecnica: 'Reglas de seguridad', campo: 'retracto.motivo', regla: 'No aceptar CVV en texto libre', esperado: 'Rechazo 400 VALIDACION_INVALIDA' },
  async () => {
    const base = await pedidoEntregado();
    const linea = base.detalles[0];
    const r = await solicitarRetracto(
      base.u.token,
      base.idPedido,
      [{ id_detalle_pedido: linea.id_detalle_pedido, cantidad: 1 }],
      { motivo: 'Pago con CVV 123 del titular' }
    );
    return cumple(r.status === 400 && r.body?.codigo === 'VALIDACION_INVALIDA', describir(r));
  }
);

await caso(
  { id: 'SG-03', tecnica: 'Reglas de seguridad', campo: 'producto.imagen_url', regla: 'No aceptar credenciales embebidas en URL', esperado: 'Rechazo 400' },
  async () => {
    const r = await crearProducto({ imagen_url: 'https://usuario:clave@example.com/bici.jpg' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'SG-04', tecnica: 'Reglas de seguridad', campo: 'producto.imagen_url', regla: 'No aceptar IP privada', esperado: 'Rechazo 400' },
  async () => {
    const r = await crearProducto({ imagen_url: 'http://192.168.1.10/bici.jpg' });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'SG-05', tecnica: 'Reglas de seguridad', campo: 'reportes.desde', regla: 'Formato YYYY-MM-DD', esperado: 'Rechazo 400 con formato inválido' },
  async () => {
    const r = await api('GET', '/api/admin/reportes/resumen?desde=01-12-2026&hasta=2026-12-01', { token: adminToken });
    return cumple(r.status === 400, describir(r));
  }
);

await caso(
  { id: 'SG-06', tecnica: 'Reglas de seguridad', campo: 'reportes (rango)', regla: 'desde debe ser <= hasta', esperado: 'Rechazo 400 RANGO_REPORTES_EXCEDIDO' },
  async () => {
    const r = await api('GET', '/api/admin/reportes/resumen?desde=2026-12-10&hasta=2026-12-01', { token: adminToken });
    return cumple(r.status === 400 && r.body?.codigo === 'RANGO_REPORTES_EXCEDIDO', describir(r));
  }
);

await caso(
  { id: 'SG-07', tecnica: 'Reglas de seguridad', campo: 'reportes (rango)', regla: 'Máximo 90 días', esperado: 'Rechazo 400 RANGO_REPORTES_EXCEDIDO' },
  async () => {
    const r = await api('GET', '/api/admin/reportes/resumen?desde=2026-01-01&hasta=2026-06-30', { token: adminToken });
    return cumple(r.status === 400 && r.body?.codigo === 'RANGO_REPORTES_EXCEDIDO', describir(r));
  }
);

await caso(
  { id: 'SG-08', tecnica: 'Reglas de seguridad', campo: 'pedido ajeno', regla: 'Un cliente no puede consultar el pedido de otro', esperado: 'Rechazo 404' },
  async () => {
    const dueno = await pedidoPagado();
    const intruso = await usuarioNuevo();
    const r = await api('GET', `/api/pedidos/${dueno.idPedido}`, { token: intruso.token });
    return cumple(r.status === 404, describir(r));
  }
);

await caso(
  { id: 'SG-09', tecnica: 'Reglas de seguridad', campo: 'administrador único', regla: 'No desactivar al último administrador activo', esperado: 'Rechazo 409 ULTIMO_ADMIN_ACTIVO' },
  async () => {
    const yo = loginAdmin.usuario;
    const r = await api('PATCH', `/api/admin/usuarios/${yo.id_usuario}/estado`, {
      token: adminToken,
      body: { estado_usuario: 'INACTIVO' },
    });
    return cumple(r.status === 409 && r.body?.codigo === 'ULTIMO_ADMIN_ACTIVO', describir(r));
  }
);

await caso(
  { id: 'SG-10', tecnica: 'Reglas de seguridad', campo: 'registro.numero_documento', regla: 'No se admite documento duplicado', esperado: 'Rechazo 409 DOCUMENTO_DUPLICADO' },
  async () => {
    const { r } = await registrar({ numero_documento: usuarioCorreoValido.payload.numero_documento, tipo_documento: 'CC' });
    return cumple(r.status === 409 && r.body?.codigo === 'DOCUMENTO_DUPLICADO', describir(r));
  }
);

// ---------- Persistencia de resultados ----------
const porTecnica = {};
for (const r of resultados) {
  porTecnica[r.tecnica] ??= { total: 0, pasa: 0, falla: 0, error: 0 };
  porTecnica[r.tecnica].total += 1;
  if (r.estado === 'PASA') porTecnica[r.tecnica].pasa += 1;
  else if (r.estado === 'FALLA') porTecnica[r.tecnica].falla += 1;
  else porTecnica[r.tecnica].error += 1;
}
const total = resultados.length;
const pasa = resultados.filter((r) => r.estado === 'PASA').length;
const falla = resultados.filter((r) => r.estado === 'FALLA').length;
const error = resultados.filter((r) => r.estado === 'ERROR').length;

const salida = {
  proyecto: 'BikeStore (Web_BikeStore_svm)',
  fecha_ejecucion: new Date().toISOString(),
  entorno: { base_url: BASE_URL, base_datos: 'bikestore_caja_negra', navegador: 'No aplica (API REST)' },
  resumen: { total, pasa, falla, error, porcentaje_exito: Number(((pasa / total) * 100).toFixed(2)) },
  por_tecnica: porTecnica,
  casos: resultados,
};
fs.writeFileSync(path.join(__dirname, 'resultados.json'), JSON.stringify(salida, null, 2), 'utf8');

const lineas = [
  '# Resumen de ejecución — pruebas de caja negra BikeStore',
  '',
  `- Fecha: ${salida.fecha_ejecucion}`,
  `- Entorno: ${BASE_URL} sobre base de datos \`bikestore_caja_negra\``,
  `- Total de casos: **${total}**`,
  `- Pasan: **${pasa}**`,
  `- Fallan: **${falla}**`,
  `- Con error de ejecución: **${error}**`,
  `- Porcentaje de éxito: **${salida.resumen.porcentaje_exito}%**`,
  '',
  '| Técnica | Casos | Pasan | Fallan | Error | % éxito |',
  '|---|---:|---:|---:|---:|---:|',
];
for (const [tecnica, v] of Object.entries(porTecnica)) {
  lineas.push(`| ${tecnica} | ${v.total} | ${v.pasa} | ${v.falla} | ${v.error} | ${((v.pasa / v.total) * 100).toFixed(2)}% |`);
}
const noPasan = resultados.filter((r) => r.estado !== 'PASA');
if (noPasan.length > 0) {
  lineas.push('', '## Casos que no pasan', '');
  for (const r of noPasan) {
    lineas.push(`- **${r.id}** (${r.estado}) — ${r.campo}: esperado ${r.esperado}; obtenido ${r.obtenido}`);
  }
}
fs.writeFileSync(path.join(__dirname, 'RESUMEN.md'), lineas.join('\n') + '\n', 'utf8');

console.log(`Casos ejecutados: ${total} | PASA: ${pasa} | FALLA: ${falla} | ERROR: ${error}`);
console.log(`Resultados: ${path.join(__dirname, 'resultados.json')}`);
process.exit(falla > 0 || error > 0 ? 1 : 0);
