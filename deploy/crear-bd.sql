-- Esquema de la base de datos HLPortalContable (MySQL 8 / MariaDB 10.5+)
-- Generado a partir de lib/sql.ts. La app también lo crea sola en el primer arranque.
-- Uso:  mysql -u root -p < deploy/crear-bd.sql

CREATE DATABASE IF NOT EXISTS HLPortalContable
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

-- Usuario de la aplicación (ajusta la contraseña antes de ejecutar)
-- CREATE USER IF NOT EXISTS 'kyk'@'%' IDENTIFIED BY 'CAMBIA_ESTA_CONTRASEÑA';
-- GRANT ALL PRIVILEGES ON HLPortalContable.* TO 'kyk'@'%';
-- FLUSH PRIVILEGES;

USE HLPortalContable;

CREATE TABLE IF NOT EXISTS despachos (
  id CHAR(36) NOT NULL PRIMARY KEY,
  nombre VARCHAR(255) NOT NULL,
  creadoEl VARCHAR(32) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS usuarios (
  id CHAR(36) NOT NULL PRIMARY KEY,
  despachoId CHAR(36) NOT NULL,
  email VARCHAR(255) NOT NULL,
  nombre VARCHAR(255) NOT NULL,
  passwordHash VARCHAR(300) NOT NULL,
  rol VARCHAR(20) NOT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  creadoEl VARCHAR(32) NOT NULL,
  UNIQUE KEY uq_email (email),
  KEY idx_despacho (despachoId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS usuario_empresas (
  usuarioId CHAR(36) NOT NULL,
  empresaId CHAR(36) NOT NULL,
  PRIMARY KEY (usuarioId, empresaId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sesiones (
  id CHAR(64) NOT NULL PRIMARY KEY,
  usuarioId CHAR(36) NOT NULL,
  expiraEl VARCHAR(32) NOT NULL,
  creadoEl VARCHAR(32) NOT NULL,
  KEY idx_usuario (usuarioId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS empresas (
  id CHAR(36) NOT NULL PRIMARY KEY,
  despachoId CHAR(36) NOT NULL,
  rfc VARCHAR(13) NOT NULL,
  nombre VARCHAR(255) NOT NULL,
  regimenFiscal VARCHAR(3) NOT NULL,
  codigoPostal VARCHAR(5) NOT NULL,
  serie VARCHAR(10) NOT NULL,
  folioActual INT NOT NULL DEFAULT 1,
  folioPagoActual INT NOT NULL DEFAULT 1,
  colorTag VARCHAR(9) NOT NULL,
  csdJson TEXT NULL,
  fielJson TEXT NULL,
  creadoEl VARCHAR(32) NOT NULL,
  UNIQUE KEY uq_despacho_rfc (despachoId, rfc)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS clientes (
  id CHAR(36) NOT NULL PRIMARY KEY,
  empresaId CHAR(36) NOT NULL,
  rfc VARCHAR(13) NOT NULL,
  nombre VARCHAR(255) NOT NULL,
  datosJson TEXT NOT NULL,
  creadoEl VARCHAR(32) NOT NULL,
  KEY idx_empresa (empresaId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS productos (
  id CHAR(36) NOT NULL PRIMARY KEY,
  empresaId CHAR(36) NOT NULL,
  descripcion VARCHAR(1000) NOT NULL,
  datosJson TEXT NOT NULL,
  creadoEl VARCHAR(32) NOT NULL,
  KEY idx_empresa (empresaId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS facturas (
  id CHAR(36) NOT NULL PRIMARY KEY,
  empresaId CHAR(36) NOT NULL,
  clienteId CHAR(36) NULL,
  estado VARCHAR(16) NOT NULL,
  uuid CHAR(36) NULL,
  serie VARCHAR(10) NULL,
  folio VARCHAR(20) NULL,
  receptorRfc VARCHAR(13) NULL,
  receptorNombre VARCHAR(255) NULL,
  total DECIMAL(14,2) NOT NULL DEFAULT 0,
  datosJson MEDIUMTEXT NOT NULL,
  creadoEl VARCHAR(32) NOT NULL,
  KEY idx_empresa (empresaId, creadoEl),
  KEY idx_cliente (clienteId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS descargas (
  id CHAR(36) NOT NULL PRIMARY KEY,
  empresaId CHAR(36) NOT NULL,
  estado VARCHAR(20) NOT NULL,
  datosJson MEDIUMTEXT NOT NULL,
  creadoEl VARCHAR(32) NOT NULL,
  KEY idx_empresa (empresaId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS config_despacho (
  despachoId CHAR(36) NOT NULL PRIMARY KEY,
  pacJson TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cfdi_descargados (
  uuid CHAR(36) NOT NULL,
  empresaId CHAR(36) NOT NULL,
  tipo VARCHAR(10) NOT NULL,
  tipoComprobante VARCHAR(2) NULL,
  emisorRfc VARCHAR(13) NOT NULL,
  emisorNombre VARCHAR(300) NULL,
  receptorRfc VARCHAR(13) NOT NULL,
  receptorNombre VARCHAR(300) NULL,
  fecha VARCHAR(32) NOT NULL,
  total DECIMAL(14,2) NOT NULL DEFAULT 0,
  metodoPago VARCHAR(3) NULL,
  formaPago VARCHAR(3) NULL,
  estatusSat VARCHAR(12) NOT NULL DEFAULT 'vigente',
  xmlPath VARCHAR(500) NULL,
  efos VARCHAR(12) NULL,
  deducible VARCHAR(16) NOT NULL DEFAULT 'ok',
  motivoNoDeducible VARCHAR(300) NULL,
  actualizadoEl VARCHAR(32) NOT NULL,
  PRIMARY KEY (uuid, empresaId),
  KEY idx_emp (empresaId, tipo, fecha),
  KEY idx_emisor (emisorRfc)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS alertas (
  id CHAR(36) NOT NULL PRIMARY KEY,
  despachoId CHAR(36) NOT NULL,
  empresaId CHAR(36) NULL,
  tipo VARCHAR(20) NOT NULL,
  severidad VARCHAR(10) NOT NULL,
  titulo VARCHAR(300) NOT NULL,
  detalle TEXT NOT NULL,
  uuid CHAR(36) NULL,
  leida TINYINT(1) NOT NULL DEFAULT 0,
  creadoEl VARCHAR(32) NOT NULL,
  KEY idx_despacho (despachoId, leida, creadoEl)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS efos (
  rfc VARCHAR(13) NOT NULL PRIMARY KEY,
  nombre VARCHAR(500) NULL,
  situacion VARCHAR(40) NOT NULL,
  actualizadoEl VARCHAR(32) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS config_sync (
  despachoId CHAR(36) NOT NULL PRIMARY KEY,
  datosJson TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sincronizaciones (
  id CHAR(36) NOT NULL PRIMARY KEY,
  despachoId CHAR(36) NOT NULL,
  inicio VARCHAR(32) NOT NULL,
  fin VARCHAR(32) NULL,
  resultado VARCHAR(16) NOT NULL,
  detalle TEXT NOT NULL,
  KEY idx_despacho (despachoId, inicio)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pagos_rep (
  id CHAR(36) NOT NULL PRIMARY KEY,
  empresaId CHAR(36) NOT NULL,
  clienteId CHAR(36) NOT NULL,
  estado VARCHAR(16) NOT NULL,
  uuid CHAR(36) NULL,
  monto DECIMAL(14,2) NOT NULL DEFAULT 0,
  fechaPago VARCHAR(32) NOT NULL,
  datosJson MEDIUMTEXT NOT NULL,
  creadoEl VARCHAR(32) NOT NULL,
  KEY idx_empresa (empresaId, creadoEl)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pago_doctos (
  pagoId CHAR(36) NOT NULL,
  empresaId CHAR(36) NOT NULL,
  facturaId CHAR(36) NOT NULL,
  pagado DECIMAL(14,2) NOT NULL,
  PRIMARY KEY (pagoId, facturaId),
  KEY idx_factura (facturaId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cxp (
  uuid CHAR(36) NOT NULL,
  empresaId CHAR(36) NOT NULL,
  estadoPago VARCHAR(12) NOT NULL DEFAULT 'pendiente',
  fechaProgramada VARCHAR(16) NULL,
  nota VARCHAR(500) NULL,
  actualizadoEl VARCHAR(32) NOT NULL,
  PRIMARY KEY (uuid, empresaId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS config_smtp (
  despachoId CHAR(36) NOT NULL PRIMARY KEY,
  datosJson TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cuentas (
  empresaId CHAR(36) NOT NULL,
  codigo VARCHAR(20) NOT NULL,
  nombre VARCHAR(200) NOT NULL,
  codigoAgrupador VARCHAR(20) NOT NULL,
  naturaleza CHAR(1) NOT NULL,
  nivel INT NOT NULL DEFAULT 2,
  PRIMARY KEY (empresaId, codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS polizas (
  id CHAR(36) NOT NULL PRIMARY KEY,
  empresaId CHAR(36) NOT NULL,
  tipo VARCHAR(10) NOT NULL,
  numero INT NOT NULL,
  fecha VARCHAR(10) NOT NULL,
  mes CHAR(2) NOT NULL,
  anio CHAR(4) NOT NULL,
  concepto VARCHAR(500) NOT NULL,
  origenTipo VARCHAR(16) NOT NULL,
  origenId VARCHAR(64) NOT NULL,
  movimientosJson TEXT NOT NULL,
  total DECIMAL(14,2) NOT NULL,
  creadoEl VARCHAR(32) NOT NULL,
  UNIQUE KEY uq_origen (empresaId, origenTipo, origenId),
  KEY idx_periodo (empresaId, anio, mes, tipo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS reglas_contables (
  id CHAR(36) NOT NULL PRIMARY KEY,
  empresaId CHAR(36) NOT NULL,
  criterio VARCHAR(20) NOT NULL,
  valor VARCHAR(50) NOT NULL,
  cuentaCodigo VARCHAR(20) NOT NULL,
  nota VARCHAR(300) NULL,
  creadoEl VARCHAR(32) NOT NULL,
  KEY idx_empresa (empresaId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS activos_fijos (
  id CHAR(36) NOT NULL PRIMARY KEY,
  empresaId CHAR(36) NOT NULL,
  descripcion VARCHAR(300) NOT NULL,
  moi DECIMAL(14,2) NOT NULL,
  fechaAdquisicion VARCHAR(10) NOT NULL,
  tasaAnual DECIMAL(6,2) NOT NULL,
  creadoEl VARCHAR(32) NOT NULL,
  KEY idx_empresa (empresaId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS config_fiscal (
  empresaId CHAR(36) NOT NULL PRIMARY KEY,
  datosJson TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS archivos (
  id VARCHAR(140) NOT NULL PRIMARY KEY,
  empresaId CHAR(36) NULL,
  categoria VARCHAR(20) NOT NULL,
  mime VARCHAR(100) NOT NULL,
  nombre VARCHAR(255) NULL,
  contenido LONGBLOB NOT NULL,
  bytes INT NOT NULL,
  creadoEl VARCHAR(32) NOT NULL,
  KEY idx_empresa (empresaId, categoria)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS empleados (
  id CHAR(36) NOT NULL PRIMARY KEY,
  empresaId CHAR(36) NOT NULL,
  nombre VARCHAR(255) NOT NULL,
  rfc VARCHAR(13) NOT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  datosJson TEXT NOT NULL,
  creadoEl VARCHAR(32) NOT NULL,
  KEY idx_empresa (empresaId, activo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS nominas (
  id CHAR(36) NOT NULL PRIMARY KEY,
  empresaId CHAR(36) NOT NULL,
  empleadoId CHAR(36) NOT NULL,
  periodoInicio VARCHAR(10) NOT NULL,
  periodoFin VARCHAR(10) NOT NULL,
  estado VARCHAR(16) NOT NULL,
  uuid CHAR(36) NULL,
  neto DECIMAL(14,2) NOT NULL DEFAULT 0,
  datosJson MEDIUMTEXT NOT NULL,
  creadoEl VARCHAR(32) NOT NULL,
  UNIQUE KEY uq_periodo (empresaId, empleadoId, periodoInicio, periodoFin),
  KEY idx_empresa (empresaId, periodoInicio)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS config_nomina (
  empresaId CHAR(36) NOT NULL PRIMARY KEY,
  datosJson TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS conciliaciones (
  id CHAR(36) NOT NULL PRIMARY KEY,
  empresaId CHAR(36) NOT NULL,
  hash CHAR(40) NOT NULL,
  fecha VARCHAR(10) NOT NULL,
  referencia VARCHAR(300) NULL,
  monto DECIMAL(14,2) NOT NULL,
  facturaId CHAR(36) NOT NULL,
  pagoRepId CHAR(36) NOT NULL,
  creadoEl VARCHAR(32) NOT NULL,
  UNIQUE KEY uq_mov (empresaId, hash),
  KEY idx_empresa (empresaId, creadoEl)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS obligaciones_estado (
  empresaId CHAR(36) NOT NULL,
  clave VARCHAR(40) NOT NULL,
  periodo CHAR(7) NOT NULL,
  presentadoEl VARCHAR(32) NOT NULL,
  nota VARCHAR(300) NULL,
  PRIMARY KEY (empresaId, clave, periodo),
  KEY idx_periodo (empresaId, periodo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS lista69 (
  rfc VARCHAR(13) NOT NULL,
  supuesto VARCHAR(40) NOT NULL,
  nombre VARCHAR(500) NULL,
  actualizadoEl VARCHAR(32) NOT NULL,
  PRIMARY KEY (rfc, supuesto),
  KEY idx_rfc (rfc)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS retenciones (
  id CHAR(36) NOT NULL PRIMARY KEY,
  empresaId CHAR(36) NOT NULL,
  estado VARCHAR(16) NOT NULL,
  uuid CHAR(36) NULL,
  folioInt INT NOT NULL,
  ejercicio CHAR(4) NOT NULL,
  receptorRfc VARCHAR(20) NULL,
  receptorNombre VARCHAR(255) NULL,
  montoTotRet DECIMAL(14,2) NOT NULL DEFAULT 0,
  datosJson MEDIUMTEXT NOT NULL,
  creadoEl VARCHAR(32) NOT NULL,
  KEY idx_empresa (empresaId, creadoEl)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
