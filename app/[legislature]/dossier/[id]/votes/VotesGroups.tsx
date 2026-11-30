"use client";
import * as React from "react";
import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import Box from "@mui/material/Box";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { Divider, Stack, Tooltip, Typography } from "@mui/material";
import CircleDiv from "@/icons/CircleDiv";
import DeputeCard from "@/components/folders/DeputeCard";
import { VoteWithActeur } from "./votes.type";
import { ligneDuGroupe } from "@/lib/ligneGroupe";

/**
 * Quand un député est membre du gouvernement, l'API substitue l'avatar par
 * marianne.webp. On rétablit l'URL standard de la photo et on flag le cas.
 */
function fixGouvernementAvatar(
  acteurRef: { uid?: string; urlImage?: string | null } | null | undefined,
): { url: string; auGouvernement: boolean } {
  const url = acteurRef?.urlImage ?? "";
  const auGouvernement = url.includes("marianne.webp");
  if (!auGouvernement || !acteurRef?.uid) {
    return { url, auGouvernement };
  }
  const standard = `https://tricoteuses-assets.s3.fr-par.scw.cloud/photos/${acteurRef.uid.replace(/^PA/, "")}_124x124.jpg`;
  return { url: standard, auGouvernement: true };
}

const contientActeur = (group: { votes: VoteWithActeur[] }, acteurUid?: string) =>
  !!acteurUid && group.votes.some((v) => v.acteurRef?.uid === acteurUid);

type GroupInfo = {
  groupId: string;
  pour: number;
  contre: number;
  abstentions: number;
  fullName: string;
  shortName: string;
  color: string;
  votes: VoteWithActeur[];
  positionMajoritaire: "pour" | "contre" | "abstention" | undefined;
};

/**
 * Détail d'un scrutin par groupe politique. Un député est signalé comme
 * dissident quand il s'écarte de la ligne de son groupe : la position d'au
 * moins deux tiers de ses votants (lib/ligneGroupe, même règle que les
 * statistiques). Un groupe partagé n'a pas de ligne, donc pas de dissident.
 *
 * `acteurUid` (onglet Votes d'un député) : son groupe vient en tête, déplié,
 * et sa carte est mise en évidence.
 */
