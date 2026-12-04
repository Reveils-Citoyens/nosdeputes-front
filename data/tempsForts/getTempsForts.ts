import { unstable_cache } from "next/cache";
import { NB_SIEGES } from "@/components/home/hero/geometrie";
import { couleurGroupe } from "@/components/home/hero/donnees";
import type { TempsForts } from "@/components/home/hero/types";
import { assembler, dossierPrincipal, NB_SEANCES, seanceUtile, type SeanceLue } from "./assemblage";
import { candidatsSeance, construireHemicycle, positionsParSiege, selectionnerScrutins } from "./selection";
import {
  dernieresSeances,
  deputesEnExercice,
  paragraphesSeance,
  scrutinsDesSeances,
  titresDossiers,
  votesNominatifs,
} from "./sources";

/** Séances examinées pour en garder 5 qui apportent au moins un temps fort. */
const SEANCES_EXAMINEES = 10;

/**
 * Temps forts des 5 dernières séances plénières : citations les plus
 * applaudies ou chahutées, scrutins solennels, serrés ou très suivis.
 * `null` si rien d'exploitable (la hero se rabat alors sur sa fixture).
 */
export async function construireTempsForts(maintenant = new Date()): Promise<TempsForts | null> {
  const [{ deputes, groupes }, sources] = await Promise.all([
    deputesEnExercice(),
    dernieresSeances(SEANCES_EXAMINEES, maintenant),
  ]);
  const hemicycle = construireHemicycle(deputes, groupes);
  const estDepute = (uid: string) => hemicycle.parUid.has(uid);
  const examinees = sources.slice(0, SEANCES_EXAMINEES);
  const scrutinsParSeance = await scrutinsDesSeances(examinees);

  const lues: SeanceLue[] = [];
  const positions = new Map<string, string>();
  for (const s of examinees) {
    if (lues.length >= NB_SEANCES) break;
    let paragraphes: Awaited<ReturnType<typeof paragraphesSeance>> = [];
    try {
      if (s.crUid) paragraphes = await paragraphesSeance(s.crUid);
    } catch (erreur) {
      console.warn("tempsForts: compte rendu illisible", s.crUid, erreur);
    }
    const principal = dossierPrincipal(paragraphes, s.pointsOdj);
    // Votes nominatifs tout de suite : un scrutin sans eux ne sera pas montré,
    // et la séance ne compte que si elle garde un temps fort.
    const choisis = selectionnerScrutins(scrutinsParSeance.get(s.uid) ?? []);
    const votes = await Promise.all(
      choisis.map(async (v) => {
        try {
          return [v.uid, positionsParSiege(await votesNominatifs(v.uid), hemicycle.parUid, NB_SIEGES)] as const;
        } catch (erreur) {
          console.warn("tempsForts: votes nominatifs illisibles", v.uid, erreur);
          return null;
        }
      })
    );
    votes.forEach((x) => x && positions.set(x[0], x[1]));
    const lue: SeanceLue = {
      uid: s.uid,
      debut: s.debut,
      crUid: s.crUid ?? "",
      dossierPrincipal: principal,
      // Sans dossier, pas de lien vers le débat : la citation est écartée.
      candidats: candidatsSeance(paragraphes, estDepute, hemicycle.groupes.length).filter((c) => c.dossierRefUid ?? principal),
      scrutins: choisis.filter((v) => positions.has(v.uid)),
    };
    if (seanceUtile(lue)) lues.push(lue);
  }
  if (!lues.length) return null;
  lues.reverse(); // rejouées de la plus ancienne à la plus récente

  const uidsDossiers = new Set<string>();
  lues.forEach((s) => {
    if (s.dossierPrincipal) uidsDossiers.add(s.dossierPrincipal);
    s.candidats.forEach((c) => c.dossierRefUid && uidsDossiers.add(c.dossierRefUid));
    s.scrutins.forEach((v) => v.dossierRefUid && uidsDossiers.add(v.dossierRefUid));
  });
  const titres = await titresDossiers([...uidsDossiers]);

  const timeline = assembler({
    hemicycle,
    seances: lues,
    titres,
    positions,
    couleur: couleurGroupe,
    genereLe: maintenant.toISOString(),
  });
  return timeline.citations.length + timeline.scrutins.length > 0 ? timeline : null;
}

/** Recalculée au plus une fois par heure. Une erreur n'est pas mise en cache. */
export const getTempsForts = unstable_cache(() => construireTempsForts(), ["hero-temps-forts-v8"], {
  revalidate: 3600,
});
