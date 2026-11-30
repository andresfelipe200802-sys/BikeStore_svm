import { AppError } from '../middlewares/error.middleware.js';

export const UUID_RFC_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Valida estrictamente una clave Idempotency-Key en formato UUID RFC 4122/9562
 * y la retorna normalizada en minúsculas; en caso contrario lanza 400 VALIDACION_INVALIDA.
 */
export function requireUuidIdempotencyKey(rawValue) {
  if (typeof rawValue !== 'string') {
    throw new AppError(
      400,
      'VALIDACION_INVALIDA',
      'La cabecera Idempotency-Key es obligatoria y debe ser un UUID válido.'
    );
  }
  const trimmed = rawValue.trim();
  if (!UUID_RFC_REGEX.test(trimmed)) {
    throw new AppError(
      400,
      'VALIDACION_INVALIDA',
      'La cabecera Idempotency-Key debe ser un UUID válido (RFC 4122/9562).'
    );
  }
  return trimmed.toLowerCase();
}

/**
 * Valida una cabecera Idempotency-Key opcional en pagos (1..100 caracteres ASCII visibles)
 * compatible con VARCHAR(100) en tabla pago; lanza 400 VALIDACION_INVALIDA si excede el límite
 * o incluye caracteres de control.
 */
export function parseOptionalPaymentIdempotencyKey(rawValue) {
  if (rawValue === undefined || rawValue === null) return null;
  if (typeof rawValue !== 'string') {
    throw new AppError(400, 'VALIDACION_INVALIDA', 'La cabecera Idempotency-Key no es válida.');
  }
  const trimmed = rawValue.trim();
  if (!trimmed) return null;
  if (trimmed.length > 100 || !/^[\x21-\x7E]+$/.test(trimmed)) {
    throw new AppError(
      400,
      'VALIDACION_INVALIDA',
      'La cabecera Idempotency-Key debe tener entre 1 y 100 caracteres ASCII visibles sin espacios.'
    );
  }
  return trimmed;
}
