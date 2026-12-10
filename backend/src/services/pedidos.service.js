import { inPlaceholders, parseJsonColumn, query, withTransaction } from '../config/db.js';
import { expirarPedidoSiVencido } from '../jobs/expiracionReservas.job.js';
import { AppError } from '../middlewares/error.middleware.js';
import { fromCents, multiplyCents, toCents } from '../utils/decimal.js';
import { containsSensitiveCardData } from '../utils/documento.js';
import { requireUuidIdempotencyKey } from '../utils/idempotency.js';
import { sha256Hex } from '../utils/password.js';
import {
  aplicarFusionEnCarritoBloqueado,
  bloquearDetalleCarritoMap,
  ensureCarritoActivoLocked,
  leerResumenCarrito,
} from './carrito.service.js';

async function expirarPendienteVencidoPreTx(idUsuario) {
  await withTransaction(async (client) => {
    await client.query(`SELECT id_usuario FROM usuario WHERE id_usuario = ? FOR UPDATE`, [idUsuario]);
    const pendRes = await client.query(
      `SELECT id_pedido, fecha_expiracion, (fecha_expiracion <= UTC_TIMESTAMP(6)) AS vencido_db
       FROM pedido
       WHERE id_usuario = ? AND estado_pedido = 'PENDIENTE'
       FOR UPDATE`,
      [idUsuario]
    );
    if (pendRes.rows.length > 0) {
      const pend = pendRes.rows[0];
      if (Boolean(pend.vencido_db) || new Date(pend.fecha_expiracion).getTime() <= Date.now()) {
        await expirarPedidoSiVencido(client, pend.id_pedido);
      }
    }
  });
}

