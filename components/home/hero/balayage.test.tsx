// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HemicycleSvg, { COULEURS_VOTE } from "./HemicycleSvg";
import { genererSieges, siegesEcran } from "./geometrie";
import type { EtatPoints } from "./etat";
import type { GroupeHemicycle } from "./types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const groupes = [
  { uid: "A", abrev: "A", libelle: "A", couleur: "#111111", sieges: 300 },
  { uid: "B", abrev: "B", libelle: "B", couleur: "#222222", sieges: 277 },
] as GroupeHemicycle[];
const sieges = genererSieges(groupes.map((g) => g.sieges));
const ecran = siegesEcran(sieges);
const REPOS: EtatPoints = { mode: "repos", parlants: [], onde: null, liberation: false };
const VOTE: EtatPoints = { mode: "vote", positions: "0".repeat(sieges.length) };
const BALAYAGE = 2000;

let racine: Root;
let conteneur: HTMLDivElement;
const rendre = (etat: EtatPoints) =>
  act(() =>
    racine.render(
      <HemicycleSvg sieges={sieges} ecran={ecran} groupes={groupes} etat={etat} onSurvol={() => {}} balayage={BALAYAGE} cascade={0.45} reduit={false} />
    )
  );
const enVote = () => [...conteneur.querySelectorAll("circle")].filter((c) => c.getAttribute("fill") === COULEURS_VOTE[0]).length;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  conteneur = document.createElement("div");
  document.body.append(conteneur);
  racine = createRoot(conteneur);
});
afterEach(() => {
  act(() => racine.unmount());
  conteneur.remove();
  vi.useRealTimers();
});

describe("balayage d'un vote", () => {
  it("bascule les sièges un à un au fil du balayage, sans transition CSS", () => {
    rendre(REPOS);
    rendre(VOTE);
    // Avant la première image : rien n'a basculé, malgré l'état final écrit par React.
    expect(enVote()).toBe(0);
    const etapes: number[] = [];
    for (let t = 0; t <= BALAYAGE + 100; t += 250) {
      act(() => vi.advanceTimersByTime(250));
      etapes.push(enVote());
    }
    // Progression monotone, partielle à mi-parcours, complète à la fin.
    expect(etapes).toEqual([...etapes].sort((a, b) => a - b));
    expect(etapes[3]).toBeGreaterThan(0);
    expect(etapes[3]).toBeLessThan(sieges.length);
    expect(etapes.at(-1)).toBe(sieges.length);
    // Aucun siège n'attend via transition-delay.
    expect(conteneur.querySelector("circle[style*='transition-delay']")).toBeNull();
  });

  it("un nouvel état en plein balayage reprend chaque siège là où il en est", () => {
    rendre(REPOS);
    rendre(VOTE);
    act(() => vi.advanceTimersByTime(BALAYAGE / 2));
    expect(enVote()).toBeGreaterThan(0);
    rendre({ mode: "sourdine" });
    // La sourdine s'applique partout d'un coup, y compris aux sièges pas encore basculés.
    const fills = new Set([...conteneur.querySelectorAll("circle")].map((c) => c.getAttribute("fill")));
    expect([...fills]).toEqual(["#E4E4E7"]);
    act(() => vi.advanceTimersByTime(BALAYAGE));
    expect(new Set([...conteneur.querySelectorAll("circle")].map((c) => c.getAttribute("fill")))).toEqual(fills);
  });
});
