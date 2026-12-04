"use client";
import * as React from "react";
import Box from "@mui/material/Box";
import { VUE, type Siege, type SiegeEcran } from "./geometrie";
import type { EtatPoints } from "./etat";
import type { GroupeHemicycle } from "./types";

export const COULEURS_VOTE = ["#2F855A", "#D64545", "#E3A33B"] as const;

/**
 * États du composant Figma « Siège » (point de 10 px) : Repos, Orateur (16 px
 * et halo de 32 px), Réaction (16 px), Pour / Contre / Abstention (10 px),
 * Non-votant (4 px gris), Recherche (Orateur cerclé de noir), Sourdine (gris).
 */
type Etat = "repos" | "orateur" | "reaction" | "pour" | "contre" | "abstention" | "nonVotant" | "recherche" | "sourdine";

const GRIS_NON_VOTANT = "#D4D4D8"; // Gray/300
const GRIS_SOURDINE = "#E4E4E7";
const ENCRE = "#18181B"; // Gray/900

type Visuel = { couleur: "groupe" | string; echelle: number; soulevement: 0 | 1 | 2 | 3; opacite: number; halo: boolean };

/** soulevement : index dans SOULEVEMENTS (0, 12, 26, 40 px de plan). */
const VISUELS: Record<Etat, Visuel> = {
  repos: { couleur: "groupe", echelle: 1, soulevement: 0, opacite: 0.9, halo: false },
  // L'orateur grossit sur place : pas de soulèvement.
  orateur: { couleur: "groupe", echelle: 1.6, soulevement: 0, opacite: 1, halo: true },
  reaction: { couleur: "groupe", echelle: 1.6, soulevement: 1, opacite: 0.95, halo: false },
  pour: { couleur: COULEURS_VOTE[0], echelle: 1, soulevement: 0, opacite: 1, halo: false },
  contre: { couleur: COULEURS_VOTE[1], echelle: 1, soulevement: 0, opacite: 1, halo: false },
  abstention: { couleur: COULEURS_VOTE[2], echelle: 1, soulevement: 0, opacite: 1, halo: false },
  nonVotant: { couleur: GRIS_NON_VOTANT, echelle: 0.4, soulevement: 0, opacite: 1, halo: false },
  recherche: { couleur: "groupe", echelle: 1.6, soulevement: 3, opacite: 1, halo: true },
  sourdine: { couleur: GRIS_SOURDINE, echelle: 1, soulevement: 0, opacite: 1, halo: false },
};

const POSITIONS: Etat[] = ["pour", "contre", "abstention", "nonVotant"];

type Props = {
  sieges: Siege[];
  ecran: SiegeEcran[];
  groupes: GroupeHemicycle[];
  etat: EtatPoints;
  /** Durée du balayage gauche → droite, en ms : la même vers un vote et vers les couleurs de groupe. */
  balayage: number;
  /**
   * Part du balayage consacrée à la cascade dans chaque tranche (0 à 1) : les
   * points d'un même rayon basculent un par un, du centre vers l'extérieur,
   * au lieu de basculer ensemble.
   */
  cascade: number;
  reduit: boolean;
};

/** Styles du SVG, constants : pas de re-sérialisation par Emotion à chaque événement. */
const STYLE_BASE = {
  display: "block",
  width: "100%",
  height: "auto",
  overflow: "visible",
  pointerEvents: "none",
  // Points grossis sur petit écran pour rester lisibles une fois réduits.
  "--k": { xs: 1.8, sm: 1.35, md: 1 },
} as const;
/**
 * Seul le grossissement est animé (orateur, réaction, recherche : un ou deux
 * cercles à la fois). Couleurs et opacité basculent sans interpolation : en
 * SVG, chaque animation se calcule sur le thread principal, et 577 opacités
 * animées en même temps faisaient tomber le vote à une dizaine d'images/s.
 */
const STYLE = {
  ...STYLE_BASE,
  "& .siege": {
    transformBox: "fill-box",
    transformOrigin: "center",
    paintOrder: "stroke",
    transitionProperty: "transform, fill, fill-opacity, stroke, stroke-opacity",
    transitionDuration: "420ms, 0s, 0s, 0s, 0s",
    transitionTimingFunction: "cubic-bezier(.2,.8,.2,1)",
  },
};
const STYLE_REDUIT = {
  ...STYLE_BASE,
  "& .siege": { transformBox: "fill-box", transformOrigin: "center", paintOrder: "stroke", transition: "none" },
};

/**
 * L'hémicycle en un seul SVG : 577 cercles placés là où la scène 3D les
 * projetait. Une seule surface à peindre au lieu de 577 calques composités ;
 * le viewBox suit la largeur disponible, sans JavaScript.
 *
 * Pendant un vote, chaque siège bascule d'un coup au bout de son délai : le
 * balayage gauche → droite, sans aucune interpolation.
 */