export async function crearPedidoDesdeCarrito(idUsuario, { direccion_envio }) {
  // Pre-transacción para expirar pedido PENDIENTE vencido y evitar rollback en 409 o bloqueo cruzado de productos
  await expirarPendienteVencidoPreTx(idUsuario);

  let outcome;
  for (let pass = 0; pass < 2; pass += 1) {
    outcome = await withTransaction(async (client) => {
      await client.query(`SELECT id_usuario FROM usuario WHERE id_usuario = ? FOR UPDATE`, [idUsuario]);

      // 1. Bloquear carrito ACTIVO del cliente y su detalle
      const cartRes = await client.query(
        `SELECT id_carrito FROM carrito WHERE id_usuario = ? AND estado = 'ACTIVO' FOR UPDATE`,
        [idUsuario]
      );
      if (cartRes.rows.length === 0) {
        throw new AppError(400, 'VALIDACION_INVALIDA', 'No tienes productos en tu carrito activo.');
      }
      const idCarrito = cartRes.rows[0].id_carrito;

      const itemsRes = await client.query(
        `SELECT id_detalle_carrito, id_producto, cantidad, precio_unidad
         FROM detalle_carrito
         WHERE id_carrito = ?
         ORDER BY id_producto ASC
         FOR UPDATE`,
        [idCarrito]
      );
      if (itemsRes.rows.length === 0) {
        throw new AppError(400, 'VALIDACION_INVALIDA', 'El carrito está vacío.');
      }

      // 2. Verificar que no haya pedido PENDIENTE vigente (si venció en el instante previo, reintentar pre-tx)
      const pendRes = await client.query(
        `SELECT id_pedido, fecha_expiracion, (fecha_expiracion <= UTC_TIMESTAMP(6)) AS vencido_db
         FROM pedido
         WHERE id_usuario = ? AND estado_pedido = 'PENDIENTE'
         FOR UPDATE`,
        [idUsuario]
      );
      if (pendRes.rows.length > 0) {
        const pend = pendRes.rows[0];
        if (Boolean(pend.vencido_db) || new Date(pend.fecha_expiracion).getTime() <= Date.now()) {
          return { needsPreExpire: true };
        }
        throw new AppError(
          409,
          'PEDIDO_PENDIENTE_ACTIVO',
          `Ya tienes un pedido pendiente (#${pend.id_pedido}). Paga o cancélalo antes de crear uno nuevo.`
        );
      }

      // 2b. Limitar bucles de reserva/cancelación sin pago para proteger disponibilidad de inventario
      const cancelLoopRes = await client.query(
        `SELECT CAST(COUNT(*) AS SIGNED) AS cancelados_recientes
         FROM pedido
         WHERE id_usuario = ?
           AND estado_pedido = 'CANCELADO'
           AND cancelado_por = ?
           AND estado_reembolso_cancelacion = 'NO_APLICA'
           AND fecha_cancelacion >= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 15 MINUTE)`,
        [idUsuario, idUsuario]
      );
      if (Number(cancelLoopRes.rows[0].cancelados_recientes) >= 5) {
        throw new AppError(
          429,
          'RATE_LIMIT_EXCEDIDO',
          'Has cancelado demasiadas reservas sin pago recientemente. Intenta nuevamente más tarde.'
        );
      }

      // 3. Bloquear productos en orden ascendente por id_producto (jerarquía fija, FOR UPDATE)
      const productIds = itemsRes.rows.map((i) => i.id_producto);
      const prodRes = await client.query(
        `SELECT p.id_producto, p.nombre, p.precio, p.existencias, p.estado AS prod_estado, c.estado AS cat_estado
         FROM producto p
         JOIN categoria c ON c.id_categoria = p.id_categoria
         WHERE p.id_producto IN (${inPlaceholders(productIds)})
         ORDER BY p.id_producto ASC
         FOR UPDATE`,
        productIds
      );
      const prodMap = new Map(prodRes.rows.map((p) => [p.id_producto, p]));

      // 4. Validar disponibilidad y detectar cambios de precio antes de descontar stock
      let priceChanged = false;
      for (const item of itemsRes.rows) {
        const prod = prodMap.get(item.id_producto);
        if (!prod || !prod.prod_estado || !prod.cat_estado) {
          throw new AppError(
            409,
            'STOCK_INSUFICIENTE',
            `El producto #${item.id_producto} o su categoría ya no se encuentran activos.`
          );
        }
        if (toCents(item.precio_unidad) !== toCents(prod.precio)) {
          priceChanged = true;
          await client.query(
            `UPDATE detalle_carrito SET precio_unidad = ? WHERE id_detalle_carrito = ?`,
            [prod.precio, item.id_detalle_carrito]
          );
        }
      }

      if (priceChanged) {
        await client.query(`UPDATE carrito SET fecha_actualizacion = UTC_TIMESTAMP(6) WHERE id_carrito = ?`, [idCarrito]);
        const carritoActualizado = await leerResumenCarrito(client, idCarrito);
        return { priceUpdated: true, carrito: carritoActualizado };
      }

      let totalCents = 0;
      for (const item of itemsRes.rows) {
        const prod = prodMap.get(item.id_producto);
        if (prod.existencias < item.cantidad) {
          throw new AppError(
            409,
            'STOCK_INSUFICIENTE',
            `Existencias insuficientes para '${prod.nombre}'. Disponibles: ${prod.existencias}.`
          );
        }
        totalCents += multiplyCents(prod.precio, item.cantidad);
      }

      // 5. Descontar inventario en orden ascendente y crear pedido + detalle
      for (const item of itemsRes.rows) {
        await client.query(
          `UPDATE producto SET existencias = existencias - ? WHERE id_producto = ?`,
          [item.cantidad, item.id_producto]
        );
      }

      const pedIns = await client.query(
        `INSERT INTO pedido (id_usuario, direccion_envio, total, estado_pedido, fecha_expiracion)
         VALUES (?, ?, ?, 'PENDIENTE', DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 15 MINUTE))`,
        [idUsuario, direccion_envio.trim(), fromCents(totalCents)]
      );
      const idPedidoNuevo = pedIns.insertId;

      const pedSelect = await client.query(
        `SELECT id_pedido, id_usuario, direccion_envio, total, estado_pedido, fecha_pedido, fecha_expiracion
         FROM pedido
         WHERE id_pedido = ?`,
        [idPedidoNuevo]
      );
      const pedido = pedSelect.rows[0];

      const detalles = [];
      for (const item of itemsRes.rows) {
        const prod = prodMap.get(item.id_producto);
        const detIns = await client.query(
          `INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, precio_unitario)
           VALUES (?, ?, ?, ?)`,
          [pedido.id_pedido, item.id_producto, item.cantidad, prod.precio]
        );
        const detSelect = await client.query(
          `SELECT id_detalle_pedido, id_producto, cantidad, precio_unitario
           FROM detalle_pedido
           WHERE id_detalle_pedido = ?`,
          [detIns.insertId]
        );
        detalles.push({ ...detSelect.rows[0], nombre: prod.nombre });
      }

      await client.query(
        `UPDATE carrito SET estado = 'CONVERTIDO', fecha_actualizacion = UTC_TIMESTAMP(6) WHERE id_carrito = ?`,
        [idCarrito]
      );

      return { priceUpdated: false, pedido: { ...pedido, detalles } };
    });

    if (outcome.needsPreExpire && pass === 0) {
      await expirarPendienteVencidoPreTx(idUsuario);
      continue;
    }
    break;
  }

  if (outcome.needsPreExpire) {
    throw new AppError(409, 'PEDIDO_PENDIENTE_ACTIVO', 'Tienes un pedido pendiente en proceso de expiración. Intenta nuevamente.');
  }

  if (outcome.priceUpdated) {
    throw new AppError(
      409,
      'PRECIO_ACTUALIZADO',
      'El precio de uno o más productos varió desde que los agregaste al carrito. Revisa los nuevos valores y confirma nuevamente.',
      { carrito: outcome.carrito }
    );
  }

  return outcome.pedido;
}

