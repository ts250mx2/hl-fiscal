import { fail } from "@/lib/api-helpers";
import { requireCtx, requireEmpresa, authFail } from "@/lib/auth";
import { getRetencion } from "@/lib/repos";
import { leerXml, idEmitido } from "@/lib/archivos";

type Params = { params: Promise<{ id: string }> };

// Descarga el XML del CFDI de retenciones.
export async function GET(_req: Request, { params }: Params) {
  try {
    const ctx = await requireCtx();
    const { id } = await params;
    const ret = await getRetencion(id);
    if (!ret) return fail("Retención no encontrada", 404);
    await requireEmpresa(ctx, ret.emisorId);
    const xml = await leerXml(idEmitido("retencion", ret.id), ret.xmlPath);
    if (!xml) return fail("El XML de esta retención no está disponible.", 404);
    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="Retencion-${ret.emisorRfc}-${ret.folioInt}.xml"`,
      },
    });
  } catch (e) {
    return authFail(e);
  }
}
