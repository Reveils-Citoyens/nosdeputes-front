import couleursGroupes from "@/config/couleursGroupes.json";
import fixture from "@/data/fixtures/heroTempsForts.json";
import type { GroupeHemicycle, TempsForts } from "./types";

const COULEURS = couleursGroupes as Record<string, string>;
const COULEUR_INCONNUE = "#9AA0A6";

export function couleurGroupe(uid: string): string {
  return COULEURS[uid] ?? COULEUR_INCONNUE;
}

/** Timeline de démonstration (étape 1) : données de la maquette, couleurs du site. */
export function tempsFortsDeFixture(): TempsForts {
  const { _note: _ignore, ...brut } = fixture;
  return {
    ...(brut as unknown as Omit<TempsForts, "groupes" | "occupants" | "groupeParSiege">),
    // Noms fictifs absents de la fixture : le survol affiche le groupe seul.
    occupants: [],
    groupeParSiege: [],
    groupes: brut.groupes.map(
      (g): GroupeHemicycle => ({ ...g, couleur: couleurGroupe(g.uid) })
    ),
  };
}
