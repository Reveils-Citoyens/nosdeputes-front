"use client";

import * as React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Link from "next/link";
import Chip from "@mui/material/Chip";
import Tooltip from "@mui/material/Tooltip";
import DescriptionIcon from "@mui/icons-material/Description";
import { Vote, Scrutin, Dossier } from "@prisma/client";
import StatusChip from "@/components/StatusChip";
import CircleDiv from "@/icons/CircleDiv";
import LienSource from "@/components/LienSource";
import { urlScrutin } from "@/lib/sourcesAN";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Collapse from "@mui/material/Collapse";
import Skeleton from "@mui/material/Skeleton";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { VotesGroups } from "@/app/[legislature]/dossier/[id]/votes/VotesGroups";
import { useScrutinVotes } from "@/app/[legislature]/dossier/[id]/votes/useScrutinVotes";

const VOTE_COLOR = {
  pour: "green",
  contre: "red",
  abstention: "gray",
  nonVotant: "black",
};

const VOTE_LABEL = {
  pour: "A voté POUR",
  contre: "A voté CONTRE",
  abstention: "S'est ABSTENU",
  nonVotant: "N'a PAS pris part au vote",
};

function getScrutinStatus(label: string | null, pour: number, contre: number) {
  if (label) {
    const s = label.toLowerCase();
    // Tester "n'a pas adopté" AVANT "adopté" pour éviter le faux positif
    if (s.includes("n'a pas adopté") || s.includes("na pas adopté") || s.includes("rejeté"))
      return { status: "error" as const, label: "Non adopté" };
    if (s.includes("adopté"))
      return { status: "validated" as const, label: "Adopté" };
  }
  // Annonce absente : déduit du décompte.
  if (pour > contre) return { status: "validated" as const, label: "Adopté" };
  return { status: "error" as const, label: "Non adopté" };
}

type ScrutinWithDossier = Scrutin & {
  dossierRef?: Dossier | null;
};

/** Ligne d'un groupe, dans une phrase : « son groupe a voté pour ». */
const LIGNE_LIBELLE = {
  pour: "a voté pour",
  contre: "a voté contre",
  abstention: "s'est abstenu",
};

