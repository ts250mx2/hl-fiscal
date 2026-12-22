// Crea un despacho y su usuario administrador directamente en MySQL.
// Uso:  node scripts/crear-usuario.mjs <correo> <contrasena> [nombre] [despacho]
// Lee las credenciales de la base desde el archivo .env del proyecto.
import fs from "fs";
import path from "path";
import crypto from "crypto";
import mysql from "mysql2/promise";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const env = {};
for (const linea of fs.readFileSync(path.join(__dirname, "..", ".env"), "utf8").split(/\r?\n/)) {
  const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m) env[m[1]] = m[2];
}

const [emailArg, password, nombre = "Usuario de Prueba", despachoNombre = "Despacho de Prueba"] =
  process.argv.slice(2);
if (!emailArg || !password) {
  console.error("Uso: node scripts/crear-usuario.mjs <correo> <contrasena> [nombre] [despacho]");
  process.exit(1);
}
const email = emailArg.toLowerCase();

// Mismo algoritmo que lib/auth.ts -> hashPassword()
const salt = crypto.randomBytes(16).toString("hex");
const passwordHash = `${salt}:${crypto.scryptSync(password, salt, 64).toString("hex")}`;

const pool = mysql.createPool({
  host: env.DB_HOST, port: Number(env.DB_PORT ?? 3306),
  user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME,
  connectTimeout: 15000,
});

const [ya] = await pool.query("SELECT id FROM usuarios WHERE email = ?", [email]);
if (ya.length) {
  console.error(`Ya existe un usuario con el correo ${email}.`);
  await pool.end();
  process.exit(1);
}

const ahora = new Date().toISOString();
const despachoId = crypto.randomUUID();
const usuarioId = crypto.randomUUID();
await pool.query("INSERT INTO despachos (id, nombre, creadoEl) VALUES (?, ?, ?)", [despachoId, despachoNombre, ahora]);
await pool.query(
  "INSERT INTO usuarios (id, despachoId, email, nombre, passwordHash, rol, activo, creadoEl) VALUES (?, ?, ?, ?, ?, 'admin', 1, ?)",
  [usuarioId, despachoId, email, nombre, passwordHash, ahora],
);
console.log(`Usuario admin ${email} creado en el despacho "${despachoNombre}".`);
await pool.end();
