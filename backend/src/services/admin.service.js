import { buildBogotaDateBoundsUtc, inPlaceholders, query, withTransaction } from '../config/db.js';
import { AppError } from '../middlewares/error.middleware.js';
import { fromCents, multiplyCents, toCents } from '../utils/decimal.js';
import { escapeLike } from '../utils/documento.js';
import { revocarSesionesUsuarioLocked } from './auth.service.js';

// ---------------- Categorías ----------------
export async function listarCategoriasAdmin() {
  const { rows } = await query(`SELECT * FROM categoria ORDER BY id_categoria ASC`);
  return rows;
}

export async function crearCategoria({ nombre, descripcion }) {
  const ins = await query(
    `INSERT INTO categoria (nombre, descripcion) VALUES (?, ?)`,
    [nombre.trim(), descripcion ? descripcion.trim() : null]
  );
  const { rows } = await query(`SELECT * FROM categoria WHERE id_categoria = ?`, [ins.insertId]);
  return rows[0];
}

export async function actualizarCategoria(idCategoria, { nombre, descripcion }) {
  const upd = await query(
    `UPDATE categoria SET nombre = ?, descripcion = ? WHERE id_categoria = ?`,
    [nombre.trim(), descripcion ? descripcion.trim() : null, idCategoria]
  );
  if (upd.rowCount === 0) throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Categoría no encontrada.');
  const { rows } = await query(`SELECT * FROM categoria WHERE id_categoria = ?`, [idCategoria]);
  return rows[0];
}

export async function cambiarEstadoCategoria(idCategoria, { estado }) {
  const upd = await query(
    `UPDATE categoria SET estado = ? WHERE id_categoria = ?`,
    [estado ? 1 : 0, idCategoria]
  );
  if (upd.rowCount === 0) throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Categoría no encontrada.');
  const { rows } = await query(`SELECT * FROM categoria WHERE id_categoria = ?`, [idCategoria]);
  return rows[0];
}

export async function eliminarCategoria(idCategoria) {
  return withTransaction(async (client) => {
    const prod = await client.query(`SELECT 1 FROM producto WHERE id_categoria = ? LIMIT 1`, [idCategoria]);
    if (prod.rows.length > 0) {
      throw new AppError(
        409,
        'CATEGORIA_CON_PRODUCTOS',
        'No se puede eliminar la categoría porque tiene productos asociados. Inactívala en su lugar.'
      );
    }
    const del = await client.query(`DELETE FROM categoria WHERE id_categoria = ?`, [idCategoria]);
    if (del.rowCount === 0) {
      throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Categoría no encontrada.');
    }
    return { eliminado: true, id_categoria: idCategoria };
  });
}

// ---------------- Productos ----------------
export async function listarProductosAdmin({ q, id_categoria, estado, page, limit }) {
  const conds = [];
  const params = [];

  if (id_categoria !== undefined) {
    params.push(id_categoria);
    conds.push(`p.id_categoria = ?`);
  }
  if (estado !== undefined) {
    params.push(estado ? 1 : 0);
    conds.push(`p.estado = ?`);
  }
  if (q && q.trim()) {
    const patron = `%${escapeLike(q.trim())}%`;
    params.push(patron, patron);
    conds.push(
      `(LOWER(p.nombre) LIKE LOWER(?) ESCAPE '\\\\' OR LOWER(p.descripcion) LIKE LOWER(?) ESCAPE '\\\\')`
    );
  }

  const where = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
  const countRes = await query(
    `SELECT CAST(COUNT(*) AS SIGNED) AS total FROM producto p ${where}`,
    params
  );
  const total = Number(countRes.rows[0].total);
  const offset = (page - 1) * limit;

  const { rows } = await query(
    `SELECT p.*, c.nombre AS categoria_nombre, c.estado AS categoria_estado
     FROM producto p
     JOIN categoria c ON c.id_categoria = p.id_categoria
     ${where}
     ORDER BY p.id_producto DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    items: rows.map(limpiarColumnasInternasPedido),
    meta: { page, limit, total, total_paginas: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function crearProducto(datos) {
  const catRes = await query(`SELECT id_categoria FROM categoria WHERE id_categoria = ?`, [datos.id_categoria]);
  if (catRes.rows.length === 0) {
    throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'La categoría indicada no existe.');
  }

  const ins = await query(
    `INSERT INTO producto (id_categoria, nombre, descripcion, precio, existencias, imagen_url)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      datos.id_categoria,
      datos.nombre.trim(),
      datos.descripcion.trim(),
      fromCents(toCents(datos.precio)),
      datos.existencias,
      datos.imagen_url.trim(),
    ]
  );
  const { rows } = await query(`SELECT * FROM producto WHERE id_producto = ?`, [ins.insertId]);
  return rows[0];
}

export async function actualizarProducto(idProducto, datos) {
  const catRes = await query(`SELECT id_categoria FROM categoria WHERE id_categoria = ?`, [datos.id_categoria]);
  if (catRes.rows.length === 0) {
    throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'La categoría indicada no existe.');
  }

  // No modifica existencias para prevenir lost updates frente a compras concurrentes
  const upd = await query(
    `UPDATE producto
     SET id_categoria = ?, nombre = ?, descripcion = ?, precio = ?, imagen_url = ?
     WHERE id_producto = ?`,
    [
      datos.id_categoria,
      datos.nombre.trim(),
      datos.descripcion.trim(),
      fromCents(toCents(datos.precio)),
      datos.imagen_url.trim(),
      idProducto,
    ]
  );
  if (upd.rowCount === 0) throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Producto no encontrado.');
  const { rows } = await query(`SELECT * FROM producto WHERE id_producto = ?`, [idProducto]);
  return rows[0];
}

