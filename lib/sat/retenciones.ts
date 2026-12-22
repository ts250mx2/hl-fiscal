import crypto from "crypto";
import type { Emisor } from "../types";
import { nuevoAcumulador } from "./cadena-original";
import { sellarCadena, verificarSello, parseCertificado } from "./certificados";
import { bytesCertificado } from "./cert-bytes";
import { decryptSecret } from "../secret";
import { fmtImporte, round2 } from "./importes";

// CFDI de Retenciones e información de pagos 2.0 (esquema retencionpago/2).
// Es un comprobante distinto al CFDI 4.0: su propia estructura y cadena original.
// Se sella con el CSD del emisor (mismo pipeline que las facturas). El timbrado
// real requiere el servicio de retenciones del PAC (pendiente); por ahora se
// timbra en modo DEMO con un TFD de prueba, y el XML sellado es descargable.

const NS = "http://www.sat.gob.mx/esquemas/retencionpago/2";
const NS_TFD = "http://www.sat.gob.mx/TimbreFiscalDigital";

export const IMPUESTOS_RET = [
  { clave: "001", nombre: "ISR" },
  { clave: "002", nombre: "IVA" },
  { clave: "003", nombre: "IEPS" },
];

export interface ImpuestoRetenido {
  baseRet?: number;
  impuestoRet: string; // 001 ISR | 002 IVA | 003 IEPS
  montoRet: number;
  tipoPagoRet: string; // c_TipoPagoRet (01 Pago definitivo | 02 Pago provisional)
}

export interface RetencionInput {
  emisorId: string;
  nacionalidad: "Nacional" | "Extranjero";
  receptorRfc?: string; // Nacional
  receptorNumRegIdTrib?: string; // Extranjero
  receptorNombre: string;
  receptorCurp?: string;
  receptorDomicilioFiscal?: string; // CP del receptor (Nacional)
  cveRetenc: string; // c_CveRetenc
  descRetenc?: string; // requerido si cveRetenc = "25" (Otro)
  mesIni: string; // 01..12
  mesFin: string;
  ejercicio: string; // AAAA
  montoTotOperacion: number;
  montoTotGrav: number;
  montoTotExent: number;
  impuestos: ImpuestoRetenido[];
}

export interface Retencion extends RetencionInput {
  id: string;
  folioInt: number;
  fecha: string; // FechaExp ISO sin zona
  emisorRfc: string;
  emisorNombre: string;
  montoTotRet: number;
  estado: "sellada" | "timbrada" | "error";
  demo: boolean;
  uuid?: string;
  fechaTimbrado?: string;
  selloCFD?: string;
  noCertificado?: string;
  cadenaOriginal?: string;
  errorMsg?: string;
  xmlPath?: string;
  creadoEl: string;
}

export function calcularMontoTotRet(impuestos: ImpuestoRetenido[]): number {
  return round2(impuestos.reduce((s, i) => s + (i.montoRet || 0), 0));
}

/** Fecha de expedición en el formato del SAT (sin zona): AAAA-MM-DDThh:mm:ss. */
export function fechaRetencion(): string {
  return new Date().toISOString().slice(0, 19);
}

/* ---------- Cadena original (retencionpagov2) ---------- */

interface CtxSello {
  noCertificado: string;
  fechaExp: string;
  lugarExpRetenc: string;
}

export function cadenaOriginalRetencion(r: Retencion, emisor: Emisor, ctx: CtxSello): string {
  const { partes, req, opc } = nuevoAcumulador();
  // Retenciones
  req("2.0");
  opc(String(r.folioInt));
  req(ctx.noCertificado);
  req(ctx.fechaExp);
  req(ctx.lugarExpRetenc);
  req(r.cveRetenc);
  opc(r.descRetenc);
  // Emisor
  req(emisor.rfc);
  req(emisor.nombre.replace(/\s+/g, " ").trim().toUpperCase());
  req(emisor.regimenFiscal);
  // Receptor
  req(r.nacionalidad);
  if (r.nacionalidad === "Nacional") {
    req(r.receptorRfc || "");
    req((r.receptorNombre || "").replace(/\s+/g, " ").trim().toUpperCase());
    opc(r.receptorCurp);
    opc(r.receptorDomicilioFiscal);
  } else {
    opc(r.receptorNumRegIdTrib);
    opc((r.receptorNombre || "").replace(/\s+/g, " ").trim().toUpperCase());
  }
  // Periodo
  req(r.mesIni);
  req(r.mesFin);
  req(r.ejercicio);
  // Totales
  req(fmtImporte(r.montoTotOperacion));
  opc(fmtImporte(r.montoTotGrav));
  opc(fmtImporte(r.montoTotExent));
  req(fmtImporte(r.montoTotRet));
  for (const i of r.impuestos) {
    opc(i.baseRet !== undefined ? fmtImporte(i.baseRet) : undefined);
    req(i.impuestoRet);
    req(fmtImporte(i.montoRet));
    req(i.tipoPagoRet);
  }
  return `||${partes.join("|")}||`;
}

/* ---------- XML ---------- */