function HemicycleSvg({ sieges, ecran, groupes, etat, balayage, cascade, reduit }: Props) {
  const parlants = etat.mode === "repos" ? new Set(etat.parlants) : null;
  // Délai d'un siège : sa place gauche → droite, plus son rang dans la tranche.
  // Le dernier siège du dernier rang bascule au bout de la durée du balayage.
  const dernierOrd = Math.max(1, sieges.length - 1);
  const dernierRang = Math.max(1, ...sieges.map((s) => s.rang));
  const delaiBalayage = (s: Siege) =>
    (s.ord / dernierOrd) * balayage * (1 - cascade) + (s.rang / dernierRang) * balayage * cascade;
  const surligne = etat.mode === "sourdine" ? etat.surligne : null;

  return (
    <Box
      component="svg"
      aria-hidden="true"
      viewBox={`${VUE.x} ${VUE.y} ${VUE.largeur} ${VUE.hauteur}`}
      sx={reduit ? STYLE_REDUIT : STYLE}
    >
      {sieges.map((s, i) => {
        let e: Etat = "repos";
        let delai = 0;
        // Vote et retour au repos : bascule sèche de chaque siège à son délai.
        let discret = false;
        if (etat.mode === "sourdine") {
          e = i === surligne ? "recherche" : "sourdine";
        } else if (etat.mode === "vote") {
          e = POSITIONS[Number(etat.positions[i] ?? 3)] ?? "nonVotant";
          delai = delaiBalayage(s);
          discret = true;
        } else if (parlants!.has(i)) {
          e = "orateur";
        } else if (etat.onde && s.g === etat.onde.groupe) {
          e = "reaction";
          delai = Math.abs(s.ord - etat.onde.ancre) * 5;
        } else if (etat.liberation) {
          delai = delaiBalayage(s);
          discret = true;
        }
        return (
          <SiegeSvg
            key={i}
            g={ecran[i]}
            couleurGroupe={s.g >= 0 ? groupes[s.g].couleur : GRIS_SOURDINE}
            etat={e}
            delai={reduit ? 0 : Math.round(delai)}
            discret={discret}
          />
        );
      })}
      {surligne !== null && ecran[surligne] && <AnneauRecherche g={ecran[surligne]} />}
    </Box>
  );
}

/** Un siège ; ne se re-rend que si son état, sa couleur ou son délai change. */
const SiegeSvg = React.memo(function SiegeSvg({
  g,
  couleurGroupe,
  etat,
  delai,
  discret,
}: {
  g: SiegeEcran;
  couleurGroupe: string;
  etat: Etat;
  delai: number;
  discret: boolean;
}) {
  const v = VISUELS[etat];
  const couleur = v.couleur === "groupe" ? couleurGroupe : v.couleur;
  return (
    <circle
      className="siege"
      cx={g.cx}
      cy={g.cy}
      r={g.r}
      fill={couleur}
      fillOpacity={v.opacite}
      // Halo : un trait de 2 r peint sous le remplissage, qui dépasse de r.
      // À l'échelle 1,6 : cœur de 16 px, halo jusqu'à 32 px.
      stroke={v.halo ? couleur : "none"}
      strokeOpacity={v.halo ? 0.25 : 0}
      strokeWidth={g.r * 2}
      style={{
        transform: `translateY(${g.dy[v.soulevement]}px) scale(calc(var(--k) * ${v.echelle}))`,
        transitionDelay: delai ? `${delai}ms` : undefined,
        transitionDuration: discret ? "0s" : undefined,
      }}
    />
  );
});

/** Recherche : liseré blanc puis anneau noir de 2 px autour du halo (32 → 40 px). */
function AnneauRecherche({ g }: { g: SiegeEcran }) {
  const f = g.r / 5; // perspective du siège
  const style = {
    transformBox: "fill-box",
    transformOrigin: "center",
    transform: `translateY(${g.dy[3]}px) scale(var(--k))`,
  } as React.CSSProperties;
  return (
    <g style={{ pointerEvents: "none" }}>
      <circle cx={g.cx} cy={g.cy} r={17 * f} fill="none" stroke="#FFFFFF" strokeWidth={2 * f} style={style} />
      <circle cx={g.cx} cy={g.cy} r={19 * f} fill="none" stroke={ENCRE} strokeWidth={2 * f} style={style} />
    </g>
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
  HemicycleSvg,
  (avant, apres) =>
    avant.sieges === apres.sieges &&
    avant.ecran === apres.ecran &&
    avant.groupes === apres.groupes &&
    avant.balayage === apres.balayage &&
    avant.cascade === apres.cascade &&
    avant.reduit === apres.reduit &&
    memesEtats(avant.etat, apres.etat)
);
