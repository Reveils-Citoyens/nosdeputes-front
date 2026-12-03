import { describe, expect, it } from "vitest";
import { exemplesRecherche, siegeActeur } from "./recherche";
import { genererSieges } from "./geometrie";
import { tempsFortsDeFixture } from "./donnees";

const d = tempsFortsDeFixture();
const sieges = genererSieges(d.groupes.map((g) => g.sieges));
const SOC = d.groupes.findIndex((g) => g.abrev === "SOC");

describe("siegeActeur", () => {
  it("prend le siège associé au numéro AN quand le serveur l'a fourni", () => {
    const avecPlacement = { ...d, placement: { "412": 42 } };
    expect(siegeActeur(avecPlacement, sieges, { uid: "PA1", groupeParlementaireUid: null, placeHemicycle: "412" })).toBe(42);
  });

  it("à défaut, choisit un siège stable dans le bloc du groupe", () => {
    const a = { uid: "PA720000", groupeParlementaireUid: d.groupes[SOC].uid, placeHemicycle: null };
    const s = siegeActeur(d, sieges, a);
    expect(s).not.toBeNull();
    expect(sieges[s!].g).toBe(SOC);
    expect(siegeActeur(d, sieges, a)).toBe(s);
  });

  it("n'allume rien pour un député hors de l'hémicycle", () => {
    expect(siegeActeur(d, sieges, { uid: "PA1", groupeParlementaireUid: "PO000", placeHemicycle: null })).toBeNull();
  });
});

describe("exemplesRecherche", () => {
  it("alterne député, code postal et dossier, tirés de la timeline", () => {
    const ex = exemplesRecherche(d);
    expect(ex.slice(0, 3).map((e) => e[0])).toEqual(["Un député :", "Un code postal :", "Un dossier :"]);
    expect(d.citations.some((c) => c.orateur.nom === ex[0][1])).toBe(true);
    expect(d.dossiers.some((x) => x.court.toLowerCase() === ex[2][1])).toBe(true);
  });
});
