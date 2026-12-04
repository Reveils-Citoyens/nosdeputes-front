/** Ce que les 577 points doivent afficher (voir HemicycleSvg). */
export type EtatPoints =
  | { mode: "repos"; parlants: number[]; onde: { groupe: number; ancre: number } | null; liberation: boolean }
  | { mode: "vote"; positions: string }
  | { mode: "sourdine" };
