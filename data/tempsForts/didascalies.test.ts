import { describe, expect, it } from "vitest";
import { decouperParagraphe, groupesCites, pointsMorceau, pointsReaction } from "./didascalies";

// Didascalies relevées dans les comptes rendus de novembre 2026.
describe("pointsMorceau", () => {
  it("un groupe, sur les bancs : 1", () => {
    expect(pointsMorceau("Applaudissements sur les bancs du groupe RN.").points).toBe(1);
  });

  it("deux groupes : 2", () => {
    const m = pointsMorceau("Applaudissements sur les bancs des groupes RN et UDR.");
    expect(m.points).toBe(2);
    expect(m.groupes).toEqual(["RN", "UDR"]);
  });

  it("quelques bancs : 0,5 ; plusieurs bancs : 0,75", () => {
    expect(pointsMorceau("Applaudissements sur quelques bancs du groupe LFI-NFP.").points).toBe(0.5);
    expect(pointsMorceau("Exclamations sur plusieurs bancs du groupe LFI-NFP").points).toBe(0.75);
  });

  it("vives : × 1,5", () => {
    expect(pointsMorceau("Vives protestations sur les bancs du groupe RN").points).toBe(1.5);
  });

  it("sourires : moitié", () => {
    expect(pointsMorceau("Sourires sur quelques bancs des groupes RN et DR").points).toBe(0.5);
  });

  it("tous les bancs : nombre de groupes ; debout : × 2", () => {
    expect(pointsMorceau("Applaudissements sur tous les bancs", 11).points).toBe(11);
    expect(pointsMorceau("Mmes et MM. les députés du groupe SOC se lèvent et applaudissent").points).toBe(2);
    expect(pointsMorceau("Applaudissements sur les bancs du groupe SOC, dont les députés se lèvent").points).toBe(2);
  });

  it("députés nommés : 0,25 chacun", () => {
    expect(pointsMorceau("Mme Maud Petit applaudit également").points).toBe(0.25);
    expect(pointsMorceau("Mmes Nathalie Colin-Oesterlé et Naïma Moutchou, ainsi que M. Didier Lemaire applaudissent").points).toBe(0.75);
  });

  it("interjection citée : 0,5 par groupe", () => {
    expect(pointsMorceau("« Ah ! » sur les bancs du groupe RN").points).toBe(0.5);
  });

  it("sans réaction reconnue : 0", () => {
    expect(pointsMorceau("M. le ministre fait un signe de dénégation").points).toBe(0);
  });
});

describe("pointsReaction", () => {
  it("additionne les morceaux séparés par un tiret", () => {
    const r = pointsReaction("Applaudissements sur les bancs du groupe HOR. – Vives protestations sur les bancs du groupe RN.");
    expect(r.points).toBe(2.5);
    expect(r.morceaux).toHaveLength(2);
  });

  it("les espaces insécables ne gênent pas", () => {
    expect(pointsReaction("Applaudissements sur les bancs du groupe SOC.").points).toBe(1);
  });
});

describe("groupesCites", () => {
  it("lit les listes « A, B et C »", () => {
    expect(groupesCites("Applaudissements sur les bancs des groupes SOC, EcoS et GDR.")).toEqual(["SOC", "EcoS", "GDR"]);
  });
});

describe("decouperParagraphe", () => {
  it("rattache chaque didascalie au texte qui la précède", () => {
    const t = decouperParagraphe(
      "Premier passage. <italique>(Applaudissements sur les bancs du groupe RN.)</italique> Suite du propos. <italique>(Exclamations</italique> <italique>sur plusieurs bancs du groupe LFI-NFP.)</italique> Fin."
    );
    expect(t).toEqual([
      { texte: "Premier passage.", didascalie: "Applaudissements sur les bancs du groupe RN." },
      { texte: "Suite du propos.", didascalie: "Exclamations sur plusieurs bancs du groupe LFI-NFP." },
      { texte: "Fin.", didascalie: null },
    ]);
  });

  it("ne déborde pas quand une virgule suit la parenthèse", () => {
    const t = decouperParagraphe(
      "Je retire ce texte <italique>(Applaudissements sur les bancs du groupe DR. – M. X applaudit également),</italique> même si le combat continue. <italique>(Applaudissements sur les bancs du groupe DR.)</italique>"
    );
    expect(t[0].didascalie).toBe("Applaudissements sur les bancs du groupe DR. – M. X applaudit également");
    expect(t[1]).toEqual({ texte: "même si le combat continue.", didascalie: "Applaudissements sur les bancs du groupe DR." });
  });

  it("retire les balises et les sauts de ligne du texte", () => {
    expect(decouperParagraphe("Un<br/>deux &amp; <exposant>trois</exposant>")[0].texte).toBe("Un deux & trois");
  });
});
