"use client";
import * as React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import ScenePoints from "./ScenePoints";
import BulleCitation, { LARGEUR_BULLE, TraitBulle } from "./BulleCitation";
import CarteScrutin, { HAUTEUR_CARTE, LARGEUR_CARTE } from "./CarteScrutin";
import PastilleDossier, { largeurCapsule } from "./PastilleDossier";
import LegendeTempsForts from "./LegendeTempsForts";
import ExemplesRecherche from "./ExemplesRecherche";
import SearchBar, { type EtatRecherche } from "../SearchBar";
import { exemplesRecherche, siegeActeur } from "./recherche";
import {
  SCENE,
  cadrePour,
  genererSieges,
  hauteurBulle,
  placer,
  siegeAEcran,
  trait,
  versEcran,
  aleatoire,
  gauche,
  type Cadre,
  type ContextePlacement,
  type Rect,
} from "./geometrie";
import type { EtatPoints } from "./etat";
import { useReplay } from "./useReplay";
import type { TempsForts } from "./types";

/** Pastilles de dossiers, dans le repère de la scène : centre du rond et côté d'ouverture. */
const PASTILLES: [number, number, "gauche" | "droite"][] = [
  [120, 300, "gauche"],
  [1320, 300, "droite"],
  [60, 440, "gauche"],
  [1380, 440, "droite"],
  [170, 170, "gauche"],
  [1270, 170, "droite"],
];

const HAUT_TITRE = 32;
const HAUT_RECHERCHE = 160;
const HAUTEUR_RECHERCHE = 60;
const LARGEUR_RECHERCHE = 620;
const HAUT_LEGENDE = 600;
/** Coin haut de la carte de vote, dans la scène (creux de l'hémicycle). */
const HAUT_CARTE_SCENE = 468;

type Props = {
  donnees: TempsForts;
  /** Ondes de réaction : les points du groupe qui réagit s'allument. Désactivées par défaut. */
  reactions?: boolean;
};

function useLargeur(ref: React.RefObject<HTMLElement | null>): number {
  const [largeur, setLargeur] = React.useState<number>(SCENE.largeur);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setLargeur(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setLargeur(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return largeur;
}

function useMouvementReduit(): boolean {
  const [reduit, setReduit] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduit(mq.matches);
    const surChangement = () => setReduit(mq.matches);
    mq.addEventListener("change", surChangement);
    return () => mq.removeEventListener("change", surChangement);
  }, []);
  return reduit;
}

/** Centre du rond de chaque pastille, à l'écran. */
function positionsPastilles(c: Cadre) {
  return PASTILLES.map(([sx, sy, cote]) => {
    const p = versEcran(c, { x: sx, y: sy });
    return { x: Math.round(Math.max(32, Math.min(c.largeur - 32, p.x))), y: Math.round(p.y), cote };
  });
}

function contextePlacement(c: Cadre, d: TempsForts, dossierActif: number | null): ContextePlacement {
  const cx = c.largeur / 2;
  const obstacles = positionsPastilles(c)
    .slice(0, d.dossiers.length)
    .map((p, i): Rect => {
      // La pastille active est ouverte en capsule, vers l'intérieur.
      const w = i === dossierActif ? largeurCapsule(d.dossiers[i].court) : 48;
      return { x: p.cote === "gauche" ? p.x - 24 : p.x + 24 - w, y: p.y - 24, w, h: 48 };
    });
  return {
    largeur: c.largeur,
    hauteur: c.hauteur,
    haut: 16,
    zones: [
      [cx - 480, 20, cx + 480, HAUT_RECHERCHE + HAUTEUR_RECHERCHE + 10],
      // Pastille de séance et lien « Comment c'est choisi ? » : ~560 px.
      [cx - 290, HAUT_LEGENDE - 8, cx + 290, HAUT_LEGENDE + 44],
    ],
    carte: { ...positionCarte(c), w: LARGEUR_CARTE, h: HAUTEUR_CARTE },
    obstacles,
  };
}

function positionCarte(c: Cadre): { x: number; y: number } {
  return {
    x: Math.round(c.largeur / 2 - LARGEUR_CARTE / 2),
    y: Math.round(versEcran(c, { x: SCENE.ancreX, y: HAUT_CARTE_SCENE }).y),
  };
}

/**
 * Vrai si la hero est réellement à l'écran : desktop (md, 900 px) et onglet
 * visible. Sur mobile elle est masquée en CSS, le replay ne doit pas tourner.
 */
function useActif(): boolean {
  const [actif, setActif] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    const maj = () => setActif(mq.matches && !document.hidden);
    maj();
    mq.addEventListener("change", maj);
    document.addEventListener("visibilitychange", maj);
    return () => {
      mq.removeEventListener("change", maj);
      document.removeEventListener("visibilitychange", maj);
    };
  }, []);
  return actif;
}

const RECHERCHE_INACTIVE: EtatRecherche = { actif: false, acteur: null, dossier: null };