export function DeputeVoteCard({
  vote,
  scrutin,
  ligneGroupe,
}: {
  vote: Vote;
  scrutin: ScrutinWithDossier;
  /** Ligne de son groupe, quand le vote s'en écarte. */
  ligneGroupe?: keyof typeof LIGNE_LIBELLE | null;
}) {
  const totalVotes = scrutin.pour + scrutin.contre + scrutin.abstentions;
  const pctPour = totalVotes > 0 ? (scrutin.pour / totalVotes) * 100 : 0;
  const pctContre = totalVotes > 0 ? (scrutin.contre / totalVotes) * 100 : 0;
  
  const scrutinMeta = getScrutinStatus(scrutin.annonce, scrutin.pour, scrutin.contre);
  
  const userVoteColor = VOTE_COLOR[vote.positionVote as keyof typeof VOTE_COLOR] || "gray";
  const userVoteLabel = VOTE_LABEL[vote.positionVote as keyof typeof VOTE_LABEL] || vote.positionVote;

  // Détail du scrutin par groupe, chargé au premier dépliage seulement.
  const [detailOuvert, setDetailOuvert] = React.useState(false);
  const { data: votesScrutin, isPending, isError, refetch } = useScrutinVotes(scrutin.uid, detailOuvert);

  return (
    <Paper
      elevation={0}
      variant="outlined"
      sx={{
        p: 2,
        borderRadius: "12px",
        borderColor: "divider",
        display: "flex",
        flexDirection: "column",
        gap: 2
      }}
    >
      {/* En-tête : numéro + badge sur une ligne, titre en pleine largeur dessous */}
      <Box>
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} mb={1} flexWrap="wrap" useFlexGap>
          <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap" useFlexGap>
            <Typography variant="caption" color="text.secondary" fontWeight="bold" sx={{ textTransform: "uppercase" }}>
              Scrutin n°{scrutin.numero} • {scrutin.dateScrutin?.toLocaleDateString("fr-FR") ?? ''}
            </Typography>
            {scrutin.dossierRef && (
              <Chip
                label="Voir le dossier"
                component={Link}
                href={`/${scrutin.dossierRef.legislature}/dossier/${scrutin.dossierRef.uid}`}
                icon={<DescriptionIcon style={{ fontSize: 14 }} />}
                variant="outlined"
                size="small"
                clickable
                sx={{
                  height: 24,
                  fontSize: "0.7rem",
                  fontWeight: 600,
                  borderColor: "grey.300",
                  color: "text.secondary",
                  "& .MuiChip-icon": { color: "inherit" },
                  "&:hover": {
                    bgcolor: "grey.50",
                    borderColor: "primary.main",
                    color: "primary.main",
                  },
                }}
              />
            )}
            <LienSource href={urlScrutin(scrutin.uid)} type="scrutin">
              Analyse officielle
            </LienSource>
          </Stack>
          <StatusChip
            label={scrutinMeta.label}
            status={scrutinMeta.status}
            size="small"
            sx={{ flexShrink: 0, fontWeight: "bold" }}
          />
        </Stack>

        <Typography variant="subtitle1" fontWeight="bold" sx={{ lineHeight: 1.3 }}>
          {scrutin.titre ? scrutin.titre.charAt(0).toUpperCase() + scrutin.titre.slice(1) : ""}
        </Typography>
      </Box>

      {/* Cœur de la carte */}
      <Stack direction={{ xs: "column", md: "row" }} spacing={{ xs: 1.5, md: 2.5 }} alignItems={{ xs: "flex-start", md: "center" }}>
        
        {/* Position du député : largeur fixée par son contenu, sur une ligne ;
            la délégation en dessous, plutôt qu'en coin comprimé. */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            bgcolor: "grey.50",
            py: 0.5,
            px: 1.25,
            borderRadius: 2,
            border: "1px solid",
            borderColor: "grey.200",
            flexShrink: 0,
          }}
        >
          <CircleDiv color={userVoteColor} size={10} />
          <Box>
            <Typography variant="body2" fontWeight="bold" sx={{ color: "text.primary", whiteSpace: "nowrap" }}>
              {userVoteLabel}
            </Typography>
            {vote.parDelegation && (
              <Tooltip
                title="Vote confié à un collègue présent en séance, qui l'a émis en son nom."
                placement="top"
                arrow
                enterTouchDelay={0}
              >
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", lineHeight: 1.3, cursor: "help", whiteSpace: "nowrap" }}
                >
                  par délégation
                </Typography>
              </Tooltip>
            )}
          </Box>
        </Box>

        {ligneGroupe ? (
          <Tooltip
            title={`Son groupe ${LIGNE_LIBELLE[ligneGroupe]} : c'est la position d'au moins deux tiers de ses votants.`}
            placement="top"
            arrow
            enterTouchDelay={0}
          >
            <Chip
              label="Contre son groupe"
              size="small"
              variant="outlined"
              sx={{
                height: 26,
                fontSize: "0.75rem",
                fontWeight: 600,
                flexShrink: 0,
                borderColor: "warning.main",
                color: "warning.dark",
                bgcolor: "#FFF8E1",
                cursor: "help",
              }}
            />
          </Tooltip>
        ) : null}

        <Box sx={{ flexGrow: 1, width: "100%" }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
             <Typography variant="caption" color="text.secondary">Résultat de l&apos;assemblée :</Typography>
          </Box>
          <Box sx={{ display: "flex", height: 6, width: "100%", borderRadius: 3, overflow: "hidden", bgcolor: "grey.200" }}>
            <Box sx={{ width: `${pctPour}%`, bgcolor: "success.main" }} />
            <Box sx={{ width: `${pctContre}%`, bgcolor: "error.main" }} />
          </Box>
          <Stack direction="row" spacing={2} sx={{ mt: 0.5 }}>
             <Typography variant="caption" sx={{ color: "success.main" }}>{scrutin.pour} Pour</Typography>
             <Typography variant="caption" sx={{ color: "error.main" }}>{scrutin.contre} Contre</Typography>
          </Stack>
        </Box>

        {/* Détail par groupe, au bout de la rangée plutôt que sur une ligne à part. */}
        <Button
          size="small"
          color="inherit"
          onClick={() => setDetailOuvert((o) => !o)}
          aria-expanded={detailOuvert}
          aria-controls={`detail-${scrutin.uid}`}
          endIcon={
            <ExpandMoreIcon sx={{ transition: "transform .2s", transform: detailOuvert ? "rotate(180deg)" : "none" }} />
          }
          sx={{
            flexShrink: 0,
            textTransform: "none",
            fontWeight: 600,
            color: "text.secondary",
            whiteSpace: "nowrap",
            px: 1,
            ml: { xs: -1, md: 0 },
          }}
        >
          Détail par groupe
        </Button>
      </Stack>

      {/* Le même détail que sur les pages dossiers : son groupe en tête, sa
          carte signalée. Démonté une fois replié : pas d'espace laissé. */}
      <Collapse in={detailOuvert} unmountOnExit>
        <Box
          id={`detail-${scrutin.uid}`}
          sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2, overflow: "hidden", bgcolor: "grey.50" }}
        >
          {isError ? (
            <Alert severity="warning" action={<Button onClick={() => void refetch()}>Réessayer</Button>}>
              Impossible de charger le détail des votes.
            </Alert>
          ) : isPending ? (
            <Box role="status" aria-label="Chargement du détail des votes" sx={{ p: 2 }}>
              <Skeleton height={48} />
              <Skeleton height={48} />
              <Skeleton height={48} />
            </Box>
          ) : (
            <VotesGroups votes={votesScrutin ?? []} acteurUid={vote.acteurRefUid} />
          )}
        </Box>
      </Collapse>
    </Paper>
  );
}