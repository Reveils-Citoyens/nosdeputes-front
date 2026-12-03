"use client";
import * as React from "react";
import type { EmplacementBulle, EtatReplay } from "./etat";
import type { TempsForts } from "./types";

/** Rythme de la maquette, en ms à allure 1. */
export const RYTHME = {
  seance: 300,
  citation: 2600,
  vieBulle: 5000,
  sortieBulle: 450,
  scrutin: 5200,
  liberationVote: 4300,
  finVote: 5100,
  entree: 40,
  derive: 2400,
  ondeDebut: 700,
  ondeDuree: 1400,
  ondeFin: 2200,
} as const;

/**
 * État de départ : la hero s'ouvre en pleine action. On rejoue d'un coup les
 * premières étapes jusqu'à deux citations à l'écran (ou un vote), comme si le
 * replay tournait déjà. Pur et déterministe : rendu identique serveur / client.
 */
export function demarrage(d: TempsForts): { etat: EtatReplay; prochaine: number; viesRestantes: number[] } {
  const etat: EtatReplay = {
    seance: 0,
    dossier: d.seances[0]?.dossier ?? null,
    emplacements: [null, null],
    vote: null,
    onde: null,
  };
  const viesRestantes: number[] = [];
  let i = 0;
  let bulles = 0;
  while (i < d.etapes.length && bulles < 2) {
    const e = d.etapes[i];
    if (e.type === "seance") {
      etat.seance = e.seance;
      etat.dossier = d.seances[e.seance]?.dossier ?? etat.dossier;
    } else if (e.type === "citation") {
      bulles++;
      const id = bulles;
      etat.emplacements[id % 2] = { id, citation: e.citation, seance: e.seance, phase: "in" };
      etat.dossier = d.citations[e.citation].dossier ?? etat.dossier;
    } else {
      if (bulles > 0) break; // le vote viendra à son tour
      etat.vote = { id: 1, scrutin: e.scrutin, seance: e.seance, phase: "in" };
      etat.dossier = d.scrutins[e.scrutin].dossier ?? etat.dossier;
      i++;
      bulles = 2;
      break;
    }
    i++;
  }
  // La première bulle est à l'écran depuis une citation déjà.
  if (bulles === 2 && !etat.vote) viesRestantes.push(RYTHME.vieBulle - RYTHME.citation, RYTHME.vieBulle);
  else if (bulles === 1) viesRestantes.push(RYTHME.vieBulle);
  return { etat, prochaine: i, viesRestantes };
}

type Options = {
  /** Faux sur mobile ou onglet caché : rien ne tourne. */
  actif: boolean;
  /** Recherche ouverte : le replay se met en pause. */
  sourdine: boolean;
  reduit: boolean;
  reactions: boolean;
};

