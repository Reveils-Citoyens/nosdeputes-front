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
