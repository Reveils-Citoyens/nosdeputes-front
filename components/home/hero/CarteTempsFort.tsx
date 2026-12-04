"use client";
import * as React from "react";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import { ChevronLeft, ChevronRight } from "@mui/icons-material";
import Link from "@/components/navigation/NavigationLink";
import BadgeGroupe from "./BadgeGroupe";
import LegendeTempsForts from "./LegendeTempsForts";
import { COULEURS_VOTE } from "./HemicycleSvg";
import type { Evenement } from "./carrousel";
import type { TempsForts } from "./types";

export const LARGEUR_CARTE = 382;
/**
 * Hauteur réservée au contenu, pour que la page ne saute pas d'un événement à
 * l'autre. Dans le creux (lg) : la plus longue citation (4 lignes et une ligne
 * de didascalie) ; un vote (dossier et titre sur 2 lignes chacun) y tient.
 */
const HAUTEUR_CONTENU = { xs: 132, lg: 152 };
const SORTIE_MS = 180;

/**
 * Chorégraphie d'un changement d'événement (un seul geste) :
 * - le contenu qui part sort en 180 ms, sorti du flux pour que le nouveau
 *   entre en même temps (280 ms), du côté de la flèche : en avant, il arrive
 *   par la droite ;
 * - les flèches ne bougent pas ;
 * - la barre du vote se remplit pendant que les sièges basculent.
 * Mouvement réduit : fondu seul, sans glissement ni remplissage.
 */
const ANIMATIONS = {
  "@keyframes heroEntree": {
    from: { opacity: 0, transform: "translateX(var(--decalage))" },
    to: { opacity: 1, transform: "none" },
  },
  "@keyframes heroSortie": {
    to: { opacity: 0, transform: "translateX(var(--decalage))" },
  },
  "@keyframes heroBarre": {
    from: { transform: "scaleX(0)" },
    to: { transform: "none" },
  },
};

type Couche = { cle: number; evenement: Evenement; sortie: boolean; sens: 1 | -1; premiere: boolean };

type Props = {
  donnees: TempsForts;
  evenement: Evenement;
  /** Index de l'événement : change à chaque pas, même sur le même contenu. */
  index: number;
  total: number;
  sens: 1 | -1;
  manuel: boolean;
  reduit: boolean;
  /** Durée du balayage des sièges : la barre du vote se remplit au même rythme. */
  balayage: number;
  masque: boolean;
  onPrecedent: () => void;
  onSuivant: () => void;
  onPause: (pause: boolean) => void;
};

/** Balayage du doigt qui compte pour un pas : horizontal, et au moins ce déplacement. */
const SEUIL_BALAYAGE = 48;
/** Téléphone (sous sm) : flèches et légende sous le contenu, balayage du doigt. */
const TELEPHONE = "(max-width: 599.95px)";

