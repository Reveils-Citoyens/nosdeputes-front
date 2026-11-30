/**
 * Familles de dossiers de la page /dossiers, par code de procédure de
 * l'Assemblée. Les travaux de contrôle (commissions d'enquête, missions
 * d'information) ont en plus leur propre liste, tirée de leurs réunions
 * (data/mongo/controleAN) : la plupart n'ont pas de dossier.
 */
export const FAMILLES_DOSSIERS: Record<string, string[]> = {
  // Projets et propositions de loi : ordinaires, organiques, constitutionnelles,
  // de finances, de financement de la sécurité sociale, de ratification…
  loi: ["1", "2", "3", "4", "5", "6", "7", "21", "23", "33"],
  resolution: ["8", "22"],
  controle: ["9", "10", "19"],
};

/** Codes de procédure d'une famille, ou `undefined` pour une famille inconnue. */
export function codesDeFamille(famille: string | null | undefined): string[] | undefined {
  return famille ? FAMILLES_DOSSIERS[famille] : undefined;
}
