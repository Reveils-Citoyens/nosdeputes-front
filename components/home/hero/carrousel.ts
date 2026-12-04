"use client";
import * as React from "react";
import type { TempsForts } from "./types";

/**
 * Carrousel des temps forts : un seul événement à l'écran, une citation ou un
 * vote. Il avance seul, ou aux flèches.
 */

export type Evenement =
  | { type: "citation"; index: number; seance: number }
  | { type: "scrutin"; index: number; seance: number };

export function evenements(d: TempsForts): Evenement[] {
  return d.etapes.flatMap((e): Evenement[] => {
    if (e.type === "citation") return [{ type: "citation", index: e.citation, seance: e.seance }];
    if (e.type === "scrutin") return [{ type: "scrutin", index: e.scrutin, seance: e.seance }];
    return [];
  });
}

/** Temps de lecture : une citation se lit (2,5 s + 35 ms par caractère, de 4,5 à 8 s), un vote se regarde balayer. */
export function duree(d: TempsForts, e: Evenement, reduit: boolean): number {
  const base =
    e.type === "citation"
      ? Math.min(8000, Math.max(4500, 2500 + 35 * d.citations[e.index].texte.length))
      : 5500;
  // Mouvement réduit : rythme divisé par deux.
  return reduit ? base * 2 : base;
}

type Options = {
  /** Faux sur mobile ou onglet caché. */
  actif: boolean;
  /** Recherche ouverte, survol ou focus de la carte : pas d'avance automatique. */
  pause: boolean;
  reduit: boolean;
};

export type Carrousel = {
  evenements: Evenement[];
  index: number;
  /** 1 : vers l'avant (le nouveau entre par la droite) ; -1 : vers l'arrière. */
  sens: 1 | -1;
  /** Vrai après une action de l'utilisateur : la carte s'annonce aux lecteurs d'écran. */
  manuel: boolean;
  suivant: () => void;
  precedent: () => void;
};

export function useCarrousel(d: TempsForts, { actif, pause, reduit }: Options): Carrousel {
  const liste = React.useMemo(() => evenements(d), [d]);
  const [etat, setEtat] = React.useState({ index: 0, sens: 1 as 1 | -1, manuel: false });
  const n = liste.length;

  const aller = React.useCallback(
    (pas: 1 | -1, manuel: boolean) =>
      setEtat((s) => ({ index: (s.index + pas + n) % Math.max(1, n), sens: pas, manuel })),
    [n]
  );

  // Avance automatique. Le minuteur repart à chaque changement d'événement :
  // après un clic, l'événement choisi a droit à sa durée entière.
  React.useEffect(() => {
    if (!actif || pause || n < 2) return;
    const t = setTimeout(() => aller(1, false), duree(d, liste[etat.index], reduit));
    return () => clearTimeout(t);
  }, [actif, pause, reduit, etat.index, n, d, liste, aller]);

  return {
    evenements: liste,
    index: Math.min(etat.index, Math.max(0, n - 1)),
    sens: etat.sens,
    manuel: etat.manuel,
    suivant: React.useCallback(() => aller(1, true), [aller]),
    precedent: React.useCallback(() => aller(-1, true), [aller]),
  };
}