export default function CarteTempsFort(p: Props) {
  // Au plus deux couches : celle qui entre et celle qui sort. Un nouveau pas
  // pendant une sortie retire aussitôt la plus ancienne.
  const [couches, setCouches] = React.useState<Couche[]>([
    { cle: p.index, evenement: p.evenement, sortie: false, sens: p.sens, premiere: true },
  ]);
  const derniere = React.useRef(p.index);
  React.useEffect(() => {
    if (derniere.current === p.index) return;
    derniere.current = p.index;
    setCouches((cs) => {
      const actuelle = cs.find((c) => !c.sortie);
      return [
        ...(actuelle ? [{ ...actuelle, sortie: true, sens: p.sens }] : []),
        { cle: p.index, evenement: p.evenement, sortie: false, sens: p.sens, premiere: false },
      ];
    });
    const t = setTimeout(() => setCouches((cs) => cs.filter((c) => !c.sortie)), SORTIE_MS);
    return () => clearTimeout(t);
  }, [p.index, p.evenement, p.sens]);

  // Téléphone : balayer la carte du doigt, vers la gauche pour avancer.
  const depart = React.useRef<{ x: number; y: number } | null>(null);
  const surAppui = (e: React.PointerEvent) => {
    const doigt = e.pointerType !== "mouse" && window.matchMedia(TELEPHONE).matches;
    depart.current = doigt ? { x: e.clientX, y: e.clientY } : null;
  };
  const surRelache = (e: React.PointerEvent) => {
    const d = depart.current;
    depart.current = null;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) < SEUIL_BALAYAGE || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    if (dx < 0) p.onSuivant();
    else p.onPrecedent();
  };

  const surTouche = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      p.onPrecedent();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      p.onSuivant();
    }
  };

  return (
    <Box
      role="group"
      aria-roledescription="carrousel"
      aria-label="Temps forts des dernières séances"
      aria-hidden={p.masque || undefined}
      inert={p.masque || undefined}
      onKeyDown={surTouche}
      onPointerDown={surAppui}
      onPointerUp={surRelache}
      onPointerCancel={() => (depart.current = null)}
      onMouseEnter={() => p.onPause(true)}
      onMouseLeave={() => p.onPause(false)}
      onFocus={() => p.onPause(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) p.onPause(false);
      }}
      // Dans le creux de l'hémicycle (lg) : la largeur de la maquette. Dessous,
      // toute la largeur : flèches aux bords (sous le contenu sur téléphone).
      sx={{
        position: "relative",
        width: { xs: "100%", lg: LARGEUR_CARTE },
        transition: "opacity 300ms ease",
        // Téléphone : le défilement vertical reste au navigateur, l'horizontal sert au balayage.
        touchAction: { xs: "pan-y", sm: "auto" },
        ...ANIMATIONS,
      }}
      style={{ opacity: p.masque ? 0 : 1, pointerEvents: p.masque ? "none" : "auto" }}
    >
      <Fleche cote="gauche" onClick={p.onPrecedent} pasSurTelephone />
      <Fleche cote="droite" onClick={p.onSuivant} pasSurTelephone />

      <Box
        aria-live={p.manuel ? "polite" : "off"}
        aria-atomic="true"
        sx={{ position: "relative", minHeight: HAUTEUR_CONTENU }}
      >
        <Box component="span" sx={visuellementCache}>
          Temps fort {p.index + 1} sur {p.total}.
        </Box>
        {couches.map((c) => (
          <Box
            key={c.cle}
            aria-hidden={c.sortie || undefined}
            sx={{ position: c.sortie ? "absolute" : "relative", top: 0, left: 0, right: 0, pointerEvents: c.sortie ? "none" : undefined }}
            style={
              {
                "--decalage": `${(c.sortie ? -12 : 16) * c.sens}px`,
                animation: c.premiere
                  ? undefined
                  : p.reduit
                    ? `${c.sortie ? "heroSortie" : "heroEntree"} ${c.sortie ? 150 : 200}ms linear both`
                    : c.sortie
                      ? `heroSortie ${SORTIE_MS}ms cubic-bezier(.4,0,1,1) forwards`
                      : "heroEntree 280ms cubic-bezier(.2,.8,.2,1) both",
                // Mouvement réduit : pas de glissement.
                ...(p.reduit ? { "--decalage": "0px" } : {}),
              } as React.CSSProperties
            }
          >
            {c.evenement.type === "citation" ? (
              <ContenuCitation donnees={p.donnees} index={c.evenement.index} />
            ) : (
              <ContenuScrutin donnees={p.donnees} index={c.evenement.index} anime={!c.premiere && !p.reduit} balayage={p.balayage} />
            )}
          </Box>
        ))}
      </Box>
      {/* Téléphone : les flèches sous le contenu, la légende et « Comment c'est choisi ? » entre elles. */}
      <Box sx={{ display: { xs: "flex", sm: "none" }, alignItems: "center", justifyContent: "space-between", gap: "12px", mt: "16px" }}>
        <Fleche cote="gauche" onClick={p.onPrecedent} statique />
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", fontSize: 14, lineHeight: "20px", color: "#71717A", textAlign: "center" }}>
          Temps forts des dernières séances
          <LegendeTempsForts nbSeances={p.donnees.seances.length} seulementLien />
        </Box>
        <Fleche cote="droite" onClick={p.onSuivant} statique />
      </Box>
    </Box>
  );
}

const visuellementCache = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
} as const;

/**
 * Flèche du carrousel. Dans le creux (lg), les premiers rangs du plan réel
 * descendent jusqu'au haut de la carte : les flèches passent à mi-hauteur,
 * sous ces rangs, 12 px hors de la carte. Dessous, aux bords, en haut.
 */