export async function cambiarEstadoProducto(idProducto, { estado }) {
  const upd = await query(
    `UPDATE producto SET estado = ? WHERE id_producto = ?`,
    [estado ? 1 : 0, idProducto]
  );
  if (upd.rowCount === 0) throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Producto no encontrado.');
  const { rows } = await query(`SELECT * FROM producto WHERE id_producto = ?`, [idProducto]);
  return rows[0];
}

export async function ajustarExistenciasProducto(idProducto, { existencias }) {
  return withTransaction(async (client) => {
    const upd = await client.query(
      `UPDATE producto SET existencias = ? WHERE id_producto = ?`,
      [existencias, idProducto]
    );
    if (upd.rowCount === 0) throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Producto no encontrado.');
    const { rows } = await client.query(`SELECT * FROM producto WHERE id_producto = ?`, [idProducto]);
    return rows[0];
  });
}

// ---------------- Usuarios y Rol Único (RF-28) ----------------
export async function listarUsuariosAdmin({ q, page, limit }) {
  const params = [];
  let where = '';
  if (q && q.trim()) {
    const patron = `%${escapeLike(q.trim())}%`;
    params.push(patron, patron, patron, patron);
    where = `WHERE (LOWER(u.nombre) LIKE LOWER(?) ESCAPE '\\\\'
                 OR LOWER(u.primer_apellido) LIKE LOWER(?) ESCAPE '\\\\'
                 OR LOWER(u.correo) LIKE LOWER(?) ESCAPE '\\\\'
                 OR LOWER(u.numero_documento) LIKE LOWER(?) ESCAPE '\\\\')`;
  }

  const countRes = await query(
    `SELECT CAST(COUNT(*) AS SIGNED) AS total FROM usuario u ${where}`,
    params
  );
  const total = Number(countRes.rows[0].total);
  const offset = (page - 1) * limit;

  const { rows } = await query(
    `SELECT u.id_usuario, u.tipo_documento, u.numero_documento, u.nombre, u.primer_apellido,
            u.segundo_apellido, u.telefono, u.correo, u.estado_usuario, u.fecha_registro, r.nombre AS rol
     FROM usuario u
     JOIN usuario_rol ur ON ur.id_usuario = u.id_usuario
     JOIN rol r ON r.id_rol = ur.id_rol
     ${where}
     ORDER BY u.id_usuario ASC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    items: rows.map(limpiarColumnasInternasPedido),
    meta: { page, limit, total, total_paginas: Math.max(1, Math.ceil(total / limit)) },
  };
}

async function bloquearObjetivoYAdminsActivos(client, targetUserId) {
  const { rows } = await client.query(
    `SELECT u.id_usuario, u.correo, u.estado_usuario, r.nombre AS rol
     FROM usuario u
     JOIN usuario_rol ur ON ur.id_usuario = u.id_usuario
     JOIN rol r ON r.id_rol = ur.id_rol
     WHERE u.id_usuario = ?
        OR (r.nombre = 'ADMIN' AND u.estado_usuario = 'ACTIVO')
     ORDER BY u.id_usuario ASC
     FOR UPDATE`,
    [targetUserId]
  );
  const target = rows.find((r) => r.id_usuario === targetUserId) || null;
  if (!target) {
    throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Usuario no encontrado.');
  }
  const otherActiveAdmins = rows.filter(
    (r) => r.rol === 'ADMIN' && r.estado_usuario === 'ACTIVO' && r.id_usuario !== targetUserId
  );
  return { target, otherActiveAdmins };
}

export async function cambiarEstadoUsuario(targetUserId, { estado_usuario }) {
  return withTransaction(async (client) => {
    const { target, otherActiveAdmins } = await bloquearObjetivoYAdminsActivos(client, targetUserId);

    if (target.rol === 'ADMIN' && target.estado_usuario === 'ACTIVO' && estado_usuario === 'INACTIVO') {
      if (otherActiveAdmins.length < 1) {
        throw new AppError(
          409,
          'ULTIMO_ADMIN_ACTIVO',
          'No es posible desactivar ni degradar al último administrador activo del sistema.'
        );
      }
    }

    if (estado_usuario === 'INACTIVO') {
      await revocarSesionesUsuarioLocked(client, targetUserId, 'ADMIN_INACTIVACION');
      await client.query(
        `UPDATE token_recuperacion SET fecha_uso = UTC_TIMESTAMP(6) WHERE id_usuario = ? AND fecha_uso IS NULL`,
        [targetUserId]
      );
    }

    await client.query(
      `UPDATE usuario
       SET estado_usuario = ?,
           token_version = token_version + 1
       WHERE id_usuario = ?`,
      [estado_usuario, targetUserId]
    );
    const upd = await client.query(
      `SELECT id_usuario, correo, estado_usuario, token_version
       FROM usuario
       WHERE id_usuario = ?`,
      [targetUserId]
    );
    return { ...upd.rows[0], rol: target.rol };
  });
}

export async function cambiarRolUsuario(adminId, targetUserId, { rol }) {
  return withTransaction(async (client) => {
    const { target, otherActiveAdmins } = await bloquearObjetivoYAdminsActivos(client, targetUserId);

    if (target.rol === 'ADMIN' && target.estado_usuario === 'ACTIVO' && rol !== 'ADMIN') {
      if (otherActiveAdmins.length < 1) {
        throw new AppError(
          409,
          'ULTIMO_ADMIN_ACTIVO',
          'No es posible desactivar ni degradar al último administrador activo del sistema.'
        );
      }
    }

    const rolRes = await client.query(`SELECT id_rol FROM rol WHERE nombre = ?`, [rol]);
    if (rolRes.rows.length === 0) {
      throw new AppError(400, 'VALIDACION_INVALIDA', 'Rol no válido.');
    }

    await revocarSesionesUsuarioLocked(client, targetUserId, 'LOGOUT_GLOBAL');
    await client.query(
      `UPDATE token_recuperacion SET fecha_uso = UTC_TIMESTAMP(6) WHERE id_usuario = ? AND fecha_uso IS NULL`,
      [targetUserId]
    );

    await client.query(
      `UPDATE usuario_rol
       SET id_rol = ?, asignado_por = ?, fecha_asignacion = UTC_TIMESTAMP(6)
       WHERE id_usuario = ?`,
      [rolRes.rows[0].id_rol, adminId, targetUserId]
    );

    await client.query(
      `UPDATE usuario
       SET token_version = token_version + 1
       WHERE id_usuario = ?`,
      [targetUserId]
    );
    const upd = await client.query(
      `SELECT id_usuario, correo, estado_usuario, token_version
       FROM usuario
       WHERE id_usuario = ?`,
      [targetUserId]
    );

    return { ...upd.rows[0], rol };
  });
}

function limpiarColumnasInternasPedido(row) {
  if (!row) return row;
  const {
    usuario_pendiente_unico: _u,
    clave_idempotencia_carrito: _c,
    resultado_devolucion_carrito: _r,
    fecha_devolucion_carrito: _f,
    ...limpio
  } = row;
  return limpio;
}

// ---------------- Pedidos y Reembolsos Pre-envío ----------------
export async function listarPedidosAdmin({ estado, page, limit }) {
  const params = [];
  let where = '';
  if (estado) {
    params.push(estado);
    where = `WHERE p.estado_pedido = ?`;
  }

  const countRes = await query(
    `SELECT CAST(COUNT(*) AS SIGNED) AS total FROM pedido p ${where}`,
    params
  );
  const total = Number(countRes.rows[0].total);
  const offset = (page - 1) * limit;

  const { rows } = await query(
    `SELECT p.*, u.nombre AS cliente_nombre, u.primer_apellido AS cliente_apellido, u.correo AS cliente_correo
     FROM pedido p
     JOIN usuario u ON u.id_usuario = p.id_usuario
     ${where}
     ORDER BY p.fecha_pedido DESC, p.id_pedido DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    items: rows.map(limpiarColumnasInternasPedido),
    meta: { page, limit, total, total_paginas: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function obtenerDetallePedidoAdmin(idPedido) {
  const pedRes = await query(
    `SELECT p.*,
            u.nombre AS cliente_nombre,
            u.primer_apellido AS cliente_apellido,
            u.correo AS cliente_correo,
            u.telefono AS cliente_telefono,
            u.tipo_documento AS cliente_tipo_documento,
            u.numero_documento AS cliente_numero_documento
     FROM pedido p
     JOIN usuario u ON u.id_usuario = p.id_usuario
     WHERE p.id_pedido = ?`,
    [idPedido]
  );
  if (pedRes.rows.length === 0) {
    throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Pedido no encontrado.');
  }

  const [detallesRes, pagosRes] = await Promise.all([
    query(
      `SELECT dp.id_detalle_pedido, dp.id_producto, p.nombre, p.imagen_url, dp.cantidad, dp.precio_unitario
       FROM detalle_pedido dp
       JOIN producto p ON p.id_producto = dp.id_producto
       WHERE dp.id_pedido = ?
       ORDER BY dp.id_detalle_pedido ASC`,
      [idPedido]
    ),
    query(
      `SELECT id_pago, metodo_pago, referencia_simulada, numero_intento, monto, estado_pago, motivo_resultado, fecha_pago
       FROM pago
       WHERE id_pedido = ?
       ORDER BY numero_intento ASC`,
      [idPedido]
    ),
  ]);

  return {
    ...limpiarColumnasInternasPedido(pedRes.rows[0]),
    detalles: detallesRes.rows,
    pagos: pagosRes.rows,
  };
}

export async function cambiarEstadoPedidoAdmin(adminId, idPedido, { estado_pedido, motivo_cancelacion }) {
  return withTransaction(async (client) => {
    const pedRes = await client.query(
      `SELECT id_pedido, estado_pedido FROM pedido WHERE id_pedido = ? FOR UPDATE`,
      [idPedido]
    );
    if (pedRes.rows.length === 0) {
      throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Pedido no encontrado.');
    }
    const actual = pedRes.rows[0].estado_pedido;

    if (estado_pedido === 'ENVIADO') {
      if (actual !== 'PAGADO') {
        throw new AppError(409, 'TRANSICION_ESTADO_INVALIDA', `No se puede pasar de ${actual} a ENVIADO.`);
      }
      await client.query(
        `UPDATE pedido SET estado_pedido = 'ENVIADO', fecha_envio = UTC_TIMESTAMP(6) WHERE id_pedido = ?`,
        [idPedido]
      );
      const upd = await client.query(`SELECT * FROM pedido WHERE id_pedido = ?`, [idPedido]);
      return limpiarColumnasInternasPedido(upd.rows[0]);
    }

    if (estado_pedido === 'ENTREGADO') {
      if (actual !== 'ENVIADO') {
        throw new AppError(409, 'TRANSICION_ESTADO_INVALIDA', `No se puede pasar de ${actual} a ENTREGADO.`);
      }
      await client.query(
        `UPDATE pedido SET estado_pedido = 'ENTREGADO', fecha_entrega = UTC_TIMESTAMP(6) WHERE id_pedido = ?`,
        [idPedido]
      );
      const upd = await client.query(`SELECT * FROM pedido WHERE id_pedido = ?`, [idPedido]);
      return limpiarColumnasInternasPedido(upd.rows[0]);
    }

    if (estado_pedido === 'CANCELADO') {
      if (actual !== 'PENDIENTE' && actual !== 'PAGADO') {
        throw new AppError(409, 'TRANSICION_ESTADO_INVALIDA', `No se puede cancelar un pedido en estado ${actual}.`);
      }
      if (!motivo_cancelacion || motivo_cancelacion.trim().length < 3) {
        throw new AppError(400, 'VALIDACION_INVALIDA', 'El motivo de cancelación es obligatorio para el administrador.');
      }

      const detRes = await client.query(
        `SELECT id_producto, cantidad FROM detalle_pedido WHERE id_pedido = ? ORDER BY id_producto ASC FOR UPDATE`,
        [idPedido]
      );
      const prodIds = detRes.rows.map((d) => d.id_producto);
      if (prodIds.length > 0) {
        await client.query(
          `SELECT id_producto FROM producto WHERE id_producto IN (${inPlaceholders(prodIds)}) ORDER BY id_producto ASC FOR UPDATE`,
          prodIds
        );
        for (const item of detRes.rows) {
          await client.query(`UPDATE producto SET existencias = existencias + ? WHERE id_producto = ?`, [
            item.cantidad,
            item.id_producto,
          ]);
        }
      }

      const wasPaid = actual === 'PAGADO';
      const estadoReemb = wasPaid ? 'PENDIENTE_REEMBOLSO' : 'NO_APLICA';
      await client.query(
        `UPDATE pedido
         SET estado_pedido = 'CANCELADO',
             fecha_cancelacion = UTC_TIMESTAMP(6),
             motivo_cancelacion = ?,
             cancelado_por = ?,
             estado_reembolso_cancelacion = ?,
             fecha_limite_reembolso_cancelacion = CASE WHEN ? = 'PENDIENTE_REEMBOLSO' THEN DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 15 DAY) ELSE NULL END
         WHERE id_pedido = ?`,
        [motivo_cancelacion.trim(), adminId, estadoReemb, estadoReemb, idPedido]
      );
      const upd = await client.query(`SELECT * FROM pedido WHERE id_pedido = ?`, [idPedido]);
      return limpiarColumnasInternasPedido(upd.rows[0]);
    }

    throw new AppError(409, 'TRANSICION_ESTADO_INVALIDA', 'Transición de estado no permitida.');
  });
}

export async function confirmarReembolsoCancelacionPedido(idPedido, { observacion }) {
  return withTransaction(async (client) => {
    const pedRes = await client.query(
      `SELECT id_pedido, estado_pedido, estado_reembolso_cancelacion, datos_reembolso_cancelacion
       FROM pedido
       WHERE id_pedido = ?
       FOR UPDATE`,
      [idPedido]
    );
    if (pedRes.rows.length === 0) {
      throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Pedido no encontrado.');
    }

    const ped = pedRes.rows[0];
    if (ped.estado_pedido !== 'CANCELADO' || ped.estado_reembolso_cancelacion !== 'PENDIENTE_REEMBOLSO') {
      throw new AppError(
        409,
        'TRANSICION_ESTADO_INVALIDA',
        'El pedido no tiene un reembolso pendiente por cancelación pre-envío.'
      );
    }

    const obsText = observacion?.trim()
      ? [ped.datos_reembolso_cancelacion, `Admin: ${observacion.trim()}`].filter(Boolean).join(' | ').slice(0, 500)
      : ped.datos_reembolso_cancelacion;

    await client.query(
      `UPDATE pedido
       SET estado_reembolso_cancelacion = 'REEMBOLSADO',
           fecha_reembolso_cancelacion = UTC_TIMESTAMP(6),
           datos_reembolso_cancelacion = ?
       WHERE id_pedido = ?`,
      [obsText, idPedido]
    );
    const updPed = await client.query(`SELECT * FROM pedido WHERE id_pedido = ?`, [idPedido]);

    // Reembolso 100 % del pedido -> pago pasa a REEMBOLSADO (jerarquía pedido -> pago)
    await client.query(
      `SELECT id_pago FROM pago WHERE id_pedido = ? AND estado_pago = 'APROBADO' ORDER BY id_pago ASC FOR UPDATE`,
      [idPedido]
    );
    await client.query(
      `UPDATE pago
       SET estado_pago = 'REEMBOLSADO'
       WHERE id_pedido = ? AND estado_pago = 'APROBADO'`,
      [idPedido]
    );

    return limpiarColumnasInternasPedido(updPed.rows[0]);
  });
}

// ---------------- Retractos (RETRACTO_LEGAL exclusivamente) ----------------
export async function listarRetractosAdmin({ estado, page, limit }) {
  const params = [];
  let where = '';
  if (estado) {
    params.push(estado);
    where = `WHERE r.estado_retracto = ?`;
  }

  const countRes = await query(
    `SELECT CAST(COUNT(*) AS SIGNED) AS total FROM retracto r ${where}`,
    params
  );
  const total = Number(countRes.rows[0].total);
  const offset = (page - 1) * limit;

  const { rows } = await query(
    `SELECT r.*, u.nombre AS cliente_nombre, u.primer_apellido AS cliente_apellido, u.correo AS cliente_correo
     FROM retracto r
     JOIN usuario u ON u.id_usuario = r.id_usuario
     ${where}
     ORDER BY r.fecha_solicitud DESC, r.id_retracto DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    items: rows.map(limpiarColumnasInternasPedido),
    meta: { page, limit, total, total_paginas: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function obtenerRetractoAdmin(idRetracto) {
  const { rows } = await query(`SELECT * FROM retracto WHERE id_retracto = ?`, [idRetracto]);
  if (rows.length === 0) throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Solicitud de retracto no encontrada.');

  const detalles = await query(
    `SELECT dr.*, dp.id_producto, p.nombre AS producto_nombre, dp.precio_unitario
     FROM detalle_retracto dr
     JOIN detalle_pedido dp ON dp.id_detalle_pedido = dr.id_detalle_pedido
     JOIN producto p ON p.id_producto = dp.id_producto
     WHERE dr.id_retracto = ?
     ORDER BY dr.id_detalle_retracto ASC`,
    [idRetracto]
  );

  return { ...rows[0], detalles: detalles.rows };
}

export async function decidirRetractoAdmin(adminId, idRetracto, { decision, observacion_admin }) {
  return withTransaction(async (client) => {
    const retRes = await client.query(`SELECT * FROM retracto WHERE id_retracto = ? FOR UPDATE`, [idRetracto]);
    if (retRes.rows.length === 0) throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Retracto no encontrado.');

    const ret = retRes.rows[0];
    if (ret.estado_retracto !== 'SOLICITADO') {
      throw new AppError(409, 'TRANSICION_ESTADO_INVALIDA', `El retracto ya se encuentra en estado ${ret.estado_retracto}.`);
    }

    if (decision === 'APROBAR') {
      await client.query(
        `UPDATE retracto
         SET estado_retracto = 'APROBADO_RECEPCION',
             revisado_por = ?,
             observacion_admin = COALESCE(?, observacion_admin)
         WHERE id_retracto = ?`,
        [adminId, observacion_admin ? observacion_admin.trim() : null, idRetracto]
      );
      const upd = await client.query(`SELECT * FROM retracto WHERE id_retracto = ?`, [idRetracto]);
      return upd.rows[0];
    }

    await client.query(
      `UPDATE retracto
       SET estado_retracto = 'RECHAZADO',
           estado_reembolso = 'NO_APLICA',
           monto_reembolso = 0,
           fecha_limite_reembolso = NULL,
           revisado_por = ?,
           observacion_admin = COALESCE(?, observacion_admin)
       WHERE id_retracto = ?`,
      [adminId, observacion_admin ? observacion_admin.trim() : null, idRetracto]
    );
    const upd = await client.query(`SELECT * FROM retracto WHERE id_retracto = ?`, [idRetracto]);
    return upd.rows[0];
  });
}

export async function registrarRecepcionRetractoAdmin(adminId, idRetracto, { observacion_admin, items }) {
  return withTransaction(async (client) => {
    const retRes = await client.query(`SELECT * FROM retracto WHERE id_retracto = ? FOR UPDATE`, [idRetracto]);
    if (retRes.rows.length === 0) throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Retracto no encontrado.');
    const ret = retRes.rows[0];

    if (ret.estado_retracto !== 'APROBADO_RECEPCION' || ret.fecha_recepcion_fisica !== null) {
      throw new AppError(
        409,
        'TRANSICION_ESTADO_INVALIDA',
        'El retracto debe estar en APROBADO_RECEPCION y sin inspección física previa.'
      );
    }

    const linesRes = await client.query(
      `SELECT dr.id_detalle_retracto, dr.cantidad_devuelta, dp.id_producto, dp.precio_unitario
       FROM detalle_retracto dr
       JOIN detalle_pedido dp ON dp.id_detalle_pedido = dr.id_detalle_pedido
       WHERE dr.id_retracto = ?
       ORDER BY dr.id_detalle_retracto ASC
       FOR UPDATE`,
      [idRetracto]
    );
    const lineMap = new Map(linesRes.rows.map((l) => [l.id_detalle_retracto, l]));

    if (items.length !== linesRes.rows.length) {
      throw new AppError(400, 'VALIDACION_INVALIDA', 'Debes reportar la inspección de todas las líneas del retracto.');
    }

    const seen = new Set();
    const restockByProd = new Map();
    let totalReembolsoCents = 0;

    for (const item of items) {
      if (seen.has(item.id_detalle_retracto)) {
        throw new AppError(400, 'VALIDACION_INVALIDA', 'Línea id_detalle_retracto duplicada.');
      }
      seen.add(item.id_detalle_retracto);

      const line = lineMap.get(item.id_detalle_retracto);
      if (!line) {
        throw new AppError(404, 'RECURSO_NO_ENCONTRADO', `Línea de retracto #${item.id_detalle_retracto} no encontrada.`);
      }

      if (item.cantidad_buen_estado + item.cantidad_danada !== line.cantidad_devuelta) {
        throw new AppError(
          400,
          'VALIDACION_INVALIDA',
          `La suma de unidades en buen estado y dañadas debe igualar a ${line.cantidad_devuelta}.`
        );
      }

      const subCents = multiplyCents(line.precio_unitario, item.cantidad_buen_estado);
      totalReembolsoCents += subCents;

      const estadoInspeccion =
        item.cantidad_danada === 0
          ? 'BUEN_ESTADO'
          : item.cantidad_buen_estado === 0
          ? 'DANADO'
          : 'PARCIAL';

      await client.query(
        `UPDATE detalle_retracto
         SET cantidad_buen_estado = ?,
             cantidad_danada = ?,
             subtotal_reembolso = ?,
             estado_inspeccion = ?,
             observacion_inspeccion = ?
         WHERE id_detalle_retracto = ?`,
        [
          item.cantidad_buen_estado,
          item.cantidad_danada,
          fromCents(subCents),
          estadoInspeccion,
          item.observacion_inspeccion ? item.observacion_inspeccion.trim() : null,
          line.id_detalle_retracto,
        ]
      );

      if (item.cantidad_buen_estado > 0) {
        restockByProd.set(line.id_producto, (restockByProd.get(line.id_producto) || 0) + item.cantidad_buen_estado);
      }
    }

    // Reingresar existencias únicamente por cantidad_buen_estado en orden ascendente de id_producto
    const prodIds = [...restockByProd.keys()].sort((a, b) => a - b);
    if (prodIds.length > 0) {
      await client.query(
        `SELECT id_producto FROM producto WHERE id_producto IN (${inPlaceholders(prodIds)}) ORDER BY id_producto ASC FOR UPDATE`,
        prodIds
      );
      for (const idProd of prodIds) {
        await client.query(`UPDATE producto SET existencias = existencias + ? WHERE id_producto = ?`, [
          restockByProd.get(idProd),
          idProd,
        ]);
      }
    }

    const sinSaldo = totalReembolsoCents === 0;
    const nuevoEstadoRetracto = sinSaldo ? 'RECHAZADO' : 'APROBADO_RECEPCION';
    const nuevoEstadoReemb = sinSaldo ? 'NO_APLICA' : 'PENDIENTE_REEMBOLSO';

    await client.query(
      `UPDATE retracto
       SET estado_retracto = ?,
           estado_reembolso = ?,
           monto_reembolso = ?,
           fecha_limite_reembolso = CASE WHEN ? = 'NO_APLICA' THEN NULL ELSE fecha_limite_reembolso END,
           fecha_recepcion_fisica = UTC_TIMESTAMP(6),
           revisado_por = ?,
           observacion_admin = COALESCE(?, observacion_admin)
       WHERE id_retracto = ?`,
      [
        nuevoEstadoRetracto,
        nuevoEstadoReemb,
        fromCents(totalReembolsoCents),
        nuevoEstadoReemb,
        adminId,
        observacion_admin ? observacion_admin.trim() : null,
        idRetracto,
      ]
    );
    const updRet = await client.query(`SELECT * FROM retracto WHERE id_retracto = ?`, [idRetracto]);

    const updatedLines = await client.query(
      `SELECT * FROM detalle_retracto WHERE id_retracto = ? ORDER BY id_detalle_retracto ASC`,
      [idRetracto]
    );
    return { ...updRet.rows[0], detalles: updatedLines.rows };
  });
}

