import { NextResponse } from "next/server";
import { getVideosDesQuestions } from "@/data/videosQuestions";

/**
 * Vidéos de questions orales d'auteurs divers (résultats de recherche) :
 * ?uids=QANR5L17QG1,QANR5L17QOSD2… → { [uid]: { video, seconde, dateSeance } }.
 */
export async function GET(request: Request) {
  const uids = (new URL(request.url).searchParams.get("uids") ?? "").split(",").filter(Boolean);
  try {
    const videos = await getVideosDesQuestions(uids);
    return NextResponse.json(videos, { headers: { "Cache-Control": "public, s-maxage=3600" } });
  } catch (erreur) {
    console.warn("Vidéos des questions indisponibles", erreur);
    return NextResponse.json({});
  }
}