function esc(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function attrs(pairs: [string, string | undefined][]): string {
  return pairs
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${k}="${esc(String(v))}"`)
    .join(" ");
}

export interface TfdDemo {
  uuid: string;
  fechaTimbrado: string;
  selloSAT: string;
  noCertificadoSAT: string;
  rfcProvCertif: string;
}

export function buildRetencionesXml(
  r: Retencion,
  emisor: Emisor,
  cert: { certificadoBase64: string; noCertificado: string },
  sello: string,
  tfd?: TfdDemo,
): string {
  const nombreEmisor = emisor.nombre.replace(/\s+/g, " ").trim().toUpperCase();
  const nombreReceptor = (r.receptorNombre || "").replace(/\s+/g, " ").trim().toUpperCase();

  const raiz = attrs([
    ["Version", "2.0"],
    ["FolioInt", String(r.folioInt)],
    ["Sello", sello],
    ["NoCertificado", cert.noCertificado],
    ["Certificado", cert.certificadoBase64],
    ["FechaExp", r.fecha],
    ["LugarExpRetenc", emisor.codigoPostal],
    ["CveRetenc", r.cveRetenc],
    ["DescRetenc", r.descRetenc],
  ]);

  const emisorXml = `<retenciones:Emisor ${attrs([
    ["RfcE", emisor.rfc],
    ["NomDenRazSocE", nombreEmisor],
    ["RegimenFiscalE", emisor.regimenFiscal],
  ])}/>`;

  const receptorInterno =
    r.nacionalidad === "Nacional"
      ? `<retenciones:Nacional ${attrs([
          ["RfcR", r.receptorRfc],
          ["NomDenRazSocR", nombreReceptor],
          ["CurpR", r.receptorCurp],
          ["DomicilioFiscalR", r.receptorDomicilioFiscal],
        ])}/>`
      : `<retenciones:Extranjero ${attrs([
          ["NumRegIdTribR", r.receptorNumRegIdTrib],
          ["NomDenRazSocR", nombreReceptor],
        ])}/>`;
  const receptorXml = `<retenciones:Receptor NacionalidadR="${r.nacionalidad}">${receptorInterno}</retenciones:Receptor>`;

  const periodoXml = `<retenciones:Periodo ${attrs([
    ["MesIni", r.mesIni],
    ["MesFin", r.mesFin],
    ["Ejercicio", r.ejercicio],
  ])}/>`;

  const impuestosXml = r.impuestos
    .map(
      (i) =>
        `<retenciones:ImpRetenidos ${attrs([
          ["BaseRet", i.baseRet !== undefined ? fmtImporte(i.baseRet) : undefined],
          ["ImpuestoRet", i.impuestoRet],
          ["MontoRet", fmtImporte(i.montoRet)],
          ["TipoPagoRet", i.tipoPagoRet],
        ])}/>`,
    )
    .join("");
  const totalesXml = `<retenciones:Totales ${attrs([
    ["MontoTotOperacion", fmtImporte(r.montoTotOperacion)],
    ["MontoTotGrav", fmtImporte(r.montoTotGrav)],
    ["MontoTotExent", fmtImporte(r.montoTotExent)],
    ["MontoTotRet", fmtImporte(r.montoTotRet)],
  ])}>${impuestosXml}</retenciones:Totales>`;

  const complemento = tfd
    ? `<retenciones:Complemento><tfd:TimbreFiscalDigital xmlns:tfd="${NS_TFD}" ${attrs([
        ["Version", "1.1"],
        ["UUID", tfd.uuid],
        ["FechaTimbrado", tfd.fechaTimbrado],
        ["RfcProvCertif", tfd.rfcProvCertif],
        ["SelloCFD", sello],
        ["NoCertificadoSAT", tfd.noCertificadoSAT],
        ["SelloSAT", tfd.selloSAT],
      ])}/></retenciones:Complemento>`
    : "";

  return (
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<retenciones:Retenciones xmlns:retenciones="${NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" ` +
    `xsi:schemaLocation="${NS} ${NS}/retencionpagov2.xsd" ${raiz}>` +
    emisorXml +
    receptorXml +
    periodoXml +
    totalesXml +
    complemento +
    `</retenciones:Retenciones>`
  );
}

/* ---------- Sellado y emisión (demo) ---------- */

export interface ResultadoRetencion {
  xml: string;
  cadenaOriginal: string;
  sello: string;
  noCertificado: string;
}

export function sellarRetencion(emisor: Emisor, r: Retencion, tfd?: TfdDemo): ResultadoRetencion {
  if (!emisor.csd) throw new Error("El emisor no tiene CSD cargado.");
  const { cer, key } = bytesCertificado(emisor, "csd");
  const password = decryptSecret(emisor.csd.passwordEnc);
  const cert = parseCertificado(cer);

  const ctx: CtxSello = { noCertificado: cert.noCertificado, fechaExp: r.fecha, lugarExpRetenc: emisor.codigoPostal };
  const cadena = cadenaOriginalRetencion(r, emisor, ctx);
  const sello = sellarCadena(key, password, cadena);
  if (!verificarSello(cert.certificadoBase64, cadena, sello)) {
    throw new Error("El sello de la retención no verifica contra el certificado. Revisa el CSD.");
  }
  const xml = buildRetencionesXml(r, emisor, cert, sello, tfd);
  return { xml, cadenaOriginal: cadena, sello, noCertificado: cert.noCertificado };
}

/** Timbre DEMO (sin validez fiscal): UUID y TFD de prueba para poder generar el XML. */
export function timbreDemo(): TfdDemo {
  return {
    uuid: crypto.randomUUID().toUpperCase(),
    fechaTimbrado: new Date().toISOString().slice(0, 19),
    selloSAT: "DEMO",
    noCertificadoSAT: "00000000000000000000",
    rfcProvCertif: "SAT970701NN3",
  };
}
