import env from '../config/env.js';
import { inPlaceholders, withTransaction } from '../config/db.js';

let sweepTimer = null;
let isRunning = false;
let isPurging = false;
let lastPurgeAt = 0;

const PURGE_COOLDOWN_MS = 15 * 60 * 1000;

/**
 * Expira un pedido PENDIENTE si su reserva de 15 min ya venció y restituye stock una sola vez.
 * Mantiene jerarquía de bloqueos: pedido -> detalle_pedido ASC FOR UPDATE -> producto ASC FOR UPDATE.
 */
export async function expirarPedidoSiVencido(client, idPedido, motivo = 'Reserva expirada automáticamente tras 15 minutos') {
  const upd = await client.query(
    `UPDATE pedido
     SET estado_pedido = 'CANCELADO',
         fecha_cancelacion = UTC_TIMESTAMP(6),
         motivo_cancelacion = COALESCE(motivo_cancelacion, ?)
     WHERE id_pedido = ?
       AND estado_pedido = 'PENDIENTE'
       AND fecha_expiracion <= UTC_TIMESTAMP(6)`,
    [motivo, idPedido]
  );

  if (upd.rowCount !== 1) {
    return false;
  }

  const itemsRes = await client.query(
    `SELECT id_producto, cantidad
     FROM detalle_pedido
     WHERE id_pedido = ?
     ORDER BY id_producto ASC
     FOR UPDATE`,
    [idPedido]
  );

  const prodIds = itemsRes.rows.map((item) => item.id_producto);
  if (prodIds.length > 0) {
    await client.query(
      `SELECT id_producto
       FROM producto
       WHERE id_producto IN (${inPlaceholders(prodIds)})
       ORDER BY id_producto ASC
       FOR UPDATE`,
      prodIds
    );
    for (const item of itemsRes.rows) {
      await client.query(
        `UPDATE producto
         SET existencias = existencias + ?
         WHERE id_producto = ?`,
        [item.cantidad, item.id_producto]
      );
    }
  }

  return true;
}

/**
 * Purga por lotes (LIMIT 100 FOR UPDATE SKIP LOCKED):
 * 1) Limpia reemplazo_cifrado vencido
 * 2) Purga sesion_refresh > fecha_expiracion + 24h (o > 30d si REUSO_DETECTADO)
 * 3) Purga carrito_fusion_idempotencia > 30d
 */
export async function purgarRegistrosExpiradosLote() {
  return withTransaction(async (client) => {
    let reemplazosLimpiados = 0;
    const loteReemplazo = await client.query(
      `SELECT id_sesion
       FROM sesion_refresh
       WHERE reemplazo_cifrado IS NOT NULL
         AND reemplazo_expira_en <= UTC_TIMESTAMP(6)
       ORDER BY reemplazo_expira_en ASC, id_sesion ASC
       LIMIT 100
       FOR UPDATE SKIP LOCKED`
    );
    if (loteReemplazo.rows.length > 0) {
      const ids = loteReemplazo.rows.map((r) => r.id_sesion);
      const rReemplazo = await client.query(
        `UPDATE sesion_refresh
         SET reemplazo_cifrado = NULL,
             reemplazo_expira_en = NULL
         WHERE id_sesion IN (${inPlaceholders(ids)})`,
        ids
      );
      reemplazosLimpiados = rReemplazo.rowCount;
    }

    let sesionesPurgadas = 0;
    const loteSesiones = await client.query(
      `SELECT id_sesion
       FROM sesion_refresh
       WHERE (
         (motivo_revocacion IS NULL OR motivo_revocacion <> 'REUSO_DETECTADO')
         AND fecha_expiracion < DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 24 HOUR)
       ) OR (
         motivo_revocacion = 'REUSO_DETECTADO'
         AND fecha_revocacion < DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 30 DAY)
       )
       ORDER BY id_sesion ASC
       LIMIT 100
       FOR UPDATE SKIP LOCKED`
    );
    if (loteSesiones.rows.length > 0) {
      const ids = loteSesiones.rows.map((r) => r.id_sesion);
      const rSesiones = await client.query(
        `DELETE FROM sesion_refresh
         WHERE id_sesion IN (${inPlaceholders(ids)})`,
        ids
      );
      sesionesPurgadas = rSesiones.rowCount;
    }

    let fusionesPurgadas = 0;
    const loteFusiones = await client.query(
      `SELECT id_fusion
       FROM carrito_fusion_idempotencia
       WHERE fecha_creacion < DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 30 DAY)
       ORDER BY fecha_creacion ASC, id_fusion ASC
       LIMIT 100
       FOR UPDATE SKIP LOCKED`
    );
    if (loteFusiones.rows.length > 0) {
      const ids = loteFusiones.rows.map((r) => r.id_fusion);
      const rFusiones = await client.query(
        `DELETE FROM carrito_fusion_idempotencia
         WHERE id_fusion IN (${inPlaceholders(ids)})`,
        ids
      );
      fusionesPurgadas = rFusiones.rowCount;
    }

    return {
      reemplazosLimpiados,
      sesionesPurgadas,
      fusionesPurgadas,
    };
  });
}

export async function purgarRegistrosExpiradosOportunista({ force = false } = {}) {
  if (isPurging) return null;
  const now = Date.now();
  if (!force && now - lastPurgeAt < PURGE_COOLDOWN_MS) {
    return null;
  }
  isPurging = true;
  try {
    const summary = await purgarRegistrosExpiradosLote();
    lastPurgeAt = Date.now();
    return summary;
  } catch (err) {
    console.error('Error en purga oportunista de registros expirados:', err.message);
    return null;
  } finally {
    isPurging = false;
  }
}

export function resetPurgeThrottle() {
  lastPurgeAt = 0;
}

/**
 * Ejecuta un barrido acotado (LIMIT 20) con SKIP LOCKED y una transacción independiente por pedido.
 */
export async function ejecutarBarridoExpiracion() {
  if (isRunning) return 0;
  isRunning = true;
  let expiredCount = 0;

  try {
    const expiredIds = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT id_pedido
         FROM pedido
         WHERE estado_pedido = 'PENDIENTE'
           AND fecha_expiracion <= UTC_TIMESTAMP(6)
         ORDER BY fecha_expiracion ASC
         LIMIT 20
         FOR UPDATE SKIP LOCKED`
      );
      return rows.map((r) => r.id_pedido);
    });

    for (const idPedido of expiredIds) {
      const didExpire = await withTransaction(async (client) => {
        await client.query('SELECT id_pedido FROM pedido WHERE id_pedido = ? FOR UPDATE', [idPedido]);
        return expirarPedidoSiVencido(client, idPedido);
      });
      if (didExpire) expiredCount += 1;
    }

    await purgarRegistrosExpiradosOportunista();
  } catch (err) {
    console.error('Error en job de expiración de reservas:', err.message);
  } finally {
    isRunning = false;
  }

  return expiredCount;
}

export function startExpiracionJob() {
  if (env.RESERVA_SWEEP_INTERVAL_MS <= 0) {
    return null;
  }
  if (sweepTimer) return sweepTimer;

  sweepTimer = setInterval(() => {
    ejecutarBarridoExpiracion().catch((err) => {
      console.error('Error inesperado en tick de expiración:', err.message);
    });
  }, env.RESERVA_SWEEP_INTERVAL_MS);

  if (typeof sweepTimer.unref === 'function') {
    sweepTimer.unref();
  }
  return sweepTimer;
}

export function stopExpiracionJob() {
  if (sweepTimer) {
    clearInterval(sweepTimer);
    sweepTimer = null;
  }
}
