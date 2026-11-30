/**
 * Cliente HTTP centralizado para BikeStore v1.
 * Respeta contratos Zod .strict() del backend, Idempotency-Key y discriminación de 401/409.
 */

const DEFAULT_BASE_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) || '/api';

let tokenProvider = () => null;
let authInvalidatedHandler = null;
let authRefresher = null;

export class ApiError extends Error {
  constructor(status, codigo, mensaje, detalles = undefined) {
    super(mensaje);
    this.name = 'ApiError';
    this.status = status;
    this.codigo = codigo;
    this.mensaje = mensaje;
    this.detalles = detalles;
  }
}

export function setAuthTokenProvider(fn) {
  tokenProvider = typeof fn === 'function' ? fn : () => null;
}

export function setAuthInvalidatedHandler(fn) {
  authInvalidatedHandler = typeof fn === 'function' ? fn : null;
}

export function setAuthRefresher(fn) {
  authRefresher = typeof fn === 'function' ? fn : null;
}

/**
 * Construye URLSearchParams omitiendo undefined, null y cadenas vacías ("")
 * para evitar que z.coerce.number().int().positive() convierta "" en 0.
 */
export function construirQueryString(params) {
  if (!params || typeof params !== 'object') return '';
  const search = new URLSearchParams();
  for (const [clave, valor] of Object.entries(params)) {
    if (valor === undefined || valor === null) continue;
    const texto = typeof valor === 'string' ? valor.trim() : String(valor);
    if (texto === '') continue;
    search.set(clave, texto);
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

/**
 * Codifica de forma segura un segmento dinámico de ruta URL e impide traversal ('.', '..')
 * o inyección de separadores/query/fragmentos en rutas /api/*.
 */
export function encodePathSegment(valor, nombre = 'id') {
  if (valor === undefined || valor === null) {
    throw new ApiError(400, 'VALIDACION_INVALIDA', `El parámetro de ruta '${nombre}' es obligatorio.`);
  }
  const limpio = String(valor).trim();
  if (!limpio || limpio === '.' || limpio === '..' || /[\r\n\0]/.test(limpio)) {
    throw new ApiError(400, 'VALIDACION_INVALIDA', `El parámetro de ruta '${nombre}' no es válido.`);
  }
  return encodeURIComponent(limpio);
}

/**
 * Limpia cuerpos JSON antes de enviarlos a rutas Zod .strict():
 * - Omite claves undefined o cadenas vacías.
 * - Convierte cadenas vacías a null solo en campos explícitamente nulables (nullableKeys).
 */
export function limpiarPayload(payload, { nullableKeys = [] } = {}) {
  if (!payload || typeof payload !== 'object') return payload;
  if (Array.isArray(payload)) {
    return payload.map((item) =>
      item && typeof item === 'object' ? limpiarPayload(item, { nullableKeys }) : item
    );
  }

  const nullableSet = new Set(nullableKeys);
  const limpio = {};

  for (const [clave, valor] of Object.entries(payload)) {
    if (valor === undefined) continue;
    if (typeof valor === 'string') {
      const recorte = valor.trim();
      if (recorte === '') {
        if (nullableSet.has(clave)) limpio[clave] = null;
        continue;
      }
      limpio[clave] = valor;
      continue;
    }
    if (Array.isArray(valor)) {
      limpio[clave] = limpiarPayload(valor, { nullableKeys });
      continue;
    }
    limpio[clave] = valor;
  }

  return limpio;
}

function parseJsonSeguro(texto) {
  if (!texto) return null;
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

export async function apiRequest(ruta, opciones = {}) {
  const {
    method = 'GET',
    query,
    body,
    nullableKeys = [],
    headers = {},
    token,
    idempotencyKey,
    suppressAuthInvalidation = false,
    signal,
    baseUrl = DEFAULT_BASE_URL,
    _esReintentoAuth = false,
  } = opciones;

  const rutaNormalizada = ruta.startsWith('/') ? ruta : `/${ruta}`;
  const qs = construirQueryString(query);
  const url = `${String(baseUrl).replace(/\/$/, '')}${rutaNormalizada}${qs}`;

  const reqHeaders = {
    Accept: 'application/json',
    'X-Requested-With': 'BikeStore',
    ...headers,
  };
  const jwt = token !== undefined ? token : tokenProvider();
  if (jwt) {
    reqHeaders.Authorization = `Bearer ${jwt}`;
  }
  if (idempotencyKey) {
    reqHeaders['Idempotency-Key'] = idempotencyKey;
  }

  let bodySerializado;
  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
    bodySerializado = JSON.stringify(limpiarPayload(body, { nullableKeys }));
  }

  let respuesta;
  try {
    respuesta = await fetch(url, {
      method,
      headers: reqHeaders,
      body: bodySerializado,
      credentials: 'include',
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError(
      0,
      'ERROR_RED',
      'No fue posible conectar con el servidor de BikeStore. Verifica tu conexión e intenta de nuevo.'
    );
  }

  const textoPlano = await respuesta.text();
  const data = parseJsonSeguro(textoPlano);

  if (!respuesta.ok) {
    const codigo = data?.codigo || (respuesta.status >= 500 ? 'ERROR_SERVIDOR' : 'ERROR_HTTP');
    const detalleMensaje =
      Array.isArray(data?.detalles) && typeof data.detalles[0]?.message === 'string'
        ? data.detalles[0].message
        : '';
    const mensaje =
      data?.mensaje ||
      detalleMensaje ||
      (respuesta.status === 429
        ? 'Has realizado demasiadas solicitudes en poco tiempo. Espera un momento e intenta nuevamente.'
        : respuesta.status >= 500
          ? 'El servicio presentó una falla temporal. Intenta de nuevo en unos instantes.'
          : 'No fue posible completar la solicitud.');

    const error = new ApiError(respuesta.status, codigo, mensaje, data?.detalles);

    const esRutaAuth =
      rutaNormalizada === '/auth' || rutaNormalizada.startsWith('/auth/');
    const debeIntentarRefresh =
      !_esReintentoAuth &&
      !suppressAuthInvalidation &&
      !esRutaAuth &&
      Boolean(jwt) &&
      respuesta.status === 401 &&
      codigo === 'TOKEN_INVALIDO' &&
      typeof authRefresher === 'function';

    if (debeIntentarRefresh) {
      try {
        const resRefresh = await authRefresher(jwt);
        const nuevoToken =
          typeof resRefresh === 'string' ? resRefresh : resRefresh?.token;
        if (nuevoToken) {
          return await apiRequest(ruta, {
            ...opciones,
            token: nuevoToken,
            _esReintentoAuth: true,
          });
        }
      } catch (refreshErr) {
        if (refreshErr?.status !== 0 && authInvalidatedHandler) {
          authInvalidatedHandler(refreshErr);
        }
        throw refreshErr;
      }
    }

    const esSesionInvalida =
      !suppressAuthInvalidation &&
      ((respuesta.status === 401 && codigo !== 'CREDENCIALES_INVALIDAS') ||
        (respuesta.status === 403 && codigo === 'USUARIO_INACTIVO'));

    if (esSesionInvalida && authInvalidatedHandler) {
      authInvalidatedHandler(error);
    }

    throw error;
  }

  if (!data || typeof data !== 'object') {
    throw new ApiError(
      respuesta.status,
      'RESPUESTA_INVALIDA',
      'La respuesta del servidor no tiene el formato JSON esperado.'
    );
  }

  return data;
}

export const api = {
  get: (ruta, opciones) => apiRequest(ruta, { ...opciones, method: 'GET' }),
  post: (ruta, body, opciones) => apiRequest(ruta, { ...opciones, method: 'POST', body }),
  put: (ruta, body, opciones) => apiRequest(ruta, { ...opciones, method: 'PUT', body }),
  patch: (ruta, body, opciones) => apiRequest(ruta, { ...opciones, method: 'PATCH', body }),
  del: (ruta, opciones) => apiRequest(ruta, { ...opciones, method: 'DELETE' }),
};

export const authApi = {
  registro: (datos) =>
    api.post('/auth/registro', datos, {
      nullableKeys: ['segundo_apellido'],
      suppressAuthInvalidation: true,
    }),
  login: (credenciales) =>
    api.post('/auth/login', credenciales, { suppressAuthInvalidation: true }),
  refresh: (idempotencyKey) =>
    api.post('/auth/refresh', undefined, {
      idempotencyKey,
      token: null,
      suppressAuthInvalidation: true,
    }),
  logout: (token) =>
    api.post('/auth/logout', undefined, { token, suppressAuthInvalidation: true }),
  recuperar: (correo) =>
    api.post('/auth/recuperar', { correo }, { suppressAuthInvalidation: true }),
  restablecer: ({ token, nueva_contrasena }) =>
    api.post('/auth/restablecer', { token, nueva_contrasena }, { suppressAuthInvalidation: true }),
};

export const perfilApi = {
  obtener: (token) => api.get('/perfil', token ? { token } : undefined),
  actualizar: (datos) =>
    api.put('/perfil', datos, { nullableKeys: ['segundo_apellido'] }),
  cambiarContrasena: ({ contrasena_actual, nueva_contrasena }) =>
    api.patch('/perfil/contrasena', { contrasena_actual, nueva_contrasena }),
};

export const catalogoApi = {
  categorias: (opciones) => api.get('/categorias', opciones),
  productos: (query, opciones) => api.get('/productos', { ...opciones, query }),
  destacado: (opciones) => api.get('/productos/destacado', opciones),
  productoPorId: (id, opciones) => api.get(`/productos/${encodePathSegment(id, 'id')}`, opciones),
};

export const carritoApi = {
  obtener: (token) => api.get('/carrito', token ? { token } : undefined),
  fusionar: (payload, idempotencyKey, token) =>
    api.post('/carrito/fusionar', payload, { idempotencyKey, token }),
  agregar: ({ id_producto, cantidad }) =>
    api.post('/carrito/items', { id_producto, cantidad }),
  actualizar: (idProducto, { cantidad }) =>
    api.patch(`/carrito/items/${encodePathSegment(idProducto, 'idProducto')}`, { cantidad }),
  eliminar: (idProducto) =>
    api.del(`/carrito/items/${encodePathSegment(idProducto, 'idProducto')}`),
};

export const pedidosApi = {
  crear: ({ direccion_envio }) => api.post('/pedidos', { direccion_envio }),
  listar: (query) => api.get('/pedidos', { query }),
  obtener: (id) => api.get(`/pedidos/${encodePathSegment(id, 'id')}`),
  pagar: (id, { metodo_pago, referencia_simulada }, idempotencyKey) =>
    api.post(
      `/pedidos/${encodePathSegment(id, 'id')}/pagos`,
      { metodo_pago, referencia_simulada },
      { idempotencyKey }
    ),
  cancelar: (id, datos) => api.post(`/pedidos/${encodePathSegment(id, 'id')}/cancelar`, datos),
  volverAlCarrito: (id, idempotencyKey) =>
    api.post(`/pedidos/${encodePathSegment(id, 'id')}/volver-al-carrito`, undefined, {
      idempotencyKey,
    }),
};

export const retractosApi = {
  solicitar: (idPedido, payload) =>
    api.post(`/pedidos/${encodePathSegment(idPedido, 'idPedido')}/retractos`, payload),
  listar: (query) => api.get('/retractos', { query }),
  obtener: (id) => api.get(`/retractos/${encodePathSegment(id, 'id')}`),
};

export const adminApi = {
  listarCategorias: () => api.get('/admin/categorias'),
  crearCategoria: (datos) =>
    api.post('/admin/categorias', datos, { nullableKeys: ['descripcion'] }),
  actualizarCategoria: (id, datos) =>
    api.put(`/admin/categorias/${encodePathSegment(id, 'id')}`, datos, {
      nullableKeys: ['descripcion'],
    }),
  cambiarEstadoCategoria: (id, estado) =>
    api.patch(`/admin/categorias/${encodePathSegment(id, 'id')}/estado`, { estado }),
  eliminarCategoria: (id) => api.del(`/admin/categorias/${encodePathSegment(id, 'id')}`),

  listarProductos: (query) => api.get('/admin/productos', { query }),
  crearProducto: (datos) => api.post('/admin/productos', datos),
  actualizarProducto: (id, datos) =>
    api.put(`/admin/productos/${encodePathSegment(id, 'id')}`, datos),
  cambiarEstadoProducto: (id, estado) =>
    api.patch(`/admin/productos/${encodePathSegment(id, 'id')}/estado`, { estado }),
  ajustarExistenciasProducto: (id, existencias) =>
    api.patch(`/admin/productos/${encodePathSegment(id, 'id')}/existencias`, { existencias }),

  listarUsuarios: (query) => api.get('/admin/usuarios', { query }),
  cambiarEstadoUsuario: (id, estado_usuario) =>
    api.patch(`/admin/usuarios/${encodePathSegment(id, 'id')}/estado`, { estado_usuario }),
  cambiarRolUsuario: (id, rol) =>
    api.patch(`/admin/usuarios/${encodePathSegment(id, 'id')}/rol`, { rol }),

  listarPedidos: ({ estado, page, limit } = {}) =>
    api.get('/admin/pedidos', { query: { estado, page, limit } }),
  obtenerPedido: (id, token) =>
    api.get(`/admin/pedidos/${encodePathSegment(id, 'id')}`, token ? { token } : undefined),
  cambiarEstadoPedido: (id, datos) =>
    api.patch(`/admin/pedidos/${encodePathSegment(id, 'id')}/estado`, datos),
  confirmarReembolsoPedido: (id, datos) =>
    api.patch(`/admin/pedidos/${encodePathSegment(id, 'id')}/reembolso`, datos),

  listarRetractos: (query) => api.get('/admin/retractos', { query }),
  obtenerRetracto: (id) => api.get(`/admin/retractos/${encodePathSegment(id, 'id')}`),
  decidirRetracto: (id, datos) =>
    api.patch(`/admin/retractos/${encodePathSegment(id, 'id')}/decision`, datos),
  registrarRecepcionRetracto: (id, datos) =>
    api.patch(`/admin/retractos/${encodePathSegment(id, 'id')}/recepcion`, datos),
  confirmarReembolsoRetracto: (id, datos) =>
    api.patch(`/admin/retractos/${encodePathSegment(id, 'id')}/reembolso`, datos),

  obtenerResumenReportes: (query) => api.get('/admin/reportes/resumen', { query }),
  obtenerReporteVentas: (query) => api.get('/admin/reportes/ventas', { query }),
};

export function obtenerPedidoAdminDetalle(token, id) {
  return adminApi.obtenerPedido(id, token);
}