export function useReplay(d: TempsForts, { actif, sourdine, reduit, reactions }: Options) {
  const depart = React.useMemo(() => demarrage(d), [d]);
  const [etat, setEtat] = React.useState<EtatReplay>(depart.etat);
  const [derive, setDerive] = React.useState(0);

  // Le moteur vit dans une ref : ses minuteries ne doivent pas re-rendre.
  const moteur = React.useRef({
    prochaine: depart.prochaine,
    bid: 2,
    principal: null as ReturnType<typeof setTimeout> | null,
    minuteries: new Set<ReturnType<typeof setTimeout>>(),
    demarre: false,
  });
  const options = React.useRef({ actif, sourdine, reduit, reactions });
  options.current = { actif, sourdine, reduit, reactions };

  const allure = () => (options.current.reduit ? 0.5 : 1);
  const enMarche = () => options.current.actif && !options.current.sourdine;

  const plusTard = React.useCallback((fn: () => void, ms: number) => {
    const m = moteur.current;
    const id = setTimeout(() => {
      m.minuteries.delete(id);
      fn();
    }, ms);
    m.minuteries.add(id);
  }, []);

  const changerBulle = React.useCallback((k: 0 | 1, id: number, phase: EmplacementBulle["phase"] | null) => {
    setEtat((s) => {
      const e = s.emplacements[k];
      if (!e || e.id !== id) return s;
      const emplacements: EtatReplay["emplacements"] = [...s.emplacements];
      emplacements[k] = phase ? { ...e, phase } : null;
      return { ...s, emplacements };
    });
  }, []);

  const programmerVie = React.useCallback(
    (k: 0 | 1, id: number, vie: number) => {
      plusTard(() => changerBulle(k, id, "out"), vie);
      plusTard(() => changerBulle(k, id, null), vie + RYTHME.sortieBulle);
    },
    [plusTard, changerBulle]
  );

  const etape = React.useCallback(() => {
    const m = moteur.current;
    if (m.principal) clearTimeout(m.principal);
    m.principal = null;
    if (!enMarche() || d.etapes.length === 0) return;
    const e = d.etapes[m.prochaine % d.etapes.length];
    m.prochaine++;
    const a = allure();

    if (e.type === "seance") {
      setEtat((s) => ({ ...s, seance: e.seance, dossier: d.seances[e.seance]?.dossier ?? s.dossier }));
      m.principal = setTimeout(etape, RYTHME.seance / a);
      return;
    }

    if (e.type === "citation") {
      const id = ++m.bid;
      const k = (id % 2) as 0 | 1;
      const c = d.citations[e.citation];
      setEtat((s) => {
        const emplacements: EtatReplay["emplacements"] = [...s.emplacements];
        emplacements[k] = { id, citation: e.citation, seance: e.seance, phase: "pre" };
        return { ...s, emplacements, dossier: c.dossier ?? s.dossier };
      });
      plusTard(() => changerBulle(k, id, "in"), RYTHME.entree);
      programmerVie(k, id, RYTHME.vieBulle / a);
      if (c.groupeReaction !== null && options.current.reactions && !options.current.reduit) {
        const t0 = RYTHME.ondeDebut / a;
        const onde = { id, groupe: c.groupeReaction, depuis: c.orateur.siege };
        plusTard(() => setEtat((s) => ({ ...s, onde: { ...onde, active: true } })), t0);
        plusTard(() => setEtat((s) => (s.onde?.id === id ? { ...s, onde: { ...s.onde, active: false } } : s)), t0 + RYTHME.ondeDuree);
        plusTard(() => setEtat((s) => (s.onde?.id === id ? { ...s, onde: null } : s)), t0 + RYTHME.ondeFin);
      }
      m.principal = setTimeout(etape, RYTHME.citation / a);
      return;
    }

    const id = ++m.bid;
    const v = d.scrutins[e.scrutin];
    setEtat((s) => ({
      ...s,
      emplacements: s.emplacements.map((x) => (x ? { ...x, phase: "out" } : x)) as EtatReplay["emplacements"],
      vote: { id, scrutin: e.scrutin, seance: e.seance, phase: "pre" },
      onde: null,
      dossier: v.dossier ?? s.dossier,
    }));
    const changerVote = (phase: "in" | "release" | null) =>
      setEtat((s) => (s.vote?.id === id ? { ...s, vote: phase ? { ...s.vote, phase } : null } : s));
    plusTard(() => changerVote("in"), RYTHME.entree);
    plusTard(() => changerVote("release"), RYTHME.liberationVote / a);
    plusTard(() => changerVote(null), RYTHME.finVote / a);
    m.principal = setTimeout(etape, RYTHME.scrutin / a);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, plusTard, changerBulle, programmerVie]);

  // Premier passage : on programme la fin des bulles de départ et la suite.
  React.useEffect(() => {
    const m = moteur.current;
    if (!actif || m.demarre) return;
    m.demarre = true;
    depart.viesRestantes.forEach((vie, n) => {
      const e = depart.etat.emplacements.find((x) => x?.id === n + 1);
      if (e) programmerVie((e.id % 2) as 0 | 1, e.id, vie / allure());
    });
    if (depart.etat.vote) {
      const id = depart.etat.vote.id;
      plusTard(() => setEtat((s) => (s.vote?.id === id ? { ...s, vote: { ...s.vote, phase: "release" } } : s)), RYTHME.liberationVote / allure());
      plusTard(() => setEtat((s) => (s.vote?.id === id ? { ...s, vote: null } : s)), RYTHME.finVote / allure());
    }
    m.principal = setTimeout(etape, (depart.etat.vote ? RYTHME.scrutin : RYTHME.citation) / allure());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actif]);

  // Pause (recherche, onglet caché) et reprise.
  React.useEffect(() => {
    const m = moteur.current;
    if (!m.demarre) return;
    if (!actif || sourdine) {
      if (m.principal) clearTimeout(m.principal);
      m.principal = null;
    } else if (!m.principal) {
      etape();
    }
  }, [actif, sourdine, etape]);

  // Dérive des pastilles.
  React.useEffect(() => {
    if (!actif || sourdine || reduit) return;
    const t = setInterval(() => setDerive((n) => n + 1), RYTHME.derive);
    return () => clearInterval(t);
  }, [actif, sourdine, reduit]);

  // Nettoyage final.
  React.useEffect(() => {
    const m = moteur.current;
    return () => {
      if (m.principal) clearTimeout(m.principal);
      m.minuteries.forEach(clearTimeout);
      m.minuteries.clear();
      // En mode strict, React démonte puis remonte : on reprogrammera.
      m.principal = null;
      m.demarre = false;
    };
  }, []);

  return { etat, derive };
}
