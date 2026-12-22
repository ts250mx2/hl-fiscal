"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ReceiptText, Plus, Trash2, FileDown, Send } from "lucide-react";
import { api, postJson, ApiError, mxn, fechaCorta } from "@/lib/client";
import { Badge, Button, Field, Input, Modal, PageHeader, EmptyState, Select, Spinner, listContainer, listItem } from "@/components/ui";
import { useToast } from "@/components/toast";

// Catálogo c_CveRetenc (subconjunto común). Para otros supuestos usa "25" con
// descripción libre.
const CVE_RETENC = [
  { clave: "01", nombre: "Dividendos o utilidades distribuidas" },
  { clave: "02", nombre: "Pagos por intereses" },
  { clave: "03", nombre: "Enajenación de acciones" },
  { clave: "04", nombre: "Premios" },
  { clave: "05", nombre: "Fideicomiso que no realiza actividad empresarial" },
  { clave: "07", nombre: "Pagos a residentes en el extranjero" },
  { clave: "25", nombre: "Otro tipo de retenciones (indica descripción)" },
];
const IMPUESTOS = [
  { clave: "001", nombre: "ISR" },
  { clave: "002", nombre: "IVA" },
  { clave: "003", nombre: "IEPS" },
];
const TIPO_PAGO = [
  { clave: "01", nombre: "Pago definitivo" },
  { clave: "02", nombre: "Pago provisional" },
];
const MESES = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"];
const MES_NOMBRE = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

interface ImpuestoRetenido { baseRet?: number; impuestoRet: string; montoRet: number; tipoPagoRet: string }
interface Retencion {
  id: string; folioInt: number; fecha: string; ejercicio: string; mesIni: string; mesFin: string;
  nacionalidad: string; receptorRfc?: string; receptorNumRegIdTrib?: string; receptorNombre: string;
  cveRetenc: string; montoTotOperacion: number; montoTotRet: number; impuestos: ImpuestoRetenido[];
  estado: string; demo: boolean; uuid?: string; xmlPath?: string; errorMsg?: string; creadoEl: string;
}

const hoy = new Date();
const FORM_VACIO = {
  nacionalidad: "Nacional" as "Nacional" | "Extranjero",
  receptorRfc: "", receptorNumRegIdTrib: "", receptorNombre: "", receptorCurp: "", receptorDomicilioFiscal: "",
  cveRetenc: "01", descRetenc: "",
  mesIni: "01", mesFin: String(hoy.getMonth() + 1).padStart(2, "0"), ejercicio: String(hoy.getFullYear()),
  montoTotOperacion: "", montoTotGrav: "", montoTotExent: "0",
  impuestos: [{ impuestoRet: "001", baseRet: "", montoRet: "", tipoPagoRet: "01" }],
};