export async function confirmarReembolsoRetractoAdmin(adminId, idRetracto, { observacion_admin }) {
  return withTransaction(async (client) => {
    // Jerarquía unificada: pedido -> retracto -> pago
    const lookupRes = await client.query(`SELECT id_pedido FROM retracto WHERE id_retracto = ?`, [idRetracto]);
    if (lookupRes.rows.length === 0) throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Retracto no encontrado.');

    const pedRes = await client.query(`SELECT id_pedido, total FROM pedido WHERE id_pedido = ? FOR UPDATE`, [
      lookupRes.rows[0].id_pedido,
    ]);
    if (pedRes.rows.length === 0) throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Pedido no encontrado.');

    const retRes = await client.query(`SELECT * FROM retracto WHERE id_retracto = ? FOR UPDATE`, [idRetracto]);
    if (retRes.rows.length === 0) throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Retracto no encontrado.');
    const ret = retRes.rows[0];

    if (
      ret.estado_retracto !== 'APROBADO_RECEPCION' ||
      ret.estado_reembolso !== 'PENDIENTE_REEMBOLSO' ||
      ret.fecha_recepcion_fisica === null ||
      toCents(ret.monto_reembolso) <= 0
    ) {
      throw new AppError(409, 'TRANSICION_ESTADO_INVALIDA', 'El retracto no está listo para confirmar reembolso.');
    }

    await client.query(
      `UPDATE retracto
       SET estado_retracto = 'COMPLETADO',
           estado_reembolso = 'REEMBOLSADO',
           fecha_reembolso = UTC_TIMESTAMP(6),
           revisado_por = ?,
           observacion_admin = COALESCE(?, observacion_admin)
       WHERE id_retracto = ?`,
      [adminId, observacion_admin ? observacion_admin.trim() : null, idRetracto]
    );
    const updRet = await client.query(`SELECT * FROM retracto WHERE id_retracto = ?`, [idRetracto]);

    // Solo marcar pago.estado_pago = 'REEMBOLSADO' si el acumulado efectivamente reembolsado alcanza el 100 % de pedido.total
    const sumRes = await client.query(
      `SELECT CAST(COALESCE(SUM(monto_reembolso), 0) AS DECIMAL(12,2)) AS acumulado
       FROM retracto
       WHERE id_pedido = ? AND estado_reembolso = 'REEMBOLSADO'`,
      [ret.id_pedido]
    );
    const acumuladoCents = toCents(sumRes.rows[0].acumulado);
    const totalPedidoCents = toCents(pedRes.rows[0].total);

    if (acumuladoCents >= totalPedidoCents) {
      await client.query(
        `SELECT id_pago FROM pago WHERE id_pedido = ? AND estado_pago = 'APROBADO' ORDER BY id_pago ASC FOR UPDATE`,
        [ret.id_pedido]
      );
      await client.query(
        `UPDATE pago SET estado_pago = 'REEMBOLSADO' WHERE id_pedido = ? AND estado_pago = 'APROBADO'`,
        [ret.id_pedido]
      );
    }

    return updRet.rows[0];
  });
}