function Fleche({
  cote,
  onClick,
  statique = false,
  pasSurTelephone = false,
}: {
  cote: "gauche" | "droite";
  onClick: () => void;
  /** Dans le flux : rangée du bas, sur téléphone. */
  statique?: boolean;
  /** Cachée sur téléphone : la rangée du bas la remplace. */
  pasSurTelephone?: boolean;
}) {
  const placement = statique
    ? ({ position: "relative", flex: "none" } as const)
    : ({
        position: "absolute",
        top: { xs: 0, lg: "50%" },
        transform: { lg: "translateY(-50%)" },
        [cote === "gauche" ? "left" : "right"]: { xs: 0, lg: -52 },
        display: pasSurTelephone ? { xs: "none", sm: "inline-flex" } : undefined,
      } as const);
  return (
    <IconButton
      onClick={onClick}
      aria-label={cote === "gauche" ? "Temps fort précédent" : "Temps fort suivant"}
      sx={{
        ...placement,
        zIndex: 1,
        width: 40,
        height: 40,
        p: "10px",
        bgcolor: "#FFFFFF",
        border: "1px solid #D4D4D8",
        borderRadius: "99px",
        boxShadow: "0 1px 0.5px rgba(26,32,44,0.04), 0 1px 1px rgba(26,32,44,0.04)",
        color: "#18181B",
        "&:hover": { bgcolor: "#F4F4F5" },
        "&:focus-visible": { outline: "2px solid #18181B", outlineOffset: 2 },
      }}
    >
      {cote === "gauche" ? <ChevronLeft sx={{ fontSize: 20 }} /> : <ChevronRight sx={{ fontSize: 20 }} />}
    </IconButton>
  );
}

/** Largeur max du texte et de la barre quand la carte occupe toute la largeur (sous lg). */
const TEXTE_MAX = 560;

/**
 * Zone de texte entre les deux flèches. Dans le creux (lg), les flèches sont
 * hors de la carte : 24 px de marge seulement. Dessous, la carte est pleine
 * largeur : le texte reste centré sur TEXTE_MAX au plus, à 32 px au moins de
 * chaque flèche. Sur téléphone, les flèches passent dessous : toute la largeur.
 */
const ENTRE_FLECHES = {
  px: { xs: 0, sm: `max(72px, calc((100% - ${TEXTE_MAX}px) / 2))`, lg: "24px" },
  textAlign: "center",
} as const;

/** Bloc limité à TEXTE_MAX sous lg (barre, citation, didascalie). */
const LARGEUR_LIMITEE = { width: "100%", maxWidth: { xs: TEXTE_MAX, lg: "none" } } as const;

const lienTitre = {
  color: "#18181B",
  textDecoration: "none",
  "&:hover": { textDecoration: "underline", textUnderlineOffset: "3px" },
  "&:focus-visible": { outline: "2px solid #18181B", outlineOffset: 2, borderRadius: "2px" },
} as const;

/** Texte coupé d'une ellipse au bout de `lignes` lignes (téléphone), puis `lignesTablette`, puis `lignesLarge` dans le creux (lg). */
const surLignes = (lignes: number, lignesTablette = lignes, lignesLarge = 1) =>
  ({
    overflow: "hidden",
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: { xs: lignes, sm: lignesTablette, lg: lignesLarge },
  }) as const;

