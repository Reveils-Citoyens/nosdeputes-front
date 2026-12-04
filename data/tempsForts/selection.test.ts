import { describe, expect, it } from "vitest";
import {
  candidatsSeance,
  construireHemicycle,
  didascalieAffichee,
  extraireCitation,
  groupeQuiReagit,
  iconeDossier,
  libellesSeance,
  positionsParSiege,
  selectionnerCitations,
  selectionnerScrutins,
  titreCourt,
  type CandidatCitation,
  type ScrutinSeance,
} from "./selection";
import { pointsReaction } from "./didascalies";
import { INDEX_PLACE } from "@/components/home/hero/geometrie";

describe("construireHemicycle", () => {
  const groupes = [
    { uid: "PO-RN", abrev: "RN", libelle: "RN" },
    { uid: "PO-LFI", abrev: "LFI-NFP", libelle: "LFI" },
    { uid: "PO-SOC", abrev: "SOC", libelle: "SOC" },
  ];
  const deputes = [
    { uid: "PA3", prenom: "C", nom: "Trois", groupeUid: "PO-RN", placeHemicycle: "600" },
    { uid: "PA1", prenom: "A", nom: "Un", groupeUid: "PO-LFI", placeHemicycle: "12" },
    { uid: "PA2", prenom: "B", nom: "Deux", groupeUid: "PO-LFI", placeHemicycle: "5" },
    { uid: "PA4", prenom: "D", nom: "Quatre", groupeUid: "PO-SOC", placeHemicycle: null },
    { uid: "PA5", prenom: "E", nom: "Cinq", groupeUid: "PO-SOC", placeHemicycle: "12" },
    { uid: "PA9", prenom: "Z", nom: "Ministre", groupeUid: "PO-INCONNU", placeHemicycle: null },
  ];
  const h = construireHemicycle(deputes, groupes);

  it("range les groupes de gauche à droite avec leurs effectifs réels", () => {
    expect(h.groupes.map((g) => [g.abrev, g.sieges])).toEqual([["LFI-NFP", 2], ["SOC", 2], ["RN", 1]]);
  });

  it("met chaque député à sa place réelle du plan de l'AN", () => {
    expect(h.parUid.get("PA2")!.siege).toBe(INDEX_PLACE.get(5));
    expect(h.parUid.get("PA3")!.siege).toBe(INDEX_PLACE.get(600));
    expect(h.occupants[INDEX_PLACE.get(5)!]).toEqual({ nom: "B Deux", slug: "b-deux" });
    expect(h.groupeParSiege[INDEX_PLACE.get(600)!]).toBe(2);
  });

  it("donne une place libre à un député sans numéro ou sur une place déjà prise", () => {
    // PA1 (n° 12) passe avant PA5 (n° 12 aussi) : uid le plus petit.
    expect(h.parUid.get("PA1")!.siege).toBe(INDEX_PLACE.get(12));
    const places = ["PA1", "PA2", "PA3", "PA4", "PA5"].map((u) => h.parUid.get(u)!.siege);
    expect(new Set(places).size).toBe(5);
    expect(h.groupeParSiege.filter((g) => g !== -1)).toHaveLength(5);
  });

  it("ignore les acteurs hors groupe connu", () => {
    expect(h.parUid.has("PA9")).toBe(false);
  });
});

describe("extraireCitation", () => {
  it("prend la dernière phrase si elle fait 40 à 160 caractères", () => {
    expect(extraireCitation("Bonjour à tous. Redescendez donc sur terre et commencez par défendre la sécurité des Français !"))
      .toBe("Redescendez donc sur terre et commencez par défendre la sécurité des Français !");
  });

  it("remonte d'une phrase si la dernière est trop courte", () => {
    expect(extraireCitation("Long préambule sans intérêt. Les agents demandent à être mieux protégés. Et plus nombreux !"))
      .toBe("Les agents demandent à être mieux protégés. Et plus nombreux !");
  });

  it("écarte une dernière phrase trop longue et les formules de procédure", () => {
    expect(extraireCitation("x".repeat(200) + ".")).toBeNull();
    expect(extraireCitation("La parole est à M. le rapporteur pour donner l'avis de la commission.")).toBeNull();
    expect(extraireCitation("Ayant reçu la délégation de mon groupe, je demande une suspension de séance.")).toBeNull();
  });

  it("signale une citation coupée au milieu d'une phrase", () => {
    expect(extraireCitation("Les parents concernés sont ceux qui mettent sciemment en danger leur enfant"))
      .toBe("Les parents concernés sont ceux qui mettent sciemment en danger leur enfant…");
  });
});

describe("candidatsSeance", () => {
  const p = (o: Partial<Parameters<typeof candidatsSeance>[0][number]>) => ({
    ordre: 1, codeGrammaire: "PAROLE_GENERIQUE", acteurRefUid: "PA1", orateur: "A Un",
    texte: "Ce texte protège enfin les locataires les plus modestes. <italique>(Applaudissements sur les bancs du groupe SOC.)</italique>",
    ...o,
  });
  const estDepute = (uid: string) => uid !== "PA-MIN";

  it("retient un passage de député suivi d'une réaction", () => {
    const c = candidatsSeance([p({})], estDepute, 11);
    expect(c).toHaveLength(1);
    expect(c[0].reaction.points).toBe(1);
  });

  it("écarte la présidence, le Gouvernement et les passages sans réaction", () => {
    expect(candidatsSeance([p({ orateur: "" })], estDepute, 11)).toHaveLength(0);
    expect(candidatsSeance([p({ estPresident: true })], estDepute, 11)).toHaveLength(0);
    expect(candidatsSeance([p({ orateur: "Mme la présidente" })], estDepute, 11)).toHaveLength(0);
    expect(candidatsSeance([p({ orateur: "M. le président de la commission des lois" })], estDepute, 11)).toHaveLength(1);
    expect(candidatsSeance([p({ acteurRefUid: "PA-MIN" })], estDepute, 11)).toHaveLength(0);
    expect(candidatsSeance([p({ texte: "Ce texte protège enfin les locataires les plus modestes." })], estDepute, 11)).toHaveLength(0);
  });

  it("garde un seul passage par paragraphe, le plus fort", () => {
    const texte =
      "Premier passage assez long pour faire une citation correcte. <italique>(Applaudissements sur les bancs du groupe SOC.)</italique> " +
      "Second passage assez long pour faire une citation correcte. <italique>(Vifs applaudissements sur les bancs des groupes SOC et EcoS.)</italique>";
    const c = candidatsSeance([p({ texte })], estDepute, 11);
    expect(c).toHaveLength(1);
    expect(c[0].texte).toMatch(/^Second/);
  });
});

