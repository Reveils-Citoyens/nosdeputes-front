import { describe, expect, it } from "vitest";
import {
  cheminFluxRecherche,
  elementsAmendements,
  elementsDebats,
  elementsDossiers,
  elementsQuestions,
  normaliserRequete,
} from "./fluxRecherche";
import type { DebatSearchResult } from "@/data/searchInterventions";
import type { AmendementSearchResult } from "@/data/mongo/searchAmendementMongo";
import type { QuestionSearchResult } from "@/data/mongo/searchQuestion";

const debat = (x: Partial<DebatSearchResult>): DebatSearchResult => ({
  uid: "I1",
  texte: "L’intelligence artificielle transforme nos services publics.",
  orateur: "M. Untel",
  acteurRefUid: null,
  dateSeance: "2026-11-25T15:00:00.000Z",
  debatRefUid: "CRSANR5L17S2027O1N075",
  reunionRefUid: null,
  dossierRefUid: null,
  pointOdjRefUid: null,
  type: "seance",
  dossierUid: "DLR5L17N54277",
  dossierTitre: "Armes autonomes",
  dossierHref: "/17/dossier/DLR5L17N54277",
  href: "/17/dossier/DLR5L17N54277/debat/CRSANR5L17S2027O1N075#p-825",
  deputeSlug: null,
  ordreAbsoluSeance: 825,
  contexte: null,
  lienOfficiel: null,
  ...x,
});

const amendement = (x: Partial<AmendementSearchResult>): AmendementSearchResult => ({
  uid: "AM1",
  numeroLong: "CL12",
  sortAmendement: null,
  dispositif: null,
  exposeSommaire: null,
  nombreCoSignataires: 0,
  typeAuteur: null,
  dateDepot: new Date("2026-11-27T09:00:00.000Z"),
  dateSort: null,
  dossierRefUid: "DLR5L17N54703",
  dossierTitre: "Ingérences étrangères",
  dossierLegislature: "17",
  acteurRefUid: null,
  ...x,
});

describe("flux d'une recherche", () => {
  it("normalise la requête de l'adresse", () => {
    expect(normaliserRequete("  intelligence   artificielle ")).toBe("intelligence artificielle");
    expect(cheminFluxRecherche("fin de vie")).toBe("/recherche/rss.xml?q=fin%20de%20vie");
  });

  it("un élément par texte déposé, daté du jour de dépôt", () => {
    const [e] = elementsDossiers([{ uid: "DLR5L17N1", titre: "Encadrer l'IA", legislature: "17", dateDepot: "2026-11-20T00:00:00.000Z" }]);
    expect(e).toMatchObject({ guid: "DLR5L17N1", titre: "Nouveau texte : Encadrer l'IA", lien: "/17/dossier/DLR5L17N1" });
    expect(e.date.toISOString()).toBe("2026-11-20T10:00:00.000Z");
  });

  it("une question ouvre l'onglet du député, la question dépliée", () => {
    const q = { uid: "QANR5L17QG1944", type: "Question au Gouvernement", titre: "Fonds Chaleur", dateDepot: new Date("2026-11-10"), acteurSlug: "jean-luc-fugit", texteQuestion: null, texteReponse: "<p>Réponse</p>", ministerInteroge: null } as unknown as QuestionSearchResult;
    expect(elementsQuestions([q])[0].lien).toBe("/depute/jean-luc-fugit/questions-orales?question=QANR5L17QG1944");
  });

  it("un élément par débat ; deux séances du même jour sur le même texte n'en font qu'un", () => {
    const elements = elementsDebats(
      [
        debat({ uid: "I1" }),
        debat({ uid: "I2", debatRefUid: "CRSANR5L17S2027O1N076", href: "/17/dossier/DLR5L17N54277/debat/CRSANR5L17S2027O1N076#p-85" }),
        debat({ uid: "I3", debatRefUid: "CRSANR5L17S2027O1N072", dossierUid: null, dossierTitre: null, href: null, contexte: "Séance publique · Questions orales sans débat", lienOfficiel: "https://www.assemblee-nationale.fr/cr" }),
      ],
      "intelligence artificielle"
    );
    expect(elements).toHaveLength(2);
    expect(elements[0]).toMatchObject({ titre: "Séance publique : Armes autonomes" });
    expect(elements[0].description).toContain("2 interventions mentionnent « intelligence artificielle »");
    expect(elements[1]).toMatchObject({ titre: "Séance publique : Questions orales sans débat", lien: "https://www.assemblee-nationale.fr/cr" });
  });

  it("regroupe les amendements par texte et par jour", () => {
    const elements = elementsAmendements(
      [amendement({ uid: "A1" }), amendement({ uid: "A2", numeroLong: "CL13" }), amendement({ uid: "A3", dateDepot: new Date("2026-11-28T09:00:00.000Z") })],
      "intelligence artificielle"
    );
    expect(elements.map((e) => e.titre)).toEqual([
      "2 amendements déposés sur « Ingérences étrangères »",
      "1 amendement déposé sur « Ingérences étrangères »",
    ]);
    expect(elements[0]).toMatchObject({ guid: "amendements-DLR5L17N54703-2026-11-27", lien: "/17/dossier/DLR5L17N54703/amendement" });
  });
});