export default function HeroHemicycle({ donnees, reactions = false }: Props) {
  const conteneur = React.useRef<HTMLDivElement>(null);
  const largeur = useLargeur(conteneur);
  const cadre = React.useMemo(() => cadrePour(largeur), [largeur]);
  const reduit = useMouvementReduit();
  const allure = reduit ? 0.5 : 1;

  const sieges = React.useMemo(
    () => genererSieges(donnees.groupes.map((g) => g.sieges)),
    [donnees.groupes]
  );

  const actif = useActif();
  const [recherche, setRecherche] = React.useState<EtatRecherche>(RECHERCHE_INACTIVE);
  const sourdine = recherche.actif;
  const exemples = React.useMemo(() => exemplesRecherche(donnees), [donnees]);

  // Mode recherche : siège du député trouvé, pastille du dossier trouvé.
  const siegeSurligne = React.useMemo(
    () => (sourdine && recherche.acteur ? siegeActeur(donnees, sieges, recherche.acteur) : null),
    [sourdine, recherche.acteur, donnees, sieges]
  );
  const dossierSurligne = React.useMemo(
    () => (sourdine && recherche.dossier ? donnees.dossiers.findIndex((d) => d.uid === recherche.dossier!.uid) : -1),
    [sourdine, recherche.dossier, donnees.dossiers]
  );
  const { etat, derive } = useReplay(donnees, { actif, sourdine, reduit, reactions });

  const etatPoints: EtatPoints = React.useMemo(() => {
    if (sourdine) return { mode: "sourdine", surligne: siegeSurligne };
    if (etat.vote && etat.vote.phase !== "release") {
      return { mode: "vote", positions: donnees.scrutins[etat.vote.scrutin].positions };
    }
    const parlants = etat.emplacements
      .filter((e) => e && e.phase !== "out")
      .map((e) => donnees.citations[e!.citation].orateur.siege)
      .sort((a, b) => a - b);
    let onde: { groupe: number; ancre: number } | null = null;
    if (reactions && etat.onde?.active) {
      // L'onde part du siège de l'orateur, ramené dans le bloc du groupe qui réagit.
      const duGroupe = sieges.filter((s) => s.g === etat.onde!.groupe);
      if (duGroupe.length) {
        const ancre = Math.max(duGroupe[0].ord, Math.min(duGroupe[duGroupe.length - 1].ord, etat.onde.depuis));
        onde = { groupe: etat.onde.groupe, ancre };
      }
    }
    return { mode: "repos", parlants, onde, liberation: etat.vote?.phase === "release" };
  }, [sourdine, siegeSurligne, etat.vote, etat.emplacements, etat.onde, donnees, reactions, sieges]);

  // Placement des bulles, mémorisé par bulle et par largeur.
  const placements = React.useRef(new Map<string, Rect>());
  const bulles = React.useMemo(() => {
    const ctx = contextePlacement(cadre, donnees, etat.dossier);
    const posees: Rect[] = [];
    const ordre = [0, 1].sort(
      (a, b) => (etat.emplacements[a]?.id ?? 0) - (etat.emplacements[b]?.id ?? 0)
    );
    const sorties: ({
      cle: number;
      rect: Rect;
      sx: number;
      sy: number;
    } | null)[] = [null, null];
    ordre.forEach((k) => {
      const e = etat.emplacements[k];
      if (!e) return;
      const c = donnees.citations[e.citation];
      const s = sieges[c.orateur.siege];
      const p = siegeAEcran(cadre, s, 26);
      const cle = `${e.id}-${cadre.largeur}`;
      let rect = placements.current.get(cle);
      if (!rect) {
        rect = placer(ctx, p.x, p.y, LARGEUR_BULLE, hauteurBulle(c.texte, c.didascalie), posees);
        placements.current.set(cle, rect);
      }
      posees.push(rect);
      sorties[k] = { cle: e.id, rect, sx: p.x, sy: p.y };
    });
    // On oublie les bulles parties.
    const vivantes = new Set(sorties.map((b) => (b ? `${b.cle}-${cadre.largeur}` : "")));
    placements.current.forEach((_, cle) => {
      if (!vivantes.has(cle)) placements.current.delete(cle);
    });
    return sorties;
  }, [etat.emplacements, etat.dossier, cadre, donnees, sieges]);

  const carte = positionCarte(cadre);
  const pastilles = positionsPastilles(cadre);
  const seance = donnees.seances[etat.seance];

  return (
    <Box
      ref={conteneur}
      sx={{ position: "relative", width: "100%", height: SCENE.hauteur, overflow: "hidden", bgcolor: "#FFFFFF" }}
    >
      {/* Rendue dès le serveur : la hero s'ouvre en pleine action, jamais vide. */}
      <Box sx={{ position: "absolute", inset: 0 }}>
          <ScenePoints
            sieges={sieges}
            groupes={donnees.groupes}
            etat={etatPoints}
            cadre={cadre}
            allure={allure}
            reduit={reduit}
          />

          {bulles.map((b, k) => {
            if (!b) return null;
            const e = etat.emplacements[k]!;
            const c = donnees.citations[e.citation];
            const t = trait(b.sx, b.sy, b.rect);
            const visible = !sourdine && e.phase === "in";
            return (
              <TraitBulle
                key={`t${b.cle}`}
                gauche={gauche(cadre, b.sx)}
                y={b.sy}
                longueur={t.longueur}
                angle={t.angle}
                couleur={donnees.groupes[c.orateur.groupe].couleur}
                visible={visible}
              />
            );
          })}

          {donnees.dossiers.slice(0, PASTILLES.length).map((d, i) => {
            const { x, y, cote } = pastilles[i];
            const r = aleatoire(derive * 31 + i * 7 + 1);
            const dx = reduit ? 0 : Math.round((r() - 0.5) * 12);
            const dy = reduit ? 0 : Math.round((r() - 0.5) * 12);
            return (
              <PastilleDossier
                key={d.uid}
                dossier={d}
                gauche={gauche(cadre, x - 24)}
                y={y}
                cote={cote}
                actif={sourdine ? dossierSurligne === i : etat.dossier === i}
                sourdine={sourdine}
                derive={{ dx, dy }}
                reduit={reduit}
              />
            );
          })}

          {etat.vote && (
            <CarteScrutin
              key={etat.vote.id}
              scrutin={donnees.scrutins[etat.vote.scrutin]}
              phase={sourdine ? "release" : etat.vote.phase}
              gauche={gauche(cadre, carte.x)}
              y={carte.y}
              reduit={reduit}
            />
          )}

          {bulles.map((b, k) => {
            if (!b) return null;
            const e = etat.emplacements[k]!;
            const c = donnees.citations[e.citation];
            const g = donnees.groupes[c.orateur.groupe];
            return (
              <BulleCitation
                key={b.cle}
                rect={b.rect}
                gauche={gauche(cadre, b.rect.x)}
                phase={sourdine ? "out" : e.phase}
                couleur={g.couleur}
                initiales={c.orateur.initiales}
                nom={c.orateur.nom}
                groupe={g.abrev}
                quand={donnees.seances[e.seance].court}
                texte={c.texte}
                didascalie={c.didascalie}
                url={c.url}
                reduit={reduit}
              />
            );
          })}
      </Box>

      <Box
        sx={{
          position: "absolute",
          zIndex: 3,
          top: HAUT_TITRE,
          left: "50%",
          width: 960,
          maxWidth: "calc(100% - 64px)",
          transform: "translateX(-50%)",
          textAlign: "center",
          transition: "opacity 300ms ease",
        }}
        style={{ opacity: sourdine ? 0.35 : 1 }}
      >
        <Typography
          variant="h1"
          sx={{ m: 0, fontSize: 44, lineHeight: "52px", fontWeight: 700, letterSpacing: "-0.02em", color: "#111827" }}
        >
          Tout comprendre au travail de nos représentants à l&apos;Assemblée nationale
        </Typography>
      </Box>

      <Box
        sx={{
          position: "absolute",
          zIndex: 5,
          top: HAUT_RECHERCHE,
          left: "50%",
          width: LARGEUR_RECHERCHE,
          maxWidth: "calc(100% - 32px)",
          transform: "translateX(-50%)",
        }}
      >
        <SearchBar
          variante="hero"
          onEtatChange={setRecherche}
          exemples={<ExemplesRecherche exemples={exemples} reduit={reduit} />}
        />
      </Box>

      {siegeSurligne !== null && recherche.acteur && (
        <EtiquetteSiege
          cadre={cadre}
          point={siegeAEcran(cadre, sieges[siegeSurligne], 40)}
          texte={`${recherche.acteur.prenom} ${recherche.acteur.nom} · ${
            donnees.groupes[sieges[siegeSurligne].g]?.abrev ?? recherche.acteur.groupeParlementaire?.libelleAbrev ?? ""
          }`}
        />
      )}

      {seance && (
        <Box
          sx={{
            position: "absolute",
            zIndex: 3,
            top: HAUT_LEGENDE,
            left: 0,
            right: 0,
            transition: "opacity 300ms ease",
          }}
          style={{ opacity: sourdine ? 0.35 : 1 }}
        >
          <LegendeTempsForts seance={seance.libelle} nbSeances={donnees.seances.length} />
        </Box>
      )}
    </Box>
  );
}

/** Étiquette « Nom · GROUPE » au-dessus du siège allumé en mode recherche. */
function EtiquetteSiege({ cadre, point, texte }: { cadre: Cadre; point: { x: number; y: number }; texte: string }) {
  return (
    <Box
      aria-hidden="true"
      sx={{
        position: "absolute",
        zIndex: 4,
        transform: "translate(-50%, -100%)",
        p: "4px 10px",
        borderRadius: "8px",
        bgcolor: "#111827",
        color: "#FFFFFF",
        fontSize: 12,
        lineHeight: "16px",
        fontWeight: 600,
        whiteSpace: "nowrap",
        pointerEvents: "none",
      }}
      style={{ left: gauche(cadre, point.x), top: Math.round(point.y - 24) }}
    >
      {texte}
    </Box>
  );
}
