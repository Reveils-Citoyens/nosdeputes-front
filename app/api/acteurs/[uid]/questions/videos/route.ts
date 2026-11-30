import { NextResponse } from "next/server";
import { getVideosDesQuestions } from "@/data/videosQuestions";

/**
 * Vidéos des questions orales d'un député, pour la page de questions affichée :
 * ?uids=QANR5L17QG1,QANR5L17QOSD2… → { [uid]: { video, seconde, dateSeance } }.
 * Lue après la liste, pour ne pas la retarder.
 */
export async function GET(request: Request, { params }: { params: Promise<{ uid: string }> }) {
  const { uid } = await params;
  if (!/^PA\d+$/.test(uid)) return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  const uids = (new URL(request.url).searchParams.get("uids") ?? "").split(",").filter(Boolean);
  try {
    const videos = await getVideosDesQuestions(uids, uid);
    return NextResponse.json(videos, { headers: { "Cache-Control": "public, s-maxage=3600" } });
  } catch (erreur) {
    console.warn("Vidéos des questions indisponibles", uid, erreur);
    return NextResponse.json({}, { status: 200 });
  }
}
