import crypto from "crypto";
import type { Emisor } from "./types";
import {
  type RetencionInput,
  type Retencion,
  calcularMontoTotRet,
  fechaRetencion,
  sellarRetencion,
  timbreDemo,
} from "./sat/retenciones";
import { validarRfc } from "./sat/rfc";
import { siguienteFolioRetencion, guardarRetencion } from "./repos";
import { guardarArchivo, idEmitido } from "./archivos";

export class ErrorRetencion extends Error {
  errores: string[];
  constructor(errores: string[]) {
    super(errores.join(" "));
    this.errores = errores;
  }
}

function validar(emisor: Emisor, input: RetencionInput): string[] {
  const e: string[] = [];
  if (!emisor.csd) e.push("El emisor no tiene un CSD cargado. Súbelo en Emisores.");
  if (!/^\d{5}$/.test(emisor.codigoPostal)) e.push("El lugar de expedición (CP del emisor) debe tener 5 dígitos.");

  if (input.nacionalidad === "Nacional") {
    if (!input.receptorRfc || !validarRfc(input.receptorRfc).valido) e.push("RFC del receptor inválido.");
    if (input.receptorDomicilioFiscal && !/^\d{5}$/.test(input.receptorDomicilioFiscal)) e.push("El domicilio fiscal del receptor debe ser un CP de 5 dígitos.");
  } else {
    if (!input.receptorNombre.trim()) e.push("Indica el nombre del receptor extranjero.");
  }
  if (!input.receptorNombre.trim()) e.push("El nombre/denominación del receptor es obligatorio.");
  if (!input.cveRetenc) e.push("Selecciona la clave de retención.");
  if (input.cveRetenc === "25" && !input.descRetenc?.trim()) e.push("La clave «Otro tipo de retenciones» requiere una descripción.");
  if (!/^(0[1-9]|1[0-2])$/.test(input.mesIni) || !/^(0[1-9]|1[0-2])$/.test(input.mesFin)) e.push("Indica los meses inicial y final (01–12).");
  else if (input.mesIni > input.mesFin) e.push("El mes inicial no puede ser posterior al final.");
  if (!/^\d{4}$/.test(input.ejercicio)) e.push("Indica el ejercicio (AAAA).");
  if (!(input.montoTotOperacion > 0)) e.push("El monto total de la operación debe ser mayor a cero.");
  if (input.impuestos.length === 0) e.push("Agrega al menos un impuesto retenido.");
  for (const [i, imp] of input.impuestos.entries()) {
    if (!["001", "002", "003"].includes(imp.impuestoRet)) e.push(`Impuesto ${i + 1}: tipo inválido.`);
    if (!(imp.montoRet > 0)) e.push(`Impuesto ${i + 1}: el monto retenido debe ser mayor a cero.`);
    if (!imp.tipoPagoRet) e.push(`Impuesto ${i + 1}: indica el tipo de pago.`);
  }
  return e;
}

/** Emite un CFDI de Retenciones 2.0: valida, sella con el CSD y timbra en modo
 *  DEMO (el timbrado real ante el PAC de retenciones queda pendiente). */
export async function emitirRetencion(input: RetencionInput, emisor: Emisor): Promise<Retencion> {
  const errores = validar(emisor, input);
  if (errores.length) throw new ErrorRetencion(errores);

  const folioInt = await siguienteFolioRetencion(emisor.id);
  const ret: Retencion = {
    ...input,
    id: crypto.randomUUID(),
    folioInt,
    fecha: fechaRetencion(),
    emisorRfc: emisor.rfc,
    emisorNombre: emisor.nombre,
    montoTotRet: calcularMontoTotRet(input.impuestos),
    estado: "sellada",
    demo: true,
    creadoEl: new Date().toISOString(),
  };

  const xmlPath = idEmitido("retencion", ret.id);
  try {
    const tfd = timbreDemo();
    const sellado = sellarRetencion(emisor, ret, tfd);
    ret.cadenaOriginal = sellado.cadenaOriginal;
    ret.selloCFD = sellado.sello;
    ret.noCertificado = sellado.noCertificado;
    ret.uuid = tfd.uuid;
    ret.fechaTimbrado = tfd.fechaTimbrado;
    ret.estado = "timbrada";
    await guardarArchivo(xmlPath, "emitido", "application/xml", `${ret.id}.xml`, Buffer.from(sellado.xml, "utf8"), emisor.id);
  } catch (e) {
    ret.estado = "error";
    ret.errorMsg = e instanceof Error ? e.message : "Error al sellar la retención";
  }
  ret.xmlPath = xmlPath;

  await guardarRetencion(ret);
  return ret;
}