export async function listarPedidosCliente(idUsuario, { page, limit }) {
  const countRes = await query(
    `SELECT CAST(COUNT(*) AS SIGNED) AS total FROM pedido WHERE id_usuario = ?`,
    [idUsuario]
  );
  const total = Number(countRes.rows[0].total);
  const offset = (page - 1) * limit;

  const { rows } = await query(
    `SELECT id_pedido, direccion_envio, total, estado_pedido, fecha_pedido, fecha_expiracion,
            fecha_envio, fecha_entrega, fecha_cancelacion, estado_reembolso_cancelacion
     FROM pedido
     WHERE id_usuario = ?
     ORDER BY fecha_pedido DESC, id_pedido DESC
     LIMIT ? OFFSET ?`,
    [idUsuario, limit, offset]
  );

  return {
    items: rows,
    meta: { page, limit, total, total_paginas: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function obtenerDetallePedidoCliente(idUsuario, idPedido) {
  const pedRes = await query(
    `SELECT id_pedido, id_usuario, direccion_envio, total, estado_pedido, fecha_pedido, fecha_expiracion,
            fecha_envio, fecha_entrega, fecha_cancelacion, motivo_cancelacion,
            estado_reembolso_cancelacion, datos_reembolso_cancelacion,
            fecha_limite_reembolso_cancelacion, fecha_reembolso_cancelacion
     FROM pedido
     WHERE id_pedido = ? AND id_usuario = ?`,
    [idPedido, idUsuario]
  );
  if (pedRes.rows.length === 0) {
    throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Pedido no encontrado.');
  }

  const detallesRes = await query(
    `SELECT dp.id_detalle_pedido, dp.id_producto, p.nombre, p.imagen_url, dp.cantidad, dp.precio_unitario
     FROM detalle_pedido dp
     JOIN producto p ON p.id_producto = dp.id_producto
     WHERE dp.id_pedido = ?
     ORDER BY dp.id_detalle_pedido ASC`,
    [idPedido]
  );

  const pagosRes = await query(
    `SELECT id_pago, metodo_pago, referencia_simulada, numero_intento, monto, estado_pago, motivo_resultado, fecha_pago
     FROM pago
     WHERE id_pedido = ?
     ORDER BY numero_intento ASC`,
    [idPedido]
  );

  const retractosRes = await query(
    `SELECT id_retracto, tipo_retracto, estado_retracto, estado_reembolso, monto_reembolso, fecha_solicitud
     FROM retracto
     WHERE id_pedido = ?
     ORDER BY fecha_solicitud DESC`,
    [idPedido]
  );

  return {
    ...pedRes.rows[0],
    detalles: detallesRes.rows,
    pagos: pagosRes.rows,
    retractos: retractosRes.rows,
  };
}

export async function ejecutarPagoSimulado(idUsuario, idPedido, payload, idempotencyKey) {
  const refNorm = payload.referencia_simulada.trim();
  const payloadHash = sha256Hex(JSON.stringify({ metodo_pago: payload.metodo_pago, referencia_simulada: refNorm }));

  const result = await withTransaction(async (client) => {
    // 1. Bloquear pedido primero (evita condición de carrera en Idempotency-Key)
    const pedRes = await client.query(
      `SELECT id_pedido, id_usuario, total, estado_pedido, fecha_expiracion,
              (fecha_expiracion <= UTC_TIMESTAMP(6)) AS vencido_db
       FROM pedido
       WHERE id_pedido = ? AND id_usuario = ?
       FOR UPDATE`,
      [idPedido, idUsuario]
    );
    if (pedRes.rows.length === 0) {
      throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Pedido no encontrado.');
    }
    const pedido = pedRes.rows[0];

    // 2. Verificar idempotencia antes de evaluar estado/intento
    if (idempotencyKey) {
      const idemRes = await client.query(
        `SELECT id_pago, metodo_pago, referencia_simulada, numero_intento, monto, estado_pago, payload_hash, motivo_resultado, fecha_pago
         FROM pago
         WHERE id_pedido = ? AND clave_idempotencia = ?`,
        [idPedido, idempotencyKey]
      );
      if (idemRes.rows.length > 0) {
        const prev = idemRes.rows[0];
        if (prev.payload_hash !== payloadHash) {
          throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'La cabecera Idempotency-Key fue reutilizada con datos diferentes.');
        }
        return {
          replayed: true,
          expired: false,
          pago: prev,
          estado_pedido: pedido.estado_pedido,
        };
      }
    }

    // 3. Validar estado vigente y expiración
    if (pedido.estado_pedido === 'PAGADO' || pedido.estado_pedido === 'ENVIADO' || pedido.estado_pedido === 'ENTREGADO') {
      throw new AppError(409, 'PEDIDO_YA_PAGADO', 'El pedido ya cuenta con un pago aprobado.');
    }
    if (pedido.estado_pedido === 'CANCELADO') {
      throw new AppError(409, 'RESERVA_EXPIRADA', 'El pedido se encuentra cancelado o su reserva ya expiró.');
    }

    if (Boolean(pedido.vencido_db) || new Date(pedido.fecha_expiracion).getTime() <= Date.now()) {
      await expirarPedidoSiVencido(client, idPedido);
      return { expired: true };
    }

    const paidRes = await client.query(
      `SELECT 1 FROM pago WHERE id_pedido = ? AND estado_pago IN ('APROBADO', 'REEMBOLSADO')`,
      [idPedido]
    );
    if (paidRes.rows.length > 0) {
      throw new AppError(409, 'PEDIDO_YA_PAGADO', 'El pedido ya tiene un pago aprobado.');
    }

    // 4. Determinación estrictamente en backend del simulador síncrono
    const aprobado = !refNorm.endsWith('00');
    const estadoPago = aprobado ? 'APROBADO' : 'RECHAZADO';
    const motivoResultado = aprobado
      ? 'Pago simulado aprobado en transacción síncrona'
      : 'Pago simulado rechazado (referencia terminada en 00)';

    const attemptRes = await client.query(
      `SELECT CAST(COALESCE(MAX(numero_intento), 0) AS SIGNED) + 1 AS next_attempt FROM pago WHERE id_pedido = ?`,
      [idPedido]
    );
    const numeroIntento = Number(attemptRes.rows[0].next_attempt);

    const pagoIns = await client.query(
      `INSERT INTO pago (
         id_pedido, metodo_pago, referencia_simulada, numero_intento, monto,
         estado_pago, clave_idempotencia, payload_hash, motivo_resultado
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [idPedido, payload.metodo_pago, refNorm, numeroIntento, pedido.total, estadoPago, idempotencyKey, payloadHash, motivoResultado]
    );

    const pagoSel = await client.query(
      `SELECT id_pago, id_pedido, metodo_pago, referencia_simulada, numero_intento, monto, estado_pago, motivo_resultado, fecha_pago
       FROM pago
       WHERE id_pago = ?`,
      [pagoIns.insertId]
    );

    if (aprobado) {
      await client.query(`UPDATE pedido SET estado_pedido = 'PAGADO' WHERE id_pedido = ?`, [idPedido]);
    }

    return {
      replayed: false,
      expired: false,
      pago: pagoSel.rows[0],
      estado_pedido: aprobado ? 'PAGADO' : 'PENDIENTE',
    };
  });

  if (result.expired) {
    throw new AppError(409, 'RESERVA_EXPIRADA', 'La reserva de 15 minutos expiró; el pedido fue cancelado y el inventario liberado.');
  }

  return {
    pago: result.pago,
    estado_pedido: result.estado_pedido,
    replayed: result.replayed,
  };
}

export async function cancelarPedidoCliente(idUsuario, idPedido, { motivo_cancelacion, datos_reembolso }) {
  if (
    (datos_reembolso && containsSensitiveCardData(datos_reembolso)) ||
    (motivo_cancelacion && containsSensitiveCardData(motivo_cancelacion))
  ) {
    throw new AppError(400, 'VALIDACION_INVALIDA', 'No incluyas números completos de tarjeta ni CVV en los datos de cancelación o reembolso.');
  }

  return withTransaction(async (client) => {
    const pedRes = await client.query(
      `SELECT id_pedido, id_usuario, total, estado_pedido
       FROM pedido
       WHERE id_pedido = ? AND id_usuario = ?
       FOR UPDATE`,
      [idPedido, idUsuario]
    );
    if (pedRes.rows.length === 0) {
      throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Pedido no encontrado.');
    }

    const pedido = pedRes.rows[0];
    if (pedido.estado_pedido !== 'PENDIENTE' && pedido.estado_pedido !== 'PAGADO') {
      throw new AppError(
        409,
        'TRANSICION_ESTADO_INVALIDA',
        `No es posible cancelar un pedido en estado ${pedido.estado_pedido}.`
      );
    }

    const wasPaid = pedido.estado_pedido === 'PAGADO';
    if (wasPaid && (!datos_reembolso || datos_reembolso.trim().length < 5)) {
      throw new AppError(400, 'VALIDACION_INVALIDA', 'Debes indicar datos de reembolso válidos para cancelar un pedido pagado.');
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

    const estadoReemb = wasPaid ? 'PENDIENTE_REEMBOLSO' : 'NO_APLICA';
    await client.query(
      `UPDATE pedido
       SET estado_pedido = 'CANCELADO',
           fecha_cancelacion = UTC_TIMESTAMP(6),
           motivo_cancelacion = ?,
           cancelado_por = ?,
           estado_reembolso_cancelacion = ?,
           datos_reembolso_cancelacion = ?,
           fecha_limite_reembolso_cancelacion = CASE WHEN ? = 'PENDIENTE_REEMBOLSO' THEN DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 15 DAY) ELSE NULL END
       WHERE id_pedido = ?`,
      [
        motivo_cancelacion ? motivo_cancelacion.trim() : null,
        idUsuario,
        estadoReemb,
        wasPaid ? datos_reembolso.trim() : null,
        estadoReemb,
        idPedido,
      ]
    );

    const updSel = await client.query(
      `SELECT id_pedido, estado_pedido, fecha_cancelacion, motivo_cancelacion, estado_reembolso_cancelacion, fecha_limite_reembolso_cancelacion
       FROM pedido
       WHERE id_pedido = ?`,
      [idPedido]
    );

    return updSel.rows[0];
  });
}

export async function volverPedidoAlCarrito(idUsuario, idPedido, idempotencyKey) {
  const normalizedKey = requireUuidIdempotencyKey(idempotencyKey);

  // Fase A (tx1): usuario FOR UPDATE -> pedido FOR UPDATE
  // Valida existencia, conflictos de clave, replay exacto sin tocar carrito, o expiración perezosa con COMMIT.
  const phaseA = await withTransaction(async (client) => {
    await client.query(`SELECT id_usuario FROM usuario WHERE id_usuario = ? FOR UPDATE`, [idUsuario]);

    const pedRes = await client.query(
      `SELECT id_pedido, estado_pedido, fecha_expiracion, fecha_cancelacion,
              clave_idempotencia_carrito, resultado_devolucion_carrito,
              (fecha_expiracion <= UTC_TIMESTAMP(6)) AS vencido_db
       FROM pedido
       WHERE id_usuario = ?
         AND (id_pedido = ? OR clave_idempotencia_carrito = ?)
       ORDER BY id_pedido ASC
       FOR UPDATE`,
      [idUsuario, idPedido, normalizedKey]
    );

    const target = pedRes.rows.find((r) => r.id_pedido === idPedido) || null;
    const conflictOrder =
      pedRes.rows.find((r) => r.id_pedido !== idPedido && r.clave_idempotencia_carrito === normalizedKey) || null;

    if (!target) {
      return { action: 'ERROR', status: 404, codigo: 'RECURSO_NO_ENCONTRADO', mensaje: 'Pedido no encontrado.' };
    }
    if (conflictOrder) {
      return {
        action: 'ERROR',
        status: 409,
        codigo: 'IDEMPOTENCY_CONFLICT',
        mensaje: 'La clave de idempotencia fue usada para otro pedido.',
      };
    }
    if (target.clave_idempotencia_carrito === normalizedKey) {
      return {
        action: 'REPLAY',
        resultado: { ...parseJsonColumn(target.resultado_devolucion_carrito), replayed: true },
      };
    }
    if (target.clave_idempotencia_carrito !== null) {
      return {
        action: 'ERROR',
        status: 409,
        codigo: 'TRANSICION_ESTADO_INVALIDA',
        mensaje: 'Este pedido ya fue devuelto al carrito anteriormente.',
      };
    }

    let estadoActual = target.estado_pedido;
    if (
      estadoActual === 'PENDIENTE' &&
      (Boolean(target.vencido_db) || new Date(target.fecha_expiracion).getTime() <= Date.now())
    ) {
      const expiro = await expirarPedidoSiVencido(client, idPedido);
      if (expiro) {
        estadoActual = 'CANCELADO';
      }
    }

    if (estadoActual !== 'CANCELADO') {
      return {
        action: 'ERROR',
        status: 409,
        codigo: 'TRANSICION_ESTADO_INVALIDA',
        mensaje: 'Solo puedes volver al carrito pedidos en estado CANCELADO.',
      };
    }

    return { action: 'MERGE' };
  });

  if (phaseA.action === 'REPLAY') {
    return phaseA.resultado;
  }
  if (phaseA.action === 'ERROR') {
    throw new AppError(phaseA.status, phaseA.codigo, phaseA.mensaje);
  }

  // Fase B (tx2): usuario -> carrito -> detalle_carrito ASC -> pedido -> detalle_pedido ASC -> producto ASC FOR UPDATE
  return withTransaction(async (client) => {
    await client.query(`SELECT id_usuario FROM usuario WHERE id_usuario = ? FOR UPDATE`, [idUsuario]);
    const idCarrito = await ensureCarritoActivoLocked(client, idUsuario);
    const existingMap = await bloquearDetalleCarritoMap(client, idCarrito);

    const pedRes = await client.query(
      `SELECT id_pedido, estado_pedido, fecha_cancelacion,
              clave_idempotencia_carrito, resultado_devolucion_carrito
       FROM pedido
       WHERE id_usuario = ?
         AND (id_pedido = ? OR clave_idempotencia_carrito = ?)
       ORDER BY id_pedido ASC
       FOR UPDATE`,
      [idUsuario, idPedido, normalizedKey]
    );

    const target = pedRes.rows.find((r) => r.id_pedido === idPedido) || null;
    const conflictOrder =
      pedRes.rows.find((r) => r.id_pedido !== idPedido && r.clave_idempotencia_carrito === normalizedKey) || null;

    if (!target) {
      throw new AppError(404, 'RECURSO_NO_ENCONTRADO', 'Pedido no encontrado.');
    }
    if (conflictOrder) {
      throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'La clave de idempotencia fue usada para otro pedido.');
    }
    if (target.clave_idempotencia_carrito === normalizedKey) {
      return { ...parseJsonColumn(target.resultado_devolucion_carrito), replayed: true };
    }
    if (target.clave_idempotencia_carrito !== null) {
      throw new AppError(409, 'TRANSICION_ESTADO_INVALIDA', 'Este pedido ya fue devuelto al carrito anteriormente.');
    }
    if (target.estado_pedido !== 'CANCELADO' || target.fecha_cancelacion === null) {
      throw new AppError(409, 'TRANSICION_ESTADO_INVALIDA', 'Solo puedes volver al carrito pedidos en estado CANCELADO.');
    }

    const detRes = await client.query(
      `SELECT id_producto, cantidad
       FROM detalle_pedido
       WHERE id_pedido = ?
       ORDER BY id_producto ASC
       FOR UPDATE`,
      [idPedido]
    );

    const resultado = await aplicarFusionEnCarritoBloqueado(client, idCarrito, existingMap, detRes.rows);

    await client.query(
      `UPDATE pedido
       SET clave_idempotencia_carrito = ?,
           fecha_devolucion_carrito = UTC_TIMESTAMP(6),
           resultado_devolucion_carrito = ?
       WHERE id_pedido = ?`,
      [normalizedKey, JSON.stringify(resultado), idPedido]
    );

    return { ...resultado, replayed: false };
  });
}
