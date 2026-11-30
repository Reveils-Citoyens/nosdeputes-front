import { NextResponse } from "next/server";
import { searchVote } from "@/data/searchVote";

/**
 * Votes d'un député (onglet « Votes »), paginés : notre base d'abord, l'API
 * Tricoteuses en repli. Paramètres : page, perPage, positionVote,
 * codeTypeVote (« SPS » : scrutins solennels), search, et, calculés depuis
 * notre base seulement : dissidence (« 1 » : votes contre la ligne de son
 * groupe), delegation (« oui » / « non »), commeGroupe (sigle d'un groupe :
 * votes conformes à sa ligne), ordre (« ancien » : le plus ancien d'abord).
 */
export async function GET(request: Request, { params }: { params: Promise<{ uid: string }> }) {
  const { uid } = await params;
  if (!/^PA\d+$/.test(uid)) return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  const parametres = new URL(request.url).searchParams;
  const page = Math.max(1, Number.parseInt(parametres.get("page") ?? "1", 10) || 1);
  const perPage = Math.min(50, Math.max(1, Number.parseInt(parametres.get("perPage") ?? "10", 10) || 10));
  const positionVote = parametres.get("positionVote") ?? "";
  const codeTypeVote = parametres.get("codeTypeVote") ?? "";
  const search = (parametres.get("search") ?? "").slice(0, 200);
  const dissidence = parametres.get("dissidence") === "1";
  const delegation = ["oui", "non"].includes(parametres.get("delegation") ?? "") ? parametres.get("delegation")! : "";
  const commeGroupe = (parametres.get("commeGroupe") ?? "").slice(0, 20);
  const ordre = parametres.get("ordre") === "ancien" ? "ancien" : "recent";

  try {
    const { getVotesActeurAN } = await import("@/data/mongo/votesActeurAN");
    const resultat = await getVotesActeurAN(uid, {
      page,
      perPage,
      positionVote,
      codeTypeVote,
      search,
      dissidence,
      delegation,
      commeGroupe,
      ordre,
    });
    return NextResponse.json(resultat, { headers: { "Cache-Control": "public, s-maxage=300" } });
  } catch (erreur) {
    console.warn("Votes du député : lecture en base impossible, repli sur l'API", uid, erreur);
  }
  // Ces filtres ne sont pas ceux de l'API : sans notre base, pas de liste
  // plutôt qu'une liste non filtrée présentée comme filtrée.
  if (dissidence || delegation || commeGroupe || ordre === "ancien") {
    return NextResponse.json({ error: "Votes indisponibles" }, { status: 503 });
  }
  const resultat = await searchVote({
    page,
    perPage,
    acteurRefUid: uid,
    positionVote,
    search,
    include: "scrutinRef.dossierRef",
    codeTypeVote: codeTypeVote || undefined,
  });
  if (!resultat) return NextResponse.json({ error: "Votes indisponibles" }, { status: 503 });
  return NextResponse.json(resultat);
}
