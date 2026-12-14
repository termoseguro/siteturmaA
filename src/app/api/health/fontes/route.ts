import { NextResponse } from "next/server";

import { getCambio } from "@/lib/fronteira/cambio";
import { getPonteInfo, PONTE_CAMERA_FALLBACK } from "@/lib/fronteira/ponte";

/** Checagem das fontes externas (câmbio e ponte). Só dados públicos. */
export async function GET() {
  const [cambio, ponte] = await Promise.all([getCambio(), getPonteInfo()]);
  return NextResponse.json({
    cambio: { fronteira: !!cambio.fronteira, bras: !!cambio.bras },
    ponte: {
      travessia: ponte.travessia,
      camera: ponte.cameraUrl === PONTE_CAMERA_FALLBACK ? "fallback" : "lida da página",
      checkedAt: ponte.checkedAt,
    },
  });
}