export function VotesGroups({ votes, acteurUid }: { votes: VoteWithActeur[]; acteurUid?: string }) {
  const votesPerGroup: GroupInfo[] = React.useMemo(() => {
    const groups: Record<string, GroupInfo> = {};

    votes.forEach((vote) => {
      const groupRef = vote.groupeVotantRef;
      const organe = groupRef?.organeRef;
      const groupId = groupRef?.uid ?? "NI";

      if (!groups[groupId]) {
        groups[groupId] = {
          groupId,
          pour: 0,
          contre: 0,
          abstentions: 0,
          fullName: organe?.libelle ?? "Non Inscrits / Inconnu",
          shortName: organe?.libelleAbrev ?? "NI",
          color: organe?.couleurAssociee ?? "#888888",
          votes: [],
          positionMajoritaire: undefined,
        };
      }

      if (vote.positionVote === "pour") groups[groupId].pour++;
      if (vote.positionVote === "contre") groups[groupId].contre++;
      if (vote.positionVote === "abstention") groups[groupId].abstentions++;

      groups[groupId].votes.push(vote);
    });

    return Object.values(groups)
      .map((group) => {
        // Les non-inscrits ne forment pas un groupe : pas de ligne commune.
        if (group.shortName === "NI") {
          return { ...group, positionMajoritaire: undefined };
        }
        const maj =
          ligneDuGroupe({ pour: group.pour, contre: group.contre, abstention: group.abstentions }) ?? undefined;

        return { ...group, positionMajoritaire: maj };
      })
      .sort(
        (a, b) =>
          Number(contientActeur(b, acteurUid)) - Number(contientActeur(a, acteurUid)) ||
          b.votes.length - a.votes.length
      );
  }, [votes, acteurUid]);

  if (votesPerGroup.length === 0) {
    return (
      <Typography variant="body2" sx={{ p: 2 }}>
        Aucun détail de vote disponible.
      </Typography>
    );
  }

  return (
    <div>
      {votesPerGroup.map(
        ({
          groupId,
          pour,
          contre,
          abstentions,
          fullName,
          shortName,
          color,
          votes,
          positionMajoritaire,
        }) => (
          <React.Fragment key={groupId}>
            <Divider />
            <Accordion
              disableGutters
              elevation={0}
              defaultExpanded={contientActeur({ votes }, acteurUid)}
              sx={{ bgcolor: "transparent" }}
            >
              <AccordionSummary
                expandIcon={<ExpandMoreIcon />}
                aria-controls={`panel-group-${groupId}`}
                id={`panel-group-${groupId}`}
                sx={{
                  "& .MuiAccordionSummary-content": {
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    width: "100%",
                    pr: 1,
                  },
                }}
              >
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                  sx={{ overflow: "hidden" }}
                >
                  <CircleDiv color={color} />
                  <Typography
                    sx={{
                      color: "text.primary",
                      fontWeight: "medium",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {fullName}
                  </Typography>
                </Stack>

                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1.5}
                  sx={{ flexShrink: 0, ml: 2 }}
                >
                  {pour > 0 && (
                    <Typography
                      variant="caption"
                      sx={{ color: "green", fontWeight: "bold" }}
                    >
                      {pour} Pour
                    </Typography>
                  )}
                  {contre > 0 && (
                    <Typography
                      variant="caption"
                      sx={{ color: "red", fontWeight: "bold" }}
                    >
                      {contre} Contre
                    </Typography>
                  )}
                  {abstentions > 0 && (
                    <Typography variant="caption" sx={{ color: "grey.600" }}>
                      {abstentions} Abs.
                    </Typography>
                  )}
                  {positionMajoritaire === undefined && shortName !== "NI" && pour + contre + abstentions > 0 ? (
                    <Tooltip title="Aucune position n'a réuni deux tiers des votants du groupe : il n'a pas de ligne sur ce scrutin, donc pas de dissident.">
                      <Typography variant="caption" sx={{ color: "grey.600", fontStyle: "italic", cursor: "help" }}>
                        partagé
                      </Typography>
                    </Tooltip>
                  ) : null}
                </Stack>
              </AccordionSummary>
              <AccordionDetails>
                <Box
                  sx={{
                    display: "grid",
                    alignItems: "center",
                    gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                    rowGap: 1.5,
                    columnGap: 1.5,
                  }}
                >
                  {[...votes]
                    .sort((a, b) => {
                      // Le député de la fiche d'abord, puis les dissidents.
                      const lui = (v: VoteWithActeur) => (acteurUid && v.acteurRef?.uid === acteurUid ? 0 : 1);
                      if (lui(a) !== lui(b)) return lui(a) - lui(b);
                      // Dissidents en premier (vote différent de la position
                      // majoritaire, en excluant les non-votants neutres).
                      const isDissident = (v: VoteWithActeur) =>
                        positionMajoritaire !== undefined &&
                        v.positionVote !== positionMajoritaire &&
                        v.positionVote !== "nonVotant";
                      const aD = isDissident(a) ? 0 : 1;
                      const bD = isDissident(b) ? 0 : 1;
                      return aD - bD;
                    })
                    .map(({ uid, positionVote, acteurRef }) => {
                      const { url, auGouvernement } =
                        fixGouvernementAvatar(acteurRef);
                      return (
                        <DeputeCard
                          key={uid}
                          slug={acteurRef?.slug ?? ""}
                          urlImage={url}
                          prenom={acteurRef?.prenom ?? ""}
                          nom={acteurRef?.nom ?? ""}
                          auGouvernement={auGouvernement}
                          vote={positionVote}
                          showVote
                          isFullCardLink
                          groupPosition={positionMajoritaire}
                          sx={
                            acteurUid && acteurRef?.uid === acteurUid
                              ? { outline: "1.5px dashed", outlineColor: "grey.600", outlineOffset: 2, borderRadius: "10px" }
                              : undefined
                          }
                        />
                      );
                    })}
                </Box>
              </AccordionDetails>
            </Accordion>
          </React.Fragment>
        ),
      )}
    </div>
  );
}
