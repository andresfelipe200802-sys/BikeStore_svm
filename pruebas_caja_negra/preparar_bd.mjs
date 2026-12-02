// Crea (o recrea) la base de datos aislada de la campaña de caja negra,
// aplica las migraciones 001-005 y siembra el administrador.
// Ejecutar desde cualquier carpeta: node pruebas_caja_negra/preparar_bd.mjs
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { BACKEND, DB_CAJA_NEGRA, leerEnvBackend, urlBaseDatos, urlServidorAdmin } from './_comun.mjs';

const requireBackend = createRequire(path.join(BACKEND, 'package.json'));
const pg = requireBackend('pg');

const vars = leerEnvBackend();
const adminUrl = urlServidorAdmin(vars);
const destinoUrl = urlBaseDatos(vars);

// 1. Recrear la base de datos de pruebas de caja negra.
const admin = new pg.Client({ connectionString: adminUrl.toString() });
await admin.connect();
await admin.query(
  `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
  [DB_CAJA_NEGRA]
);
await admin.query(`DROP DATABASE IF EXISTS ${DB_CAJA_NEGRA}`);
await admin.query(`CREATE DATABASE ${DB_CAJA_NEGRA}`);
await admin.end();
console.log(`Base de datos recreada: ${DB_CAJA_NEGRA}`);

// 2. Las variables de proceso tienen prioridad sobre .env (dotenv no sobrescribe).
process.env.DATABASE_URL = destinoUrl.toString();
process.env.NODE_ENV = 'development';
for (const clave of [
  'TEST_DATABASE_URL',
  'JWT_SECRET',
  'SEED_ADMIN_EMAIL',
  'SEED_ADMIN_PASSWORD',
  'SEED_ADMIN_DOC_TIPO',
  'SEED_ADMIN_DOC_NUM',
  'SEED_ADMIN_NOMBRE',
  'SEED_ADMIN_APELLIDO',
  'SEED_ADMIN_TELEFONO',
  'SMTP_TRANSPORT',
]) {
  if (vars[clave]) process.env[clave] = vars[clave];
}
process.env.RATE_LIMIT_MAX = '5000';
process.env.RATE_LIMIT_WINDOW_MS = '60000';

const importarBackend = (ruta) => import(pathToFileURL(path.join(BACKEND, ruta)).href);

const { runMigrations } = await importarBackend('src/scripts/migrate.js');
const db = await importarBackend('src/config/db.js');
await runMigrations();

const { seedInitialAdmin } = await importarBackend('src/scripts/seedAdmin.js');
const res = await seedInitialAdmin();
await db.closePool();

console.log(`Administrador semilla: ${res.correo} (created=${res.created})`);
console.log('Base de datos de caja negra lista.');
