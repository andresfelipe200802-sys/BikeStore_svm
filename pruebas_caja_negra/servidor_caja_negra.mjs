// Inicia la API BikeStore apuntando a la base de datos aislada de caja negra.
// Ejecutar: node pruebas_caja_negra/servidor_caja_negra.mjs
import { spawn } from 'node:child_process';
import { BACKEND, PUERTO, leerEnvBackend, urlBaseDatos } from './_comun.mjs';

const vars = leerEnvBackend();
const env = {
  ...process.env,
  NODE_ENV: 'development',
  PORT: String(PUERTO),
  DATABASE_URL: urlBaseDatos(vars).toString(),
  // Límites altos para que la campaña de pruebas no choque con el rate limiting funcional.
  RATE_LIMIT_MAX: '5000',
  RATE_LIMIT_IP_MAX: '10000',
  RATE_LIMIT_PEDIDOS_MAX: '5000',
  RATE_LIMIT_WINDOW_MS: '60000',
};

const hijo = spawn(process.execPath, ['src/server.js'], {
  cwd: BACKEND,
  env,
  stdio: 'inherit',
});

hijo.on('exit', (codigo) => process.exit(codigo ?? 0));
for (const senal of ['SIGINT', 'SIGTERM']) {
  process.on(senal, () => hijo.kill(senal));
}
