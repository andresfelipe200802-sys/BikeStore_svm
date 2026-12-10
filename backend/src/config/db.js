import mysql from 'mysql2/promise';
import env from './env.js';

export function buildDbSslConfig(envConfig = env) {
  if (!envConfig.DB_SSL) return false;
  const sslConfig = {
    rejectUnauthorized: envConfig.DB_SSL_REJECT_UNAUTHORIZED !== false,
  };
  if (envConfig.DB_SSL_CA) {
    sslConfig.ca = envConfig.DB_SSL_CA.replace(/\\n/g, '\n');
  }
  return sslConfig;
}

function buildMysqlPoolOptions(connectionString, envConfig = env) {
  const parsed = new URL(connectionString);
  const ssl = buildDbSslConfig(envConfig);
  const options = {
    host: parsed.hostname || 'localhost',
    port: parsed.port ? Number.parseInt(parsed.port, 10) : 3306,
    user: decodeURIComponent(parsed.username || ''),
    password: decodeURIComponent(parsed.password || ''),
    database: decodeURIComponent((parsed.pathname || '').replace(/^\/+/, '')),
    connectionLimit: envConfig.DB_POOL_MAX,
    waitForConnections: true,
    queueLimit: 0,
    connectTimeout: 5000,
    timezone: 'Z',
    charset: 'utf8mb4',
    decimalNumbers: false,
    // Seguridad anti-SQLi: prohíbe múltiples sentencias SQL separadas por ";" en una misma llamada
    multipleStatements: false,
    typeCast(field, next) {
      if (field.type === 'TINY' && field.length === 1) {
        const val = field.string();
        return val === null ? null : val === '1';
      }
      return next();
    },
  };
  if (ssl) {
    options.ssl = ssl;
  }
  return options;
}

export const pool = mysql.createPool(buildMysqlPoolOptions(env.ACTIVE_DATABASE_URL, env));

// Garantiza zona horaria UTC (+00:00) en cada conexión nueva del pool (transaccional o simple)
if (pool?.pool && typeof pool.pool.on === 'function') {
  pool.pool.on('connection', (conn) => {
    conn.query("SET time_zone = '+00:00'");
  });
}

function normalizeQueryResult([result]) {
  if (Array.isArray(result)) {
    return {
      rows: result,
      rowCount: result.length,
      insertId: null,
    };
  }
  return {
    rows: [],
    rowCount: result?.affectedRows ?? 0,
    insertId: result?.insertId ?? null,
  };
}

export async function query(sql, params = []) {
  const res = await pool.query(sql, params);
  return normalizeQueryResult(res);
}

export function inPlaceholders(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error('inPlaceholders requiere al menos un elemento.');
  }
  return values.map(() => '?').join(', ');
}

export function parseJsonColumn(value) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return JSON.parse(value);
  }
  return value;
}

/**
 * Convierte fechas YYYY-MM-DD (America/Bogota UTC-5 sin cambio de horario) a intervalo UTC [inicio, fin).
 */
export function buildBogotaDateBoundsUtc(desde, hasta) {
  const startUtc = new Date(`${desde}T05:00:00.000Z`);
  const endUtc = new Date(Date.parse(`${hasta}T05:00:00.000Z`) + 24 * 60 * 60 * 1000);
  return [startUtc, endUtc];
}

const RETRYABLE_MYSQL_CODES = new Set(['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT', '40P01', '40001']);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Ejecuta fn(client) dentro de una transacción MySQL InnoDB en UTC con ROLLBACK automático
 * y reintentos con backoff + jitter ante errores transitorios de bloqueo/concurrencia.
 * IMPORTANTE: no ejecutar efectos secundarios externos dentro de fn(client).
 */
export async function withTransaction(fn, { maxRetries = 3 } = {}) {
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    let conn = null;
    try {
      conn = await pool.getConnection();
      await conn.query("SET time_zone = '+00:00'");
      await conn.beginTransaction();
      const txClient = {
        async query(sql, params = []) {
          const res = await conn.query(sql, params);
          return normalizeQueryResult(res);
        },
      };
      const result = await fn(txClient);
      await conn.commit();
      return result;
    } catch (err) {
      if (conn) {
        try {
          await conn.rollback();
        } catch (rbErr) {
          console.error('Error ejecutando ROLLBACK:', rbErr.message);
        }
      }
      if (RETRYABLE_MYSQL_CODES.has(err?.code) && attempt < maxRetries) {
        const delayMs = 15 * 2 ** attempt + Math.floor(Math.random() * 20);
        await sleep(delayMs);
        continue;
      }
      throw err;
    } finally {
      if (conn) {
        conn.release();
      }
    }
  }
}

const TABLAS_RESET_PRUEBAS = [
  'detalle_retracto',
  'retracto',
  'pago',
  'detalle_pedido',
  'pedido',
  'detalle_carrito',
  'carrito_fusion_idempotencia',
  'carrito',
  'sesion_refresh',
  'token_recuperacion',
  'usuario_rol',
  'producto',
  'categoria',
  'usuario',
];

/**
 * Limpia tablas mutables y reinicia AUTO_INCREMENT exclusivamente en entorno de pruebas,
 * conservando catálogos semilla estáticos (rol y festivo_colombia).
 */
export async function resetTestTables() {
  if (!env.IS_TEST) {
    throw new Error('resetTestTables solo puede ejecutarse cuando NODE_ENV === "test".');
  }
  const conn = await pool.getConnection();
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const tabla of TABLAS_RESET_PRUEBAS) {
      await conn.query(`TRUNCATE TABLE \`${tabla}\``);
    }
  } finally {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    conn.release();
  }
}

export async function closePool() {
  await pool.end();
}