describe("selectionnerCitations", () => {
  const c = (acteurUid: string, points: number, ordre: number): CandidatCitation => ({
    acteurUid, ordre, texte: `${acteurUid}-${ordre}`, dossierRefUid: null,
    reaction: { texte: "", points, morceaux: [] },
  });

  it("garde les 3 meilleures par séance, dans l'ordre de la séance", () => {
    const [s] = selectionnerCitations([[c("A", 1, 1), c("B", 5, 2), c("C", 3, 3), c("D", 4, 4)]]);
    expect(s.map((x) => x.acteurUid)).toEqual(["B", "C", "D"]);
  });

  it("limite chaque orateur à 2 citations sur l'ensemble", () => {
    const r = selectionnerCitations([[c("A", 9, 1), c("A", 8, 2)], [c("A", 9, 1), c("B", 1, 2)]]);
    expect(r[1].map((x) => x.acteurUid)).toEqual(["B"]);
  });
});

describe("didascalies affichées et ondes", () => {
  const r = pointsReaction("Applaudissements sur les bancs des groupes EcoS et SOC.");
  it("garde la didascalie courte entière", () => {
    expect(didascalieAffichee(r)).toBe("(Applaudissements sur les bancs des groupes EcoS et SOC.)");
  });
  it("retrouve le groupe qui réagit, sans tenir compte de la casse", () => {
    expect(groupeQuiReagit(r, ["LFI-NFP", "ECOS", "SOC"])).toBe(1);
  });
});

describe("selectionnerScrutins", () => {
  const s = (uid: string, o: Partial<ScrutinSeance>): ScrutinSeance => ({
    uid, numero: null, titre: uid, codeTypeVote: "SPO", pour: 0, contre: 0, abstentions: 0,
    nonVotants: 0, nombreVotants: 0, adopte: false, dossierRefUid: null, ...o,
  });

  it("un solennel, un serré, une forte participation, sans doublon", () => {
    const r = selectionnerScrutins([
      s("sol", { codeTypeVote: "SPS", pour: 300, contre: 200, nombreVotants: 520 }),
      s("serre", { pour: 60, contre: 59, nombreVotants: 125 }),
      s("pasSerre", { pour: 60, contre: 0, nombreVotants: 60 }),
      s("petit", { pour: 3, contre: 3, nombreVotants: 6 }),
      s("gros", { pour: 200, contre: 100, nombreVotants: 310 }),
    ]);
    expect(r.map((x) => [x.uid, x.type])).toEqual([["sol", "solennel"], ["serre", "serre"], ["gros", "participation"]]);
  });

  it("n'invente pas de vote serré sous 50 votants ni avec un large écart", () => {
    expect(selectionnerScrutins([s("petit", { pour: 3, contre: 3, nombreVotants: 6 })])).toEqual([]);
    expect(selectionnerScrutins([s("large", { pour: 60, contre: 0, nombreVotants: 60 })]).map((x) => x.type)).toEqual(["participation"]);
  });
});

describe("positionsParSiege", () => {
  it("place chaque vote sur le siège du député, non-votant par défaut", () => {
    const parUid = new Map([["PA1", { siege: 0, groupe: 0, nom: "" }], ["PA2", { siege: 2, groupe: 0, nom: "" }]]);
    expect(positionsParSiege([{ acteurUid: "PA1", position: "contre" }, { acteurUid: "PA2", position: "pour" }], parUid, 4)).toBe("1303");
  });
});

describe("dossiers et libellés", () => {
  it("choisit une icône d'après le titre", () => {
    expect(iconeDossier("Projet de loi de finances pour 2027")).toBe("budget");
    expect(iconeDossier("Protéger nos forêts en encadrant les coupes rases")).toBe("nature");
    expect(iconeDossier("Statut de l'élu local")).toBe("texte");
  });

  it("raccourcit les titres", () => {
    expect(titreCourt("Proposition de loi visant à protéger nos forêts en encadrant les coupes rases (première lecture)."))
      .toBe("Protéger nos forêts en encadrant…");
    expect(titreCourt("Projet de loi de finances pour 2027")).toBe("Budget 2027");
    expect(titreCourt("Projet de loi de finances de fin de gestion pour 2026")).toBe("Budget 2026, fin de gestion");
    expect(titreCourt("Projet de loi de financement de la sécurité sociale pour 2027")).toBe("Budget de la Sécu 2027");
  });

  it("date les séances à l'heure de Paris", () => {
    expect(libellesSeance("2026-11-26T20:30:00.000Z")).toEqual({ libelle: "jeu. 26 nov., 21 h 30", court: "Jeu. 26 nov." });
    expect(libellesSeance("2026-11-25T13:00:00.000Z").libelle).toBe("mer. 25 nov., 14 h");
  });
});
