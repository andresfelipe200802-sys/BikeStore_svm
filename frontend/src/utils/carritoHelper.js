import { carritoApi } from '../api/client.js';
import {
  actualizarCantidadVisitante,
  agregarItemVisitante,
  contarUnidadesVisitante,
  eliminarItemVisitante,
} from './visitorCart.js';

function sincronizarEstadoCarrito(items, { setCantidadCarrito, sincronizarItemsCarrito }) {
  if (typeof sincronizarItemsCarrito === 'function') {
    sincronizarItemsCarrito(items);
    return;
  }
  const lista = Array.isArray(items) ? items : [];
  setCantidadCarrito?.(lista.reduce((acc, it) => acc + Number(it.cantidad || 0), 0));
}

/**
 * Añade unidades al carrito visitante (localStorage) o autenticado (PostgreSQL)
 * sin permitir la acción a administradores.
 */
export async function agregarProductoAlCarrito({
  producto,
  cantidad = 1,
  estaAutenticado,
  esAdmin,
  setCantidadCarrito,
  sincronizarItemsCarrito,
  notificar,
}) {
  if (!producto) return false;

  if (esAdmin) {
    notificar?.('alerta', 'Las cuentas de administrador no realizan compras con carrito.');
    return false;
  }

  if (Number(producto.existencias ?? 0) <= 0 || producto.agotado) {
    notificar?.('error', `"${producto.nombre}" se encuentra agotado.`);
    return false;
  }

  if (!estaAutenticado) {
    const res = agregarItemVisitante(producto.id_producto, cantidad, {
      maxExistencias: producto.existencias,
    });
    if (!res.agregado) {
      const msg =
        res.motivo === 'TOPE_ARTICULOS_CARRITO'
          ? 'Alcanzaste el límite de 100 artículos distintos en el carrito.'
          : 'No fue posible agregar el artículo al carrito.';
      notificar?.('error', msg);
      return false;
    }
    if (typeof sincronizarItemsCarrito === 'function') {
      sincronizarItemsCarrito(res.carrito.items);
    } else {
      setCantidadCarrito?.(contarUnidadesVisitante(res.carrito));
    }
    notificar?.(
      res.ajustadoPorTope ? 'alerta' : 'exito',
      res.ajustadoPorTope
        ? `Cantidad ajustada al tope disponible de "${producto.nombre}" (${producto.existencias} u.).`
        : `"${producto.nombre}" agregado a tu carrito.`
    );
    return true;
  }

  try {
    const resp = await carritoApi.agregar({ id_producto: producto.id_producto, cantidad });
    const items = resp?.datos?.items || [];
    sincronizarEstadoCarrito(items, { setCantidadCarrito, sincronizarItemsCarrito });
    notificar?.('exito', `"${producto.nombre}" agregado a tu carrito.`);
    return true;
  } catch (err) {
    notificar?.('error', err?.mensaje || 'No pudimos agregar el producto a tu carrito.');
    return false;
  }
}

/**
 * Actualiza directamente la cantidad de un producto ya agregado al carrito
 * (si nuevaCantidad <= 0 lo retira). Funciona tanto para visitante como cliente autenticado.
 */
export async function actualizarCantidadProductoEnCarrito({
  producto,
  nuevaCantidad,
  estaAutenticado,
  esAdmin,
  setCantidadCarrito,
  sincronizarItemsCarrito,
  notificar,
}) {
  if (!producto || esAdmin) return false;

  const cantidadObjetivo = Math.trunc(Number(nuevaCantidad) || 0);
  if (cantidadObjetivo <= 0) {
    return eliminarProductoDelCarrito({
      producto,
      estaAutenticado,
      esAdmin,
      setCantidadCarrito,
      sincronizarItemsCarrito,
      notificar,
    });
  }

  const existencias = Number(producto.existencias ?? 0);
  if (existencias > 0 && cantidadObjetivo > existencias) {
    notificar?.(
      'alerta',
      `Solo hay ${existencias} ${existencias === 1 ? 'unidad disponible' : 'unidades disponibles'} de "${producto.nombre}".`
    );
    return false;
  }

  if (!estaAutenticado) {
    const carritoActualizado = actualizarCantidadVisitante(producto.id_producto, cantidadObjetivo, {
      maxExistencias: existencias > 0 ? existencias : undefined,
    });
    if (typeof sincronizarItemsCarrito === 'function') {
      sincronizarItemsCarrito(carritoActualizado.items);
    } else {
      setCantidadCarrito?.(contarUnidadesVisitante(carritoActualizado));
    }
    return true;
  }

  try {
    const resp = await carritoApi.actualizar(producto.id_producto, { cantidad: cantidadObjetivo });
    const items = resp?.datos?.items || [];
    sincronizarEstadoCarrito(items, { setCantidadCarrito, sincronizarItemsCarrito });
    return true;
  } catch (err) {
    notificar?.('error', err?.mensaje || 'No pudimos actualizar la cantidad en tu carrito.');
    return false;
  }
}

/**
 * Retira completamente un producto del carrito (visitante o cliente autenticado).
 */
export async function eliminarProductoDelCarrito({
  producto,
  estaAutenticado,
  esAdmin,
  setCantidadCarrito,
  sincronizarItemsCarrito,
  notificar,
}) {
  if (!producto || esAdmin) return false;

  if (!estaAutenticado) {
    const carritoActualizado = eliminarItemVisitante(producto.id_producto);
    if (typeof sincronizarItemsCarrito === 'function') {
      sincronizarItemsCarrito(carritoActualizado.items);
    } else {
      setCantidadCarrito?.(contarUnidadesVisitante(carritoActualizado));
    }
    notificar?.('info', `"${producto.nombre}" retirado de tu carrito.`);
    return true;
  }

  try {
    const resp = await carritoApi.eliminar(producto.id_producto);
    const items = resp?.datos?.items || [];
    sincronizarEstadoCarrito(items, { setCantidadCarrito, sincronizarItemsCarrito });
    notificar?.('info', `"${producto.nombre}" retirado de tu carrito.`);
    return true;
  } catch (err) {
    notificar?.('error', err?.mensaje || 'No pudimos retirar el producto de tu carrito.');
    return false;
  }
}
