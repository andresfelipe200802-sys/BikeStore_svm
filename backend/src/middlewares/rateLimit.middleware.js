import net from 'node:net';
import rateLimit, { MemoryStore } from 'express-rate-limit';
import env from '../config/env.js';

const stores = [];

/**
 * Normaliza direcciones IPv4 e IPv6 para rate limiting resistente a rotación de subred.
 * - IPv4 mapeada en IPv6 (::ffff:a.b.c.d) -> a.b.c.d
 * - IPv6 global/ULA -> prefijo /64 canónico (4 primeros hextetos)
 */
export function normalizeClientIpKey(rawIp) {
  if (!rawIp || typeof rawIp !== 'string') return 'unknown';
  const withoutZone = rawIp.trim().split('%')[0];
  if (!withoutZone) return 'unknown';

  const v4Mapped = withoutZone.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (v4Mapped && net.isIP(v4Mapped[1]) === 4) {
    return v4Mapped[1];
  }

  const ipVersion = net.isIP(withoutZone);
  if (ipVersion === 4) {
    return withoutZone;
  }
  if (ipVersion !== 6) {
    return withoutZone.toLowerCase();
  }

  const lower = withoutZone.toLowerCase();
  if (lower === '::1') return '::1';

  let normalizedV6 = lower;
  const lastColon = normalizedV6.lastIndexOf(':');
  const tail = normalizedV6.slice(lastColon + 1);
  if (tail.includes('.') && net.isIP(tail) === 4) {
    const octets = tail.split('.').map((n) => Number.parseInt(n, 10));
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    normalizedV6 = `${normalizedV6.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const [leftRaw, rightRaw] = normalizedV6.split('::');
  const leftParts = leftRaw ? leftRaw.split(':').filter(Boolean) : [];
  const rightParts = rightRaw !== undefined && rightRaw !== '' ? rightRaw.split(':').filter(Boolean) : [];
  const missing = Math.max(0, 8 - (leftParts.length + rightParts.length));
  const fullHextets = [...leftParts, ...Array(missing).fill('0'), ...rightParts].map((part) =>
    part.padStart(4, '0')
  );

  return `${fullHextets.slice(0, 4).join(':')}::/64`;
}

function normalizeEmailForKey(rawCorreo) {
  if (typeof rawCorreo !== 'string') return '__sin_correo__';
  const clean = rawCorreo.trim().toLowerCase().slice(0, 150);
  return clean || '__sin_correo__';
}

function rateLimitExceededHandler(_req, res) {
  res.status(429).json({
    ok: false,
    codigo: 'RATE_LIMIT_EXCEDIDO',
    mensaje: 'Demasiados intentos. Por favor intenta nuevamente más tarde.',
  });
}

function createLimiter({ limit, keyGenerator }) {
  const store = new MemoryStore();
  stores.push(store);
  return rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    store,
    keyGenerator,
    handler: rateLimitExceededHandler,
  });
}

const loginIpLimiter = createLimiter({
  limit: env.RATE_LIMIT_IP_MAX,
  keyGenerator: (req) => `login:ip:${normalizeClientIpKey(req.ip)}`,
});

const loginAccountLimiter = createLimiter({
  limit: env.RATE_LIMIT_MAX,
  keyGenerator: (req) =>
    `login:acct:${normalizeClientIpKey(req.ip)}:${normalizeEmailForKey(req.body?.correo)}`,
});

const recuperarIpLimiter = createLimiter({
  limit: env.RATE_LIMIT_MAX,
  keyGenerator: (req) => `recuperar:ip:${normalizeClientIpKey(req.ip)}`,
});

const recuperarAccountLimiter = createLimiter({
  limit: Math.min(env.RATE_LIMIT_MAX, 5),
  keyGenerator: (req) =>
    `recuperar:acct:${normalizeClientIpKey(req.ip)}:${normalizeEmailForKey(req.body?.correo)}`,
});

export const loginLimiter = [loginIpLimiter, loginAccountLimiter];
export const registroLimiter = createLimiter({
  limit: env.RATE_LIMIT_MAX,
  keyGenerator: (req) => `registro:ip:${normalizeClientIpKey(req.ip)}`,
});
export const recuperarLimiter = [recuperarIpLimiter, recuperarAccountLimiter];
export const restablecerLimiter = createLimiter({
  limit: env.RATE_LIMIT_MAX,
  keyGenerator: (req) => `restablecer:ip:${normalizeClientIpKey(req.ip)}`,
});
export const refreshLimiter = createLimiter({
  limit: env.RATE_LIMIT_IP_MAX,
  keyGenerator: (req) => `refresh:ip:${normalizeClientIpKey(req.ip)}`,
});
export const pedidosReservaLimiter = createLimiter({
  limit: env.RATE_LIMIT_PEDIDOS_MAX,
  keyGenerator: (req) =>
    req.usuario?.id_usuario
      ? `pedidos:user:${req.usuario.id_usuario}`
      : `pedidos:ip:${normalizeClientIpKey(req.ip)}`,
});

export function resetRateLimiters() {
  for (const store of stores) {
    if (typeof store.resetAll === 'function') {
      store.resetAll();
    }
  }
}
