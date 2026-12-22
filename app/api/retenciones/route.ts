import { ok, failMany } from "@/lib/api-helpers";
import { requireCtx, authFail } from "@/lib/auth";
import { listarRetenciones } from "@/lib/repos";
import { emitirRetencion, ErrorRetencion } from "@/lib/emision-retencion";
import type { RetencionInput } from "@/lib/sat/retenciones";

export async function GET() {
  try {
    const ctx = await requireCtx(["admin", "supervisor", "auxiliar"]);
    const empresaIds = ctx.empresaActiva ? [ctx.empresaActiva.id] : [];
    return ok(await listarRetenciones(empresaIds));
  } catch (e) {
    return authFail(e);
  }
}

// Emite un CFDI de Retenciones 2.0 (sellado con el CSD; timbrado DEMO).
export async function POST(req: Request) {
  try {
    const ctx = await requireCtx(["admin", "supervisor"]);
    if (!ctx.empresaActiva) return failMany(["Selecciona una empresa en «Trabajando en»."]);
    const body = (await req.json()) as RetencionInput;
    const ret = await emitirRetencion({ ...body, emisorId: ctx.empresaActiva.id }, ctx.empresaActiva);
    return ok(ret);
  } catch (e) {
    if (e instanceof ErrorRetencion) return failMany(e.errores);
    return authFail(e);
  }
}
