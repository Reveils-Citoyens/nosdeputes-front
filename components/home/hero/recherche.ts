import { empreinte, type Siege } from "./geometrie";
import type { TempsForts } from "./types";

type ActeurTrouve = {
  uid: string;
  groupeParlementaireUid: string | null;
  placeHemicycle: string | null;
};

/**
 * Siège à allumer pour un député trouvé par l'autocomplete : celui que le
 * serveur a associé à son numéro de siège AN ; à défaut (fixture, nouveau
 * député), un siège stable dans le bloc de son groupe. Null si son groupe
 * n'est pas dans l'hémicycle (mandat achevé).
 */
export function siegeActeur(d: TempsForts, sieges: Siege[], a: ActeurTrouve): number | null {
  if (a.placeHemicycle && d.placement[a.placeHemicycle] !== undefined) {
    return d.placement[a.placeHemicycle];
  }
  const g = d.groupes.findIndex((x) => x.uid === a.groupeParlementaireUid);
  if (g < 0) return null;
  const bloc = sieges.filter((s) => s.g === g);
  return bloc.length ? bloc[empreinte(a.uid) % bloc.length].ord : null;
}

/** Codes postaux d'exemple : grandes villes, une circonscription chacun au moins. */
const CODES_POSTAUX = ["59650", "33000", "69003"];

/**
 * Exemples animés dans la recherche, tirés de la timeline : orateurs et
 * dossiers du replay, plus des codes postaux. Alternés député, code postal,
 * dossier.
 */
export function exemplesRecherche(d: TempsForts): [string, string][] {
  const deputes = [...new Set(d.citations.map((c) => c.orateur.nom))].slice(0, 3);
  const dossiers = d.dossiers.map((x) => x.court).slice(0, 3);
  const sortie: [string, string][] = [];
  for (let i = 0; i < 3; i++) {
    if (deputes[i]) sortie.push(["Un député :", deputes[i]]);
    if (CODES_POSTAUX[i]) sortie.push(["Un code postal :", CODES_POSTAUX[i]]);
    if (dossiers[i]) sortie.push(["Un dossier :", dossiers[i].toLowerCase()]);
  }
  return sortie;
}
