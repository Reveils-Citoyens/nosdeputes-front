/**
 * État du replay, séparé en morceaux qui ne changent pas au même rythme :
 * les 577 points ne dépendent que de `points`, recalculé seulement quand un
 * orateur, un vote ou la sourdine change.
 */

export type PhaseBulle = "pre" | "in" | "out";

export type EmplacementBulle = {
  id: number;
  citation: number;
  seance: number;
  phase: PhaseBulle;
};

export type PhaseVote = "pre" | "in" | "release";

export type VoteEnCours = { id: number; scrutin: number; seance: number; phase: PhaseVote };

export type Onde = { id: number; groupe: number; depuis: number; active: boolean };

export type EtatReplay = {
  seance: number;
  dossier: number | null;
  emplacements: [EmplacementBulle | null, EmplacementBulle | null];
  vote: VoteEnCours | null;
  onde: Onde | null;
};

/** Ce que les points doivent afficher. */
export type EtatPoints =
  | { mode: "repos"; parlants: number[]; onde: { groupe: number; ancre: number } | null; liberation: boolean }
  | { mode: "vote"; positions: string }
  | { mode: "sourdine"; surligne: number | null };