// ---------------- Reportes Netos (America/Bogota, máx 90 días, 5000 filas) ----------------
function esFechaCalendarioIsoValida(isoDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ''))) return false;
  const parsed = new Date(`${isoDate}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === isoDate;
}

function validarRangoReportes(desde, hasta) {
  if (!esFechaCalendarioIsoValida(desde) || !esFechaCalendarioIsoValida(hasta)) {
    throw new AppError(
      400,
      'VALIDACION_INVALIDA',
      'Las fechas desde y hasta deben ser fechas de calendario válidas (YYYY-MM-DD).'
    );
  }
  const startMs = Date.parse(`${desde}T00:00:00Z`);
  const endMs = Date.parse(`${hasta}T00:00:00Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || startMs > endMs) {
    throw new AppError(400, 'RANGO_REPORTES_EXCEDIDO', 'El rango de fechas es inválido (desde debe ser <= hasta).');
  }
  const diffDays = Math.floor((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1;
  if (diffDays > 90) {
    throw new AppError(400, 'RANGO_REPORTES_EXCEDIDO', 'El rango máximo permitido para reportes es de 90 días.');
  }
}

export async function obtenerResumenReportes({ desde, hasta, id_categoria }) {
  validarRangoReportes(desde, hasta);

  const [inicioUtc, finUtc] = buildBogotaDateBoundsUtc(desde, hasta);
  const params = [inicioUtc, finUtc];
  let catFilter = '';
  if (id_categoria !== undefined) {
    params.push(id_categoria);
    catFilter = `AND pr.id_categoria = ?`;
  }

  // Ventas brutas aprobadas en el rango (por línea si hay filtro categoría o total del pedido aprobado)
  const brutoRes = await query(
    id_categoria !== undefined
      ? `SELECT CAST(COALESCE(SUM(dp.cantidad * dp.precio_unitario), 0) AS DECIMAL(12,2)) AS bruto,
                CAST(COUNT(DISTINCT p.id_pedido) AS SIGNED) AS cantidad_pedidos
         FROM pedido p
         JOIN pago pg ON pg.id_pedido = p.id_pedido AND pg.estado_pago IN ('APROBADO', 'REEMBOLSADO')
         JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
         JOIN producto pr ON pr.id_producto = dp.id_producto
         WHERE pg.fecha_pago >= ?
           AND pg.fecha_pago < ?
           ${catFilter}`
      : `SELECT CAST(COALESCE(SUM(pg.monto), 0) AS DECIMAL(12,2)) AS bruto,
                CAST(COUNT(DISTINCT p.id_pedido) AS SIGNED) AS cantidad_pedidos
         FROM pedido p
         JOIN pago pg ON pg.id_pedido = p.id_pedido AND pg.estado_pago IN ('APROBADO', 'REEMBOLSADO')
         WHERE pg.fecha_pago >= ?
           AND pg.fecha_pago < ?`,
    params
  );

  // Reembolsos efectivos por cancelación pre-envío confirmada
  const reembCancRes = await query(
    id_categoria !== undefined
      ? `SELECT CAST(COALESCE(SUM(dp.cantidad * dp.precio_unitario), 0) AS DECIMAL(12,2)) AS reemb_canc
         FROM pedido p
         JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
         JOIN producto pr ON pr.id_producto = dp.id_producto
         WHERE p.estado_reembolso_cancelacion = 'REEMBOLSADO'
           AND p.fecha_reembolso_cancelacion >= ?
           AND p.fecha_reembolso_cancelacion < ?
           ${catFilter}`
      : `SELECT CAST(COALESCE(SUM(p.total), 0) AS DECIMAL(12,2)) AS reemb_canc
         FROM pedido p
         WHERE p.estado_reembolso_cancelacion = 'REEMBOLSADO'
           AND p.fecha_reembolso_cancelacion >= ?
           AND p.fecha_reembolso_cancelacion < ?`,
    params
  );

  // Reembolsos efectivos por retracto confirmado
  const reembRetRes = await query(
    id_categoria !== undefined
      ? `SELECT CAST(COALESCE(SUM(dr.subtotal_reembolso), 0) AS DECIMAL(12,2)) AS reemb_ret
         FROM retracto r
         JOIN detalle_retracto dr ON dr.id_retracto = r.id_retracto
         JOIN detalle_pedido dp ON dp.id_detalle_pedido = dr.id_detalle_pedido
         JOIN producto pr ON pr.id_producto = dp.id_producto
         WHERE r.estado_reembolso = 'REEMBOLSADO'
           AND r.fecha_reembolso >= ?
           AND r.fecha_reembolso < ?
           ${catFilter}`
      : `SELECT CAST(COALESCE(SUM(r.monto_reembolso), 0) AS DECIMAL(12,2)) AS reemb_ret
         FROM retracto r
         WHERE r.estado_reembolso = 'REEMBOLSADO'
           AND r.fecha_reembolso >= ?
           AND r.fecha_reembolso < ?`,
    params
  );

  // Pendiente informativo por reembolsar (no se descuenta aún de ventas netas)
  const pendReembRes = await query(
    `SELECT CAST((
       (SELECT COALESCE(SUM(total), 0) FROM pedido WHERE estado_reembolso_cancelacion = 'PENDIENTE_REEMBOLSO') +
       (SELECT COALESCE(SUM(monto_reembolso), 0) FROM retracto WHERE estado_reembolso = 'PENDIENTE_REEMBOLSO')
     ) AS DECIMAL(12,2)) AS pendiente_reembolso`
  );

  const topRes = await query(
    `SELECT pr.id_producto, pr.nombre,
            CAST((SUM(dp.cantidad) - COALESCE(SUM(CASE WHEN r.estado_reembolso = 'REEMBOLSADO' THEN dr.cantidad_buen_estado ELSE 0 END), 0)) AS SIGNED) AS unidades_netas
     FROM pedido p
     JOIN pago pg ON pg.id_pedido = p.id_pedido AND pg.estado_pago IN ('APROBADO', 'REEMBOLSADO')
     JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
     JOIN producto pr ON pr.id_producto = dp.id_producto
     LEFT JOIN detalle_retracto dr ON dr.id_detalle_pedido = dp.id_detalle_pedido
     LEFT JOIN retracto r ON r.id_retracto = dr.id_retracto
     WHERE pg.fecha_pago >= ?
       AND pg.fecha_pago < ?
       AND p.estado_reembolso_cancelacion <> 'REEMBOLSADO'
       ${catFilter}
     GROUP BY pr.id_producto, pr.nombre
     ORDER BY unidades_netas DESC, pr.id_producto ASC
     LIMIT 10`,
    params
  );

  const alertasRes = await query(
    `SELECT
       (SELECT CAST(COUNT(*) AS SIGNED) FROM producto WHERE estado = 1 AND existencias = 0) AS productos_agotados,
       (SELECT CAST(COUNT(*) AS SIGNED) FROM producto WHERE estado = 1 AND existencias > 0 AND existencias <= 5) AS productos_stock_bajo,
       CAST((
         (SELECT COUNT(*) FROM pedido WHERE estado_reembolso_cancelacion = 'PENDIENTE_REEMBOLSO') +
         (SELECT COUNT(*) FROM retracto WHERE estado_reembolso = 'PENDIENTE_REEMBOLSO')
       ) AS SIGNED) AS reembolsos_pendientes,
       (SELECT CAST(COUNT(*) AS SIGNED) FROM retracto WHERE estado_retracto = 'SOLICITADO') AS retractos_por_revisar,
       (SELECT CAST(COUNT(*) AS SIGNED) FROM pedido WHERE estado_pedido = 'PAGADO') AS pedidos_pagados_por_enviar`
  );

  const brutoCents = toCents(brutoRes.rows[0].bruto);
  const reembCents = toCents(reembCancRes.rows[0].reemb_canc) + toCents(reembRetRes.rows[0].reemb_ret);
  const netoCents = brutoCents - reembCents;
  const alertasRaw = alertasRes.rows[0];

  return {
    periodo: { desde, hasta, zona_horaria: 'America/Bogota', id_categoria: id_categoria ?? null },
    cantidad_pedidos: Number(brutoRes.rows[0].cantidad_pedidos),
    ventas_brutas_aprobadas: fromCents(brutoCents),
    reembolsos_efectivos: fromCents(reembCents),
    ventas_netas: fromCents(netoCents),
    pendiente_por_reembolsar: fromCents(toCents(pendReembRes.rows[0].pendiente_reembolso)),
    productos_mas_vendidos: topRes.rows.map((r) => ({ ...r, unidades_netas: Number(r.unidades_netas) })),
    alertas_operativas: {
      productos_agotados: Number(alertasRaw.productos_agotados),
      productos_stock_bajo: Number(alertasRaw.productos_stock_bajo),
      reembolsos_pendientes: Number(alertasRaw.reembolsos_pendientes),
      retractos_por_revisar: Number(alertasRaw.retractos_por_revisar),
      pedidos_pagados_por_enviar: Number(alertasRaw.pedidos_pagados_por_enviar),
    },
  };
}

export async function obtenerReporteVentas({ desde, hasta, id_categoria }) {
  validarRangoReportes(desde, hasta);

  const [inicioUtc, finUtc] = buildBogotaDateBoundsUtc(desde, hasta);
  const params = [inicioUtc, finUtc];
  let catJoinFilter = '';
  if (id_categoria !== undefined) {
    params.push(id_categoria);
    catJoinFilter = `
      AND EXISTS (
        SELECT 1 FROM detalle_pedido dp2
        JOIN producto pr2 ON pr2.id_producto = dp2.id_producto
        WHERE dp2.id_pedido = p.id_pedido AND pr2.id_categoria = ?
      )`;
  }

  const { rows } = await query(
    `SELECT p.id_pedido,
            CONCAT(DATE_FORMAT(DATE_SUB(pg.fecha_pago, INTERVAL 5 HOUR), '%Y-%m-%dT%H:%i:%s.%f'), '-05:00') AS fecha_pago_bogota,
            CONCAT(u.nombre, ' ', u.primer_apellido) AS cliente,
            u.correo AS cliente_correo,
            p.estado_pedido,
            pg.metodo_pago,
            pg.estado_pago,
            p.estado_reembolso_cancelacion,
            pg.monto AS monto_bruto,
            CAST((
              CASE WHEN p.estado_reembolso_cancelacion = 'REEMBOLSADO' THEN p.total ELSE 0 END +
              COALESCE((SELECT SUM(r.monto_reembolso) FROM retracto r WHERE r.id_pedido = p.id_pedido AND r.estado_reembolso = 'REEMBOLSADO'), 0)
            ) AS DECIMAL(12,2)) AS reembolso_efectivo
     FROM pedido p
     JOIN usuario u ON u.id_usuario = p.id_usuario
     JOIN pago pg ON pg.id_pedido = p.id_pedido AND pg.estado_pago IN ('APROBADO', 'REEMBOLSADO')
     WHERE pg.fecha_pago >= ?
       AND pg.fecha_pago < ?
       ${catJoinFilter}
     ORDER BY pg.fecha_pago DESC, p.id_pedido DESC
     LIMIT 5001`,
    params
  );

  if (rows.length > 5000) {
    throw new AppError(
      400,
      'RANGO_REPORTES_EXCEDIDO',
      'La consulta supera el tope máximo de 5000 filas. Reduce el rango de fechas o filtra por categoría.'
    );
  }

  return rows.map((r) => {
    const brutoCents = toCents(r.monto_bruto);
    const reembCents = toCents(r.reembolso_efectivo);
    return {
      ...r,
      monto_bruto: fromCents(brutoCents),
      reembolso_efectivo: fromCents(reembCents),
      monto_neto: fromCents(brutoCents - reembCents),
    };
  });
}
