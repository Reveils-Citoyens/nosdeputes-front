import { NextResponse } from "next/server";
import { getTempsForts } from "@/data/tempsForts/getTempsForts";

export const dynamic = "force-dynamic";

/**
 * Timeline des temps forts rejouée par la hero de l'accueil : 5 dernières
 * séances plénières, citations et scrutins choisis (data/tempsForts).
 * Calculée au plus une fois par heure ; une panne répond 503 sans être mise
 * en cache.
 */
export async function GET() {
  try {
    const timeline = await getTempsForts();
    if (!timeline) {
      return NextResponse.json({ erreur: "Aucun temps fort exploitable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json(timeline, {
      headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
    });
  } catch (erreur) {
    console.error("[api/hero/temps-forts]", erreur);
    return NextResponse.json({ erreur: "Sources indisponibles" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
