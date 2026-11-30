import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import app from '../../src/app.js';
import { closePool, query } from '../../src/config/db.js';
import { resetRateLimiters } from '../../src/middlewares/rateLimit.middleware.js';
import { runMigrations } from '../../src/scripts/migrate.js';
import { seedInitialAdmin } from '../../src/scripts/seedAdmin.js';
import { clearTestOutbox } from '../../src/utils/mailer.js';
import { sha256Hex } from '../../src/utils/password.js';

describe('Integración Endurecimiento de Seguridad (F-01, F-02, F-06 y revocación tokens)', () => {
  before(async () => {
    await runMigrations();
  });

  beforeEach(async () => {
    await query(
      'TRUNCATE TABLE usuario, categoria, producto, token_recuperacion, carrito, pedido, pago, retracto RESTART IDENTITY CASCADE'
    );
    await query(`INSERT INTO categoria (nombre) VALUES ('Montaña')`);
    resetRateLimiters();
    clearTestOutbox();
    await seedInitialAdmin();
  });

  after(async () => {
    await closePool();
  });

  it('F-01: bloquea rotación de correos distintos desde una misma IP en /registro, /recuperar y /login', async () => {
    // 1. /api/auth/registro: el intento 11 desde la misma IP con correo distinto recibe 429
    let reg429 = 0;
    for (let i = 1; i <= 12; i += 1) {
      const res = await request(app)
        .post('/api/auth/registro')
        .send({
          tipo_documento: 'CC',
          numero_documento: String(8001000 + i),
          nombre: 'Bot',
          primer_apellido: 'Registro',
          telefono: '3001112233',
          correo: `bot.reg.${i}@example.com`,
          contrasena: 'Password2026',
        });
      if (res.status === 429) {
        assert.equal(res.body.codigo, 'RATE_LIMIT_EXCEDIDO');
        reg429 += 1;
      }
    }
    assert.ok(reg429 >= 2, 'Se esperaba bloqueo 429 por IP al rotar correos en /registro');

    resetRateLimiters();

    // 2. /api/auth/recuperar: el intento 11 desde la misma IP con correo distinto recibe 429
    let rec429 = 0;
    for (let i = 1; i <= 12; i += 1) {
      const res = await request(app)
        .post('/api/auth/recuperar')
        .send({ correo: `bot.rec.${i}@example.com` });
      if (res.status === 429) {
        assert.equal(res.body.codigo, 'RATE_LIMIT_EXCEDIDO');
        rec429 += 1;
      }
    }
    assert.ok(rec429 >= 2, 'Se esperaba bloqueo 429 por IP al rotar correos en /recuperar');

    resetRateLimiters();

    // 3. /api/auth/login: credential stuffing rotando correos distintos recibe 429 al superar RATE_LIMIT_IP_MAX (20)
    let login429 = 0;
    for (let i = 1; i <= 22; i += 1) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ correo: `stuffing.${i}@example.com`, contrasena: 'ClaveErronea123' });
      if (res.status === 429) {
        assert.equal(res.body.codigo, 'RATE_LIMIT_EXCEDIDO');
        login429 += 1;
      }
    }
    assert.ok(login429 >= 2, 'Se esperaba bloqueo 429 por IP al rotar correos en /login');
  });

  it('F-06: GET /api/productos/destacado responde 200 sin ventas y calcula unidades_netas tras retracto', async () => {
    const emptyRes = await request(app).get('/api/productos/destacado');
    assert.equal(emptyRes.status, 200);
    assert.equal(emptyRes.body.ok, true);
    assert.equal(emptyRes.body.datos, null);

    const admLogin = await request(app).post('/api/auth/login').send({
      correo: process.env.SEED_ADMIN_EMAIL || 'admin@bikestore.local',
      contrasena: process.env.SEED_ADMIN_PASSWORD || 'AdminBikeStore2026!',
    });
    const adminToken = admLogin.body.datos.token;

    const prodRes = await request(app)
      .post('/api/admin/productos')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        id_categoria: 1,
        nombre: 'Bicicleta Trail Pro',
        descripcion: 'Suspensión doble',
        precio: 250000,
        existencias: 10,
        imagen_url: 'https://cdn.example.com/trail.jpg',
      });
    assert.equal(prodRes.status, 201);
    const prodId = prodRes.body.datos.id_producto;

    await request(app).post('/api/auth/registro').send({
      tipo_documento: 'CC',
      numero_documento: '666777888',
      nombre: 'Camila',
      primer_apellido: 'Ríos',
      telefono: '3112223344',
      correo: 'camila@example.com',
      contrasena: 'Password2026',
    });
    const cliLogin = await request(app).post('/api/auth/login').send({
      correo: 'camila@example.com',
      contrasena: 'Password2026',
    });
    const clientToken = cliLogin.body.datos.token;

    await request(app)
      .post('/api/carrito/items')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ id_producto: prodId, cantidad: 3 });

    const pedRes = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ direccion_envio: 'Cra 15 # 100-20' });
    const idPedido = pedRes.body.datos.id_pedido;
    const idDetalle = pedRes.body.datos.detalles[0].id_detalle_pedido;

    await request(app)
      .post(`/api/pedidos/${idPedido}/pagos`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ metodo_pago: 'PSE', referencia_simulada: 'PSE-OK-01' });

    await request(app)
      .patch(`/api/admin/pedidos/${idPedido}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado_pedido: 'ENVIADO' });
    await request(app)
      .patch(`/api/admin/pedidos/${idPedido}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado_pedido: 'ENTREGADO' });

    // Retracto parcial de 1 unidad aprobada en buen estado y completada -> netas = 3 - 1 = 2
    const retSol = await request(app)
      .post(`/api/pedidos/${idPedido}/retractos`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        motivo: 'Devolución parcial de una unidad',
        datos_reembolso: 'Nequi 3112223344',
        items: [{ id_detalle_pedido: idDetalle, cantidad: 1 }],
      });
    const idRetracto = retSol.body.datos.id_retracto;
    const idDetRet = retSol.body.datos.detalles[0].id_detalle_retracto;

    // Verificar que el detalle de retracto de cliente no expone revisado_por
    const retCli = await request(app)
      .get(`/api/retractos/${idRetracto}`)
      .set('Authorization', `Bearer ${clientToken}`);
    assert.equal(retCli.status, 200);
    assert.equal('revisado_por' in retCli.body.datos, false);

    await request(app)
      .patch(`/api/admin/retractos/${idRetracto}/decision`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APROBAR' });
    await request(app)
      .patch(`/api/admin/retractos/${idRetracto}/recepcion`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        items: [{ id_detalle_retracto: idDetRet, cantidad_buen_estado: 1, cantidad_danada: 0 }],
      });
    await request(app)
      .patch(`/api/admin/retractos/${idRetracto}/reembolso`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ observacion_admin: 'Reembolsado' });

    const destRes = await request(app).get('/api/productos/destacado');
    assert.equal(destRes.status, 200);
    assert.equal(destRes.body.datos.id_producto, prodId);
    assert.equal(destRes.body.datos.unidades_netas, 2);
  });

  it('F-02, F-06 y revocación: frena bucle de reservas canceladas, valida bordes 400 e invalida token_recuperacion', async () => {
    const admLogin = await request(app).post('/api/auth/login').send({
      correo: process.env.SEED_ADMIN_EMAIL || 'admin@bikestore.local',
      contrasena: process.env.SEED_ADMIN_PASSWORD || 'AdminBikeStore2026!',
    });
    const adminToken = admLogin.body.datos.token;

    // Precio con más de 2 decimales -> 400 VALIDACION_INVALIDA (no 500)
    const badPrice = await request(app)
      .post('/api/admin/productos')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        id_categoria: 1,
        nombre: 'Guantes Pro',
        descripcion: 'Gel',
        precio: 45000.123,
        existencias: 5,
        imagen_url: 'https://cdn.example.com/guantes.jpg',
      });
    assert.equal(badPrice.status, 400);
    assert.equal(badPrice.body.codigo, 'VALIDACION_INVALIDA');

    // Fecha calendario imposible en reportes -> 400 VALIDACION_INVALIDA (no 500 PostgreSQL 22008)
    const badDate = await request(app)
      .get('/api/admin/reportes/resumen')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ desde: '2026-02-31', hasta: '2026-03-02' });
    assert.equal(badDate.status, 400);
    assert.equal(badDate.body.codigo, 'VALIDACION_INVALIDA');

    // Paginación excesiva -> 400 VALIDACION_INVALIDA
    const badPage = await request(app).get('/api/productos').query({ page: 10001 });
    assert.equal(badPage.status, 400);
    assert.equal(badPage.body.codigo, 'VALIDACION_INVALIDA');

    // Contraseña > 72 bytes UTF-8 -> 400 VALIDACION_INVALIDA
    const over72 = await request(app).post('/api/auth/registro').send({
      tipo_documento: 'CC',
      numero_documento: '444555666',
      nombre: 'Largo',
      primer_apellido: 'UTF8',
      telefono: '3004445566',
      correo: 'utf8@example.com',
      contrasena: 'ñ'.repeat(40), // 80 bytes UTF-8, 40 caracteres
    });
    assert.equal(over72.status, 400);
    assert.equal(over72.body.codigo, 'VALIDACION_INVALIDA');

    const prodRes = await request(app)
      .post('/api/admin/productos')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        id_categoria: 1,
        nombre: 'Casco XC',
        descripcion: 'Ligero',
        precio: 120000,
        existencias: 2,
        imagen_url: 'https://cdn.example.com/xc.jpg',
      });
    const prodId = prodRes.body.datos.id_producto;

    const regCli = await request(app).post('/api/auth/registro').send({
      tipo_documento: 'CC',
      numero_documento: '333444555',
      nombre: 'Mateo',
      primer_apellido: 'Silva',
      telefono: '3003334455',
      correo: 'mateo@example.com',
      contrasena: 'Password2026',
    });
    const clientId = regCli.body.datos.id_usuario;

    const cliLogin = await request(app).post('/api/auth/login').send({
      correo: 'mateo@example.com',
      contrasena: 'Password2026',
    });
    const clientToken = cliLogin.body.datos.token;

    // 5 reservas sin pago canceladas por el propio cliente -> la 6ta se bloquea con 429
    for (let i = 1; i <= 5; i += 1) {
      resetRateLimiters();
      await request(app)
        .post('/api/carrito/items')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ id_producto: prodId, cantidad: 1 });
      const ped = await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ direccion_envio: `Calle ${i} # 10-20` });
      assert.equal(ped.status, 201);

      if (i === 1) {
        // Idempotency-Key > 100 chars en pago responde 400 VALIDACION_INVALIDA (no 500)
        const badPayKey = await request(app)
          .post(`/api/pedidos/${ped.body.datos.id_pedido}/pagos`)
          .set('Authorization', `Bearer ${clientToken}`)
          .set('Idempotency-Key', 'x'.repeat(101))
          .send({ metodo_pago: 'PSE', referencia_simulada: 'PSE-1234' });
        assert.equal(badPayKey.status, 400);
        assert.equal(badPayKey.body.codigo, 'VALIDACION_INVALIDA');
      }

      const canc = await request(app)
        .post(`/api/pedidos/${ped.body.datos.id_pedido}/cancelar`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ motivo_cancelacion: `Cancelación ${i}` });
      assert.equal(canc.status, 200);
    }

    resetRateLimiters();
    await request(app)
      .post('/api/carrito/items')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ id_producto: prodId, cantidad: 1 });
    const sixthPed = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ direccion_envio: 'Calle 6 # 10-20' });
    assert.equal(sixthPed.status, 429);
    assert.equal(sixthPed.body.codigo, 'RATE_LIMIT_EXCEDIDO');

    // Inactivar usuario también invalida tokens de recuperación pendientes
    await query(
      `INSERT INTO token_recuperacion (id_usuario, token_hash, fecha_expiracion)
       VALUES ($1, $2, CURRENT_TIMESTAMP + INTERVAL '30 minutes')`,
      [clientId, sha256Hex('reset-pendiente-inactivacion')]
    );
    const inact = await request(app)
      .patch(`/api/admin/usuarios/${clientId}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado_usuario: 'INACTIVO' });
    assert.equal(inact.status, 200);

    const pendingTok = await query(
      `SELECT COUNT(*)::INTEGER AS sin_usar FROM token_recuperacion WHERE id_usuario = $1 AND fecha_uso IS NULL`,
      [clientId]
    );
    assert.equal(pendingTok.rows[0].sin_usar, 0);
  });
});
