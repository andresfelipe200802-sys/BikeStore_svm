import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildDbSslConfig } from '../../src/config/db.js';
import { loadEnv } from '../../src/config/env.js';
import { normalizeClientIpKey } from '../../src/middlewares/rateLimit.middleware.js';
import { resolveSeedAdminConfig } from '../../src/scripts/seedAdmin.js';
import { containsSensitiveCardData } from '../../src/utils/documento.js';
import { parseOptionalPaymentIdempotencyKey } from '../../src/utils/idempotency.js';

describe('Endurecimiento de configuración, TLS, seedAdmin, IPv6 rate-limit y validadores', () => {
  it('normalizeClientIpKey agrupa IPv6 por subred /64 y desenmascara IPv4 mapeada', () => {
    assert.equal(normalizeClientIpKey('::ffff:198.51.100.42'), '198.51.100.42');
    assert.equal(normalizeClientIpKey('198.51.100.42'), '198.51.100.42');
    assert.equal(normalizeClientIpKey('::1'), '::1');
    assert.equal(normalizeClientIpKey(''), 'unknown');

    const hostA = normalizeClientIpKey('2001:db8:85a3:12::1');
    const hostB = normalizeClientIpKey('2001:0db8:85a3:0012:ffff:abcd:1234:5678');
    const otherSubnet = normalizeClientIpKey('2001:db8:85a3:13::1');

    assert.equal(hostA, '2001:0db8:85a3:0012::/64');
    assert.equal(hostA, hostB);
    assert.notEqual(hostA, otherSubnet);
    assert.equal(normalizeClientIpKey('64:ff9b::192.0.2.33'), '0064:ff9b:0000:0000::/64');
  });

  it('loadEnv preserva NODE_ENV=production incluso bajo runner de pruebas y bloquea TRUST_PROXY=true booleano', () => {
    const prodUnderTestRunner = loadEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://u:p@db.internal:5432/bikestore',
      JWT_SECRET: 'secreto-produccion-muy-largo-2026-xyz',
      REFRESH_REPLAY_KEY: 'clave-replay-produccion-distinta-2026-xyz',
      TRUST_PROXY: '1',
      DB_SSL: 'true',
    });

    assert.equal(prodUnderTestRunner.NODE_ENV, 'production');
    assert.equal(prodUnderTestRunner.IS_TEST, false);
    assert.equal(prodUnderTestRunner.DB_SSL, true);
    assert.equal(prodUnderTestRunner.DB_SSL_REJECT_UNAUTHORIZED, true);
    assert.deepEqual(buildDbSslConfig(prodUnderTestRunner), { rejectUnauthorized: true });

    const sslWithCa = buildDbSslConfig({
      DB_SSL: true,
      DB_SSL_REJECT_UNAUTHORIZED: true,
      DB_SSL_CA: '-----BEGIN CERTIFICATE-----\\nMIIB...\\n-----END CERTIFICATE-----',
    });
    assert.equal(sslWithCa.rejectUnauthorized, true);
    assert.equal(sslWithCa.ca.includes('\nMIIB...\n'), true);

    assert.throws(
      () =>
        loadEnv(
          {
            NODE_ENV: 'production',
            DATABASE_URL: 'postgres://u:p@db.internal:5432/bikestore',
            JWT_SECRET: 'secreto-produccion-muy-largo-2026-xyz',
            REFRESH_REPLAY_KEY: 'clave-replay-produccion-distinta-2026-xyz',
            TRUST_PROXY: 'true',
          },
          { ignoreTestRunner: true }
        ),
      /TRUST_PROXY=true/
    );
  });

  it('resolveSeedAdminConfig rechaza contraseña por defecto, vacía o débil en NODE_ENV=production', () => {
    assert.throws(() => resolveSeedAdminConfig({ NODE_ENV: 'production' }), /SEED_ADMIN_PASSWORD/);
    assert.throws(
      () =>
        resolveSeedAdminConfig({
          NODE_ENV: 'production',
          SEED_ADMIN_PASSWORD: 'AdminBikeStore2026!',
        }),
      /SEED_ADMIN_PASSWORD/
    );
    assert.throws(
      () =>
        resolveSeedAdminConfig({
          NODE_ENV: 'production',
          SEED_ADMIN_PASSWORD: 'Corta123!',
        }),
      /SEED_ADMIN_PASSWORD/
    );

    const okProd = resolveSeedAdminConfig({
      NODE_ENV: 'production',
      SEED_ADMIN_EMAIL: 'secops@bikestore.co',
      SEED_ADMIN_PASSWORD: 'ClaveFuerteProduccion#2026!',
    });
    assert.equal(okProd.email, 'secops@bikestore.co');
    assert.equal(okProd.plainPassword, 'ClaveFuerteProduccion#2026!');
  });

  it('parseOptionalPaymentIdempotencyKey y containsSensitiveCardData validan bordes críticos', () => {
    assert.equal(parseOptionalPaymentIdempotencyKey(undefined), null);
    assert.equal(parseOptionalPaymentIdempotencyKey('   '), null);
    assert.equal(parseOptionalPaymentIdempotencyKey('pay-k1'), 'pay-k1');
    assert.throws(() => parseOptionalPaymentIdempotencyKey('k'.repeat(101)), {
      name: 'AppError',
      status: 400,
    });
    assert.throws(() => parseOptionalPaymentIdempotencyKey('bad key with spaces'), {
      name: 'AppError',
      status: 400,
    });

    assert.equal(containsSensitiveCardData('4111.1111.1111.1111'), true);
    assert.equal(containsSensitiveCardData('4111/1111/1111/1111'), true);
    assert.equal(containsSensitiveCardData('Nequi 3001234567'), false);
  });
});
