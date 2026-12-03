import { describe, expect, it } from "vitest";
import { assembler, dossierPrincipal, type SeanceLue } from "./assemblage";
import { construireHemicycle } from "./selection";
import { pointsReaction } from "./didascalies";
import { NB_SIEGES } from "@/components/home/hero/geometrie";

const hemicycle = construireHemicycle(
  [
    { uid: "PA1", prenom: "Anne", nom: "Un", groupeUid: "PO-SOC", placeHemicycle: "10" },
    { uid: "PA2", prenom: "Bruno", nom: "Deux", groupeUid: "PO-RN", placeHemicycle: "600" },
  ],
  [
    { uid: "PO-SOC", abrev: "SOC", libelle: "Socialistes" },
    { uid: "PO-RN", abrev: "RN", libelle: "RN" },
  ]
);

const citation = (acteurUid: string, ordre: number, points = 1) => ({
  acteurUid,
  ordre,
  texte: `Citation ${ordre} assez longue pour passer le filtre.`,
  reaction: { ...pointsReaction("Applaudissements sur les bancs du groupe SOC."), points },
  dossierRefUid: null,
});

const seance: SeanceLue = {
  uid: "RU1",
  debut: "2026-11-26T14:00:00.000Z",
  crUid: "CR1",
  dossierPrincipal: "DL1",
  candidats: [citation("PA1", 5), citation("PA2", 9), citation("PA1", 12)],
  scrutins: [
    { uid: "VT1", numero: "101", titre: "l'ensemble de la proposition de loi (première lecture).", codeTypeVote: "SPO", pour: 1, contre: 1, abstentions: 0, nonVotants: 0, nombreVotants: 2, adopte: false, dossierRefUid: null, type: "serre" },
  ],
};

const positions = new Map([["VT1", "0" + "3".repeat(NB_SIEGES - 2) + "1"]]);

const t = assembler({
  hemicycle,
  seances: [seance],
  titres: new Map([["DL1", "Proposition de loi visant à protéger les forêts"]]),
  positions,
  couleur: () => "#000000",
  genereLe: "2026-12-03T00:00:00.000Z",
});

describe("assembler", () => {
  it("entrelace deux citations puis un vote", () => {
    expect(t.etapes.map((e) => e.type)).toEqual(["seance", "citation", "citation", "scrutin", "citation"]);
  });

  it("relie chaque citation à son passage dans le débat", () => {
    expect(t.citations[0].url).toBe("/17/dossier/DL1/debat/CR1#p-5");
    expect(t.citations[0].orateur).toMatchObject({ nom: "Anne Un", initiales: "AU", groupe: 0 });
  });

  it("un scrutin sans dossier pointe vers l'Assemblée", () => {
    expect(t.scrutins[0].url).toBe("https://www.assemblee-nationale.fr/dyn/17/scrutins/101");
    expect(t.scrutins[0].titre).toBe("L'ensemble de la proposition de loi");
  });

  it("compte comme non-votants les sièges vides occupés, pas les sièges vacants", () => {
    // 2 députés, 575 sièges vacants : les deux ont voté.
    expect(t.scrutins[0].nonVotants).toBe(0);
  });

  it("donne une pastille au dossier de la séance", () => {
    expect(t.dossiers).toHaveLength(1);
    expect(t.dossiers[0]).toMatchObject({ uid: "DL1", court: "Protéger les forêts", icone: "nature", url: "/17/dossier/DL1" });
    expect(t.seances[0].dossier).toBe(0);
  });
});

describe("dossierPrincipal", () => {
  it("prend le dossier le plus cité par les passages, sinon l'ordre du jour", () => {
    expect(dossierPrincipal([{ dossierRefUid: "A" }, { dossierRefUid: "B" }, { dossierRefUid: "B" }], [])).toBe("B");
    expect(dossierPrincipal([], [{ dossierRef: "C" }])).toBe("C");
  });
});