export default function RetencionesPage() {
  const { toast } = useToast();
  const [lista, setLista] = useState<Retencion[] | null>(null);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  const [emitiendo, setEmitiendo] = useState(false);

  const cargar = useCallback(async () => {
    setLista(await api<Retencion[]>("/api/retenciones"));
  }, []);
  useEffect(() => { cargar().catch(() => setLista([])); }, [cargar]);

  const setImp = (i: number, campo: string, valor: string) => {
    setForm((f) => ({ ...f, impuestos: f.impuestos.map((x, j) => (j === i ? { ...x, [campo]: valor } : x)) }));
  };
  const addImp = () => setForm((f) => ({ ...f, impuestos: [...f.impuestos, { impuestoRet: "002", baseRet: "", montoRet: "", tipoPagoRet: "01" }] }));
  const delImp = (i: number) => setForm((f) => ({ ...f, impuestos: f.impuestos.filter((_, j) => j !== i) }));

  const emitir = async () => {
    setEmitiendo(true);
    try {
      const payload = {
        nacionalidad: form.nacionalidad,
        receptorRfc: form.nacionalidad === "Nacional" ? form.receptorRfc.trim().toUpperCase() : undefined,
        receptorNumRegIdTrib: form.nacionalidad === "Extranjero" ? form.receptorNumRegIdTrib.trim() : undefined,
        receptorNombre: form.receptorNombre.trim(),
        receptorCurp: form.receptorCurp.trim() || undefined,
        receptorDomicilioFiscal: form.nacionalidad === "Nacional" ? form.receptorDomicilioFiscal.trim() || undefined : undefined,
        cveRetenc: form.cveRetenc,
        descRetenc: form.cveRetenc === "25" ? form.descRetenc.trim() : undefined,
        mesIni: form.mesIni, mesFin: form.mesFin, ejercicio: form.ejercicio,
        montoTotOperacion: Number(form.montoTotOperacion) || 0,
        montoTotGrav: Number(form.montoTotGrav || form.montoTotOperacion) || 0,
        montoTotExent: Number(form.montoTotExent) || 0,
        impuestos: form.impuestos.map((x) => ({
          impuestoRet: x.impuestoRet,
          baseRet: x.baseRet ? Number(x.baseRet) : undefined,
          montoRet: Number(x.montoRet) || 0,
          tipoPagoRet: x.tipoPagoRet,
        })),
      };
      const r = await postJson<Retencion>("/api/retenciones", payload);
      if (r.estado === "timbrada") toast("success", `Retención R-${r.folioInt} generada`, "XML sellado listo para descargar (timbre DEMO).");
      else toast("error", "La retención se guardó con error", r.errorMsg);
      setModal(false);
      setForm(FORM_VACIO);
      await cargar();
    } catch (e) {
      toast("error", "No se pudo emitir", e instanceof ApiError ? (e.errores?.join(" ") || e.message) : String(e));
    } finally {
      setEmitiendo(false);
    }
  };

  const totalRet = form.impuestos.reduce((s, x) => s + (Number(x.montoRet) || 0), 0);

  return (
    <div>
      <PageHeader
        title="CFDI de Retenciones e información de pagos"
        subtitle="Comprobante de retenciones 2.0 (dividendos, intereses, enajenación de acciones, pagos al extranjero…). Se sella con el CSD del emisor."
        actions={<Button onClick={() => { setForm(FORM_VACIO); setModal(true); }}><Plus className="size-4" /> Nueva retención</Button>}
      />

      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
        <b>Beta.</b> El XML se genera y se sella con tu CSD; el timbrado es <b>DEMO</b> (sin validez fiscal) mientras se
        conecta el servicio de retenciones del PAC. Ya puedes capturar, generar y descargar el XML.
      </div>

      {lista === null ? (
        <Spinner label="Cargando retenciones…" />
      ) : lista.length === 0 ? (
        <EmptyState icon={<ReceiptText className="size-7" />} title="Sin retenciones" detail="Emite tu primer CFDI de retenciones (dividendos, intereses, pagos al extranjero…)." action={<Button onClick={() => setModal(true)}><Plus className="size-4" /> Nueva retención</Button>} />
      ) : (
        <motion.div variants={listContainer} initial="hidden" animate="show" className="card divide-y divide-slate-100">
          {lista.map((r) => (
            <motion.div key={r.id} variants={listItem} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-[10px] font-extrabold text-violet-700">R-{r.folioInt}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{r.receptorNombre}</p>
                <p className="mono truncate text-xs text-ink-400">
                  {r.receptorRfc || r.receptorNumRegIdTrib || ""} · {CVE_RETENC.find((c) => c.clave === r.cveRetenc)?.nombre ?? r.cveRetenc}
                  {r.uuid ? ` · ${r.uuid.slice(0, 8)}…` : ""}
                </p>
              </div>
              <div className="hidden text-right text-xs text-ink-600 sm:block">
                <p>{MES_NOMBRE[Number(r.mesIni) - 1]}–{MES_NOMBRE[Number(r.mesFin) - 1]} {r.ejercicio}</p>
                <p className="text-[10px] text-ink-400">{fechaCorta(r.creadoEl)}</p>
              </div>
              {r.estado === "timbrada" ? <Badge color="green">Sellada</Badge> : r.estado === "error" ? <Badge color="red">Error</Badge> : <Badge color="slate">{r.estado}</Badge>}
              {r.demo && <Badge color="amber">DEMO</Badge>}
              <span className="tnum w-28 shrink-0 text-right text-sm font-extrabold">{mxn.format(r.montoTotRet)}</span>
              {r.xmlPath && r.estado === "timbrada" && (
                <a href={`/api/retenciones/${r.id}/xml`} className="rounded-lg p-1.5 text-ink-400 hover:bg-brand-50 hover:text-brand-600" title="Descargar XML"><FileDown className="size-4" /></a>
              )}
            </motion.div>
          ))}
        </motion.div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title="Nueva retención" subtitle="CFDI de Retenciones 2.0" wide>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nacionalidad del receptor">
              <Select value={form.nacionalidad} onChange={(e) => setForm({ ...form, nacionalidad: e.target.value as "Nacional" | "Extranjero" })}>
                <option value="Nacional">Nacional</option>
                <option value="Extranjero">Extranjero</option>
              </Select>
            </Field>
            <Field label="Clave de retención">
              <Select value={form.cveRetenc} onChange={(e) => setForm({ ...form, cveRetenc: e.target.value })}>
                {CVE_RETENC.map((c) => <option key={c.clave} value={c.clave}>{c.clave} · {c.nombre}</option>)}
              </Select>
            </Field>
          </div>

          {form.cveRetenc === "25" && (
            <Field label="Descripción de la retención"><Input value={form.descRetenc} onChange={(e) => setForm({ ...form, descRetenc: e.target.value })} placeholder="Describe el tipo de retención" /></Field>
          )}

          {form.nacionalidad === "Nacional" ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="RFC del receptor"><Input value={form.receptorRfc} onChange={(e) => setForm({ ...form, receptorRfc: e.target.value.toUpperCase() })} className="mono uppercase" maxLength={13} placeholder="XAXX010101000" /></Field>
              <Field label="Nombre / razón social"><Input value={form.receptorNombre} onChange={(e) => setForm({ ...form, receptorNombre: e.target.value.toUpperCase() })} /></Field>
              <Field label="CURP (opcional)"><Input value={form.receptorCurp} onChange={(e) => setForm({ ...form, receptorCurp: e.target.value.toUpperCase() })} className="mono uppercase" maxLength={18} /></Field>
              <Field label="Domicilio fiscal (CP)"><Input value={form.receptorDomicilioFiscal} onChange={(e) => setForm({ ...form, receptorDomicilioFiscal: e.target.value.replace(/\D/g, "").slice(0, 5) })} inputMode="numeric" placeholder="06600" /></Field>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Núm. de identificación fiscal"><Input value={form.receptorNumRegIdTrib} onChange={(e) => setForm({ ...form, receptorNumRegIdTrib: e.target.value })} /></Field>
              <Field label="Nombre / denominación"><Input value={form.receptorNombre} onChange={(e) => setForm({ ...form, receptorNombre: e.target.value.toUpperCase() })} /></Field>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <Field label="Mes inicial"><Select value={form.mesIni} onChange={(e) => setForm({ ...form, mesIni: e.target.value })}>{MESES.map((m, i) => <option key={m} value={m}>{MES_NOMBRE[i]}</option>)}</Select></Field>
            <Field label="Mes final"><Select value={form.mesFin} onChange={(e) => setForm({ ...form, mesFin: e.target.value })}>{MESES.map((m, i) => <option key={m} value={m}>{MES_NOMBRE[i]}</option>)}</Select></Field>
            <Field label="Ejercicio"><Input value={form.ejercicio} onChange={(e) => setForm({ ...form, ejercicio: e.target.value.replace(/\D/g, "").slice(0, 4) })} inputMode="numeric" /></Field>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Field label="Monto total operación"><Input type="number" value={form.montoTotOperacion} onChange={(e) => setForm({ ...form, montoTotOperacion: e.target.value })} className="tnum" /></Field>
            <Field label="Monto gravado"><Input type="number" value={form.montoTotGrav} onChange={(e) => setForm({ ...form, montoTotGrav: e.target.value })} className="tnum" placeholder="= total operación" /></Field>
            <Field label="Monto exento"><Input type="number" value={form.montoTotExent} onChange={(e) => setForm({ ...form, montoTotExent: e.target.value })} className="tnum" /></Field>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-bold">Impuestos retenidos</p>
              <button onClick={addImp} className="flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline"><Plus className="size-3" /> Agregar</button>
            </div>
            <div className="space-y-2">
              {form.impuestos.map((imp, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_1fr_1.2fr_auto] items-end gap-2 rounded-lg border border-slate-100 p-2">
                  <Field label="Impuesto"><Select value={imp.impuestoRet} onChange={(e) => setImp(i, "impuestoRet", e.target.value)}>{IMPUESTOS.map((x) => <option key={x.clave} value={x.clave}>{x.nombre}</option>)}</Select></Field>
                  <Field label="Base (opc.)"><Input type="number" value={imp.baseRet} onChange={(e) => setImp(i, "baseRet", e.target.value)} className="tnum" /></Field>
                  <Field label="Monto retenido"><Input type="number" value={imp.montoRet} onChange={(e) => setImp(i, "montoRet", e.target.value)} className="tnum" /></Field>
                  <Field label="Tipo de pago"><Select value={imp.tipoPagoRet} onChange={(e) => setImp(i, "tipoPagoRet", e.target.value)}>{TIPO_PAGO.map((x) => <option key={x.clave} value={x.clave}>{x.clave} · {x.nombre}</option>)}</Select></Field>
                  <button onClick={() => delImp(i)} disabled={form.impuestos.length === 1} className="mb-1.5 rounded-lg p-1.5 text-ink-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"><Trash2 className="size-4" /></button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
            <span className="text-sm font-bold">Total retenido</span>
            <span className="tnum text-lg font-extrabold text-violet-700">{mxn.format(totalRet)}</span>
          </div>
          <Button onClick={emitir} loading={emitiendo} className="w-full py-3"><Send className="size-4" /> Sellar y generar XML (DEMO)</Button>
        </div>
      </Modal>
    </div>
  );
}
