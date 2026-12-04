"use client";
import * as React from "react";
import { SCENE, lp, type Cadre, type Siege } from "./geometrie";
import type { EtatPoints } from "./etat";
import type { GroupeHemicycle } from "./types";

export const COULEURS_VOTE = ["#2F855A", "#D64545", "#E3A33B"] as const;

/**
 * États du composant Figma « Siège » (point de 10 px) : Repos, Orateur (16 px
 * et halo de 32 px), Réaction (16 px), Pour / Contre / Abstention (10 px),
 * Non-votant (4 px gris), Recherche (Orateur cerclé de noir), Sourdine (gris).
 */
const GRIS_NON_VOTANT = "#D4D4D8"; // Gray/300
const GRIS_SOURDINE = "#E4E4E7";
const COULEUR_VACANT = "#E4E4E7";
const ENCRE = "#18181B"; // Gray/900
const FOND = "#FFFFFF";
/** Le plus gros état (Orateur, Recherche, Réaction) : 16 px. */
const AGRANDISSEMENT_MAX = 1.6;
/** Une épaisseur de 1 px à l'écran, en unités du point dessiné à sa taille maximale. */
const PX = 1 / SCENE.echelle;

type Props = {
  sieges: Siege[];
  groupes: GroupeHemicycle[];
  etat: EtatPoints;
  cadre: Cadre;
  allure: number;
  reduit: boolean;
};

/**
 * Les 577 sièges en CSS 3D. Seuls `transform` et `opacity` sont animés ;
 * la couleur et l'anneau basculent d'un coup, au bout du même délai, ce qui
 * donne le balayage de gauche à droite sans interpoler de couleur.
 *
 * Styles en ligne plutôt qu'en `sx` : 577 styles dynamiques en sx créeraient
 * autant de classes CSS à chaque changement d'état.
 */
function ScenePoints({ sieges, groupes, etat, cadre, allure, reduit }: Props) {
  // Dessiné à sa taille maximale puis réduit : un point agrandi ×1,6 reste net
  // au lieu d'être une petite image rastérisée puis étirée.
  const diametre = (SCENE.point / SCENE.echelle) * AGRANDISSEMENT_MAX;
  const parlants = etat.mode === "repos" ? new Set(etat.parlants) : null;

  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        left: `calc(50% - ${SCENE.largeur / 2}px)`,
        top: 0,
        width: SCENE.largeur,
        height: SCENE.hauteur,
        pointerEvents: "none",
        perspective: SCENE.perspective,
        perspectiveOrigin: `${SCENE.pox}px ${SCENE.poy}px`,
        transformOrigin: `${SCENE.ancreX}px ${SCENE.ancreY}px`,
        transform: cadre.reduction < 1 ? `scale(${cadre.reduction})` : undefined,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: SCENE.ox,
          top: SCENE.oy,
          width: 1000,
          height: 500,
          transformOrigin: "500px 490px",
          transform: `scale3d(${SCENE.echelle}, ${SCENE.echelle}, ${SCENE.echelle}) rotateX(${SCENE.inclinaison}deg)`,
          transformStyle: "preserve-3d",
        }}
      >
        {sieges.map((s, i) => {
          const couleurGroupe = s.g >= 0 ? groupes[s.g].couleur : COULEUR_VACANT;
          let fond = couleurGroupe;
          let opacite = s.g >= 0 ? 0.9 : 1;
          let echelle = 1;
          let ombre = "none";
          let delai = 0;
          let soulevement = 0;

          if (etat.mode === "sourdine") {
            if (i === etat.surligne) {
              // Recherche : cœur 16 px, halo à 25 % jusqu'à 32, liseré blanc, anneau noir de 2 px.
              opacite = 1;
              echelle = 1.6;
              ombre = `0 0 0 ${8 * PX}px ${couleurGroupe}40, 0 0 0 ${10 * PX}px ${FOND}, 0 0 0 ${12 * PX}px ${ENCRE}`;
              soulevement = 40;
            } else {
              fond = GRIS_SOURDINE;
              opacite = 1;
            }
          } else if (etat.mode === "vote") {
            const c = Number(etat.positions[i] ?? 3);
            if (c === 3) {
              // Non-votant : un petit point gris, pas forcément un absent.
              fond = GRIS_NON_VOTANT;
              echelle = 0.4;
            } else {
              fond = COULEURS_VOTE[c];
            }
            opacite = 1;
            delai = (s.ord * 1.5) / allure;
          } else {
            if (parlants!.has(i)) {
              // Orateur : 16 px, halo à 25 % jusqu'à 32 px, soulevé.
              opacite = 1;
              echelle = 1.6;
              ombre = `0 0 0 ${8 * PX}px ${couleurGroupe}40`;
              soulevement = 26;
            } else if (etat.onde && s.g === etat.onde.groupe) {
              // Réaction : 16 px.
              opacite = 0.95;
              echelle = 1.6;
              soulevement = 12;
              delai = Math.abs(s.ord - etat.onde.ancre) * 5;
            }
            if (etat.liberation) delai = (s.ord * 0.6) / allure;
          }

          const p = lp(s.x, s.y);
          const d = reduit ? 0 : Math.round(delai);
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                // Arrondis : sans eux, les flottants de cos/sin diffèrent d'un
                // ulp entre serveur et navigateur (erreur d'hydratation).
                left: `${(p.x - diametre / 2).toFixed(2)}px`,
                top: `${(p.y - diametre / 2).toFixed(2)}px`,
                width: `${diametre.toFixed(2)}px`,
                height: `${diametre.toFixed(2)}px`,
                borderRadius: "50%",
                background: fond,
                opacity: opacite,
                boxShadow: ombre,
                transform: `translateZ(${s.rang * SCENE.gradin + soulevement}px) rotateX(${-SCENE.inclinaison}deg) scale(${(echelle / AGRANDISSEMENT_MAX).toFixed(4)})`,
                transition: reduit
                  ? "none"
                  : `opacity 360ms ease ${d}ms, transform 420ms cubic-bezier(.2,.8,.2,1) ${d}ms, background-color 0s linear ${d}ms, box-shadow 0s linear ${d}ms`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

function memesEtats(a: EtatPoints, b: EtatPoints): boolean {
  if (a.mode !== b.mode) return false;
  if (a.mode === "vote" && b.mode === "vote") return a.positions === b.positions;
  if (a.mode === "sourdine" && b.mode === "sourdine") return a.surligne === b.surligne;
  if (a.mode === "repos" && b.mode === "repos") {
    return (
      a.liberation === b.liberation &&
      a.parlants.join() === b.parlants.join() &&
      a.onde?.groupe === b.onde?.groupe &&
      a.onde?.ancre === b.onde?.ancre
    );
  }
  return false;
}

export default React.memo(
  ScenePoints,
  (avant, apres) =>
    avant.sieges === apres.sieges &&
    avant.groupes === apres.groupes &&
    avant.cadre.largeur === apres.cadre.largeur &&
    avant.allure === apres.allure &&
    avant.reduit === apres.reduit &&
    memesEtats(avant.etat, apres.etat)
);
