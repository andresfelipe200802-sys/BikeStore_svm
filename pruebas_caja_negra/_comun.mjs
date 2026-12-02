// Utilidades compartidas por los scripts de la suite de caja negra de BikeStore.
// No importa código de la aplicación: solo lee configuración y habla HTTP contra el servidor.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const RAIZ_PROYECTO = path.resolve(__dirname, '..');
export const BACKEND = path.join(RAIZ_PROYECTO, 'backend');
export const DB_CAJA_NEGRA = 'bikestore_caja_negra';
export const PUERTO = 3100;
export const BASE_URL = `http://localhost:${PUERTO}`;

export function leerEnvBackend() {
  const texto = fs.readFileSync(path.join(BACKEND, '.env'), 'utf8');
  const vars = {};
  for (const linea of texto.split(/\r?\n/)) {
    const limpia = linea.trim();
    if (!limpia || limpia.startsWith('#')) continue;
    const i = limpia.indexOf('=');
    if (i === -1) continue;
    vars[limpia.slice(0, i).trim()] = limpia.slice(i + 1).trim();
  }
  return vars;
}

export function urlBaseDatos(vars = leerEnvBackend(), nombre = DB_CAJA_NEGRA) {
  const original = new URL(vars.DATABASE_URL);
  original.pathname = `/${nombre}`;
  return original;
}

export function urlServidorAdmin(vars = leerEnvBackend()) {
  const original = new URL(vars.DATABASE_URL);
  original.pathname = '/postgres';
  return original;
}
