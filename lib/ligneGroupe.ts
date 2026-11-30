/**
 * Ligne d'un groupe politique lors d'un scrutin : la position suivie par au
 * moins deux tiers de ses votants. Un groupe sous ce seuil est « partagé » :
 * s'en écarter n'est pas une dissidence.
 *
 * Même règle que la statistique de dissidence (`SEUIL_LIGNE_GROUPE`,
 * statistiques_activite.py), le filtre « Contre son groupe » de l'onglet Votes
 * et le détail des votes par groupe. Module sans dépendance serveur : il est
 * importé par des composants client.
 */
export const SEUIL_LIGNE_GROUPE = 2 / 3;

export type PositionExprimee = "pour" | "contre" | "abstention";

/**
 * Ligne du groupe d'après le nombre de ses votants pour, contre et abstention,
 * ou `null` si le groupe est partagé.
 */
export function ligneDuGroupe(comptes: Record<PositionExprimee, number>): PositionExprimee | null {
  const total = comptes.pour + comptes.contre + comptes.abstention;
  if (!total) return null;
  const [position, nombre] = (Object.entries(comptes) as [PositionExprimee, number][]).reduce((a, b) =>
    b[1] > a[1] ? b : a
  );
  return nombre / total >= SEUIL_LIGNE_GROUPE ? position : null;
}
