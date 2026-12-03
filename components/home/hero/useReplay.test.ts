import { describe, expect, it } from "vitest";
import { demarrage, RYTHME } from "./useReplay";
import { tempsFortsDeFixture } from "./donnees";
import type { TempsForts } from "./types";

describe("demarrage", () => {
  it("ouvre la hero en pleine action : deux citations à l'écran", () => {
    const d = tempsFortsDeFixture();
    const { etat, prochaine, viesRestantes } = demarrage(d);
    const bulles = etat.emplacements.filter(Boolean);
    expect(bulles).toHaveLength(2);
    expect(bulles.every((b) => b!.phase === "in")).toBe(true);
    // La plus ancienne partira avant l'autre.
    expect(viesRestantes).toEqual([RYTHME.vieBulle - RYTHME.citation, RYTHME.vieBulle]);
    // La suite reprend juste après la deuxième citation.
    expect(d.etapes[prochaine - 1]).toMatchObject({ type: "citation" });
  });

  it("commence sur le vote si la première séance s'ouvre sur un scrutin", () => {
    const d = tempsFortsDeFixture();
    const avecVote: TempsForts = {
      ...d,
      etapes: [{ type: "seance", seance: 0 }, { type: "scrutin", scrutin: 0, seance: 0 }, ...d.etapes],
    };
    const { etat } = demarrage(avecVote);
    expect(etat.vote).toMatchObject({ scrutin: 0, phase: "in" });
  });

  it("est déterministe (rendu serveur = rendu client)", () => {
    const d = tempsFortsDeFixture();
    expect(demarrage(d)).toEqual(demarrage(d));
  });
});
