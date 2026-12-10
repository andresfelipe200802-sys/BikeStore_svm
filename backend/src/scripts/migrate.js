import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { closePool, pool } from '../config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SQL_DIR = path.resolve(__dirname, '../../sql');

const IDEMPOTENT_DDL_ERRORS = new Set([
  'ER_TABLE_EXISTS_ERROR',
  'ER_DUP_KEYNAME',
  'ER_DUP_FIELDNAME',
  'ER_CHECK_CONSTRAINT_DUP_NAME',
  'ER_DUP_CONSTRAINT_NAME',
]);

/**
 * Divide un archivo SQL en sentencias individuales respetando comentarios '--' y cadenas con comillas.
 */
function splitSqlStatements(sqlText) {
  const statements = [];
  let current = '';
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < sqlText.length; i += 1) {
    const ch = sqlText[i];
    const next = sqlText[i + 1];

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }

    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i += 1;
      }
      continue;
    }

    if (!inSingleQuote && !inDoubleQuote) {
      if (ch === '-' && next === '-') {
        inLineComment = true;
        i += 1;
        continue;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        i += 1;
        continue;
      }
    }

    if (ch === "'" && !inDoubleQuote) {
      if (inSingleQuote && next === "'") {
        current += "''";
        i += 1;
        continue;
      }
      if (sqlText[i - 1] !== '\\') {
        inSingleQuote = !inSingleQuote;
      }
    } else if (ch === '"' && !inSingleQuote && sqlText[i - 1] !== '\\') {
      inDoubleQuote = !inDoubleQuote;
    }

    if (ch === ';' && !inSingleQuote && !inDoubleQuote) {
      const trimmed = current.trim();
      if (trimmed.length > 0) {
        statements.push(trimmed);
      }
      current = '';
      continue;
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail.length > 0) {
    statements.push(tail);
  }
  return statements;
}

export async function runMigrations() {
  const files = (await fs.readdir(SQL_DIR))
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const conn = await pool.getConnection();
  try {
    await conn.query("SET time_zone = '+00:00'");
    for (const file of files) {
      const sqlText = await fs.readFile(path.join(SQL_DIR, file), 'utf8');
      const statements = splitSqlStatements(sqlText);
      for (const stmt of statements) {
        try {
          await conn.query(stmt);
        } catch (err) {
          if (IDEMPOTENT_DDL_ERRORS.has(err?.code)) {
            continue;
          }
          throw err;
        }
      }
      console.log(`Migración aplicada: ${file}`);
    }
  } finally {
    conn.release();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runMigrations()
    .then(async () => {
      await closePool();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Error aplicando migraciones SQL:', err);
      await closePool().catch(() => {});
      process.exit(1);
    });
}