function ContenuScrutin({
  donnees: d,
  index,
  anime,
  balayage,
}: {
  donnees: TempsForts;
  index: number;
  anime: boolean;
  balayage: number;
}) {
  const v = d.scrutins[index];
  const dossier = v.dossier !== null ? d.dossiers[v.dossier] : null;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
      <Box sx={{ ...ENTRE_FLECHES, alignSelf: "stretch", display: "flex", flexDirection: "column", gap: "4px", minHeight: 40, justifyContent: "center" }}>
        <Box sx={{ fontSize: 14, lineHeight: "16px", color: "#71717A", ...surLignes(2, 2, 2) }}>
          {/* Titre complet, coupé par l'ellipse : le titre court est déjà tronqué à la source. */}
          {dossier ? dossier.titre : ETIQUETTES_SCRUTIN[v.type]}
        </Box>
        <Box component={Link} href={v.url} sx={{ ...lienTitre, fontSize: 16, lineHeight: "18px", fontWeight: 600, ...surLignes(2, 2, 2) }}>
          {v.titre}
        </Box>
      </Box>
      <Box
        component="span"
        sx={{ px: "8px", py: "2px", borderRadius: 999, color: "#FFFFFF", fontSize: 12, lineHeight: "16px", fontWeight: 700 }}
        style={{ background: v.adopte ? COULEURS_VOTE[0] : COULEURS_VOTE[1] }}
      >
        {v.adopte ? "Adopté" : "Rejeté"}
      </Box>
      <Box sx={{ ...LARGEUR_LIMITEE, display: "flex", flexDirection: "column", gap: "8px", mt: "8px" }}>
        <Box
          aria-hidden="true"
          sx={{ display: "flex", gap: "2px", height: 6, borderRadius: "3px", overflow: "hidden", bgcolor: "#F4F4F5", transformOrigin: "left center" }}
          // Se remplit au rythme du balayage des sièges.
          style={{ animation: anime ? `heroBarre ${balayage}ms cubic-bezier(.2,.8,.2,1) both` : undefined }}
        >
          <Segment couleur={COULEURS_VOTE[0]} n={v.pour} />
          <Segment couleur={COULEURS_VOTE[2]} n={v.abstention} />
          <Segment couleur={COULEURS_VOTE[1]} n={v.contre} />
        </Box>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Chiffre couleur={COULEURS_VOTE[0]} n={v.pour} libelle="pour" />
          <Chiffre couleur={COULEURS_VOTE[2]} n={v.abstention} libelle="abst." />
          <Chiffre couleur={COULEURS_VOTE[1]} n={v.contre} libelle="contre" />
        </Box>
      </Box>
    </Box>
  );
}

const ETIQUETTES_SCRUTIN = { solennel: "Scrutin solennel", serre: "Vote serré", participation: "Forte participation" } as const;

function Segment({ couleur, n }: { couleur: string; n: number }) {
  if (n <= 0) return null;
  return <Box sx={{ height: 6, minWidth: 6, borderRadius: 9999 }} style={{ background: couleur, flexGrow: n, flexBasis: 0 }} />;
}

function Chiffre({ couleur, n, libelle }: { couleur: string; n: number; libelle: string }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: "6px", fontSize: 12, lineHeight: "16px", whiteSpace: "nowrap" }}>
      <Box component="span" aria-hidden="true" sx={{ width: 6, height: 6, borderRadius: 9999 }} style={{ background: couleur }} />
      <span>
        <Box component="span" sx={{ color: "#27272A" }}>{n.toLocaleString("fr-FR")}</Box>{" "}
        <Box component="span" sx={{ color: "#52525B" }}>{libelle}</Box>
      </span>
    </Box>
  );
}

function ContenuCitation({ donnees: d, index }: { donnees: TempsForts; index: number }) {
  const c = d.citations[index];
  const g = d.groupes[c.orateur.groupe];
  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
      <Box sx={{ ...ENTRE_FLECHES, alignSelf: "stretch", minHeight: 40, display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
        <Box component="span" sx={{ fontSize: 14, lineHeight: "16px", color: "#71717A", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {c.orateur.nom}
        </Box>
        <BadgeGroupe abrev={g.abrev} couleur={g.couleur} />
      </Box>
      <Box
        component={Link}
        href={c.url}
        aria-label={`« ${c.texte} », ${c.orateur.nom} : lire l'intervention dans le compte rendu`}
        sx={{
          ...lienTitre,
          maxWidth: { xs: TEXTE_MAX, lg: "none" },
          fontSize: 15,
          lineHeight: "21px",
          textAlign: "center",
          display: "-webkit-box",
          WebkitLineClamp: { xs: 6, lg: 4 },
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
        }}
      >
        « {c.texte} »
      </Box>
      {c.didascalie && (
        <Box sx={{ fontSize: 12, lineHeight: "16px", fontStyle: "italic", color: "#71717A", textAlign: "center", maxWidth: { xs: TEXTE_MAX, lg: "100%" }, ...surLignes(2) }}>
          {c.didascalie}
        </Box>
      )}
    </Box>
  );
}
