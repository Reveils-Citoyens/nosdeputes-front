import { unstable_cache } from "next/cache";
import { getFluxRecherche, normaliserRequete } from "@/data/flux/fluxRecherche";
import { rendreRss, reponseRss } from "@/lib/rss";
import { rechercheAssezLongue } from "@/lib/synonymesRecherche";

/**
 * Flux RSS d'une recherche : /recherche/rss.xml?q=intelligence%20artificielle.
 *
 * Une heure de cache par requête (en minuscules, espaces réduits : « IA » et
 * « ia » partagent le même) : un lecteur RSS interroge toutes les 15 à 60
 * minutes, et chaque génération lance quatre recherches. C'est le texte du
 * flux qui est mis en cache, pas ses données (les dates n'y survivraient pas).
 * Une panne répond 500, jamais par un flux vide mis en cache.
 */
const fluxEnCache = unstable_cache(
  async (cle: string) => rendreRss(await getFluxRecherche(cle)),
  ["flux-recherche-v2"],
  { revalidate: 3600 }
);

export async function GET(request: Request) {
  const q = normaliserRequete(new URL(request.url).searchParams.get("q") ?? "");
  if (!rechercheAssezLongue(q) || q.length > 200) {
    return new Response("Requête trop courte ou trop longue : 5 caractères au moins, ou un sigle (PLF, IA…).", {
      status: 400,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  try {
    return reponseRss(await fluxEnCache(q.toLocaleLowerCase("fr-FR")));
  } catch (erreur) {
    console.error("[rss recherche]", q, erreur);
    return new Response("Flux momentanément indisponible.", {
      status: 500,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
}
