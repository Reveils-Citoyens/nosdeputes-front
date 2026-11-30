import * as React from "react";

import { Box, Chip, Paper, Stack, Typography } from "@mui/material";
import { Acteur } from "@prisma/client";
import { getActeurMandats } from "@/data/getActeurMandats";
import InfoDialogIcon from "@/components/InfoDialog/InfoDialogIcon";
import { getPeriodesMandat } from "@/data/getPeriodesMandat";
import { dateLongue } from "@/lib/periodesMandat";
import Link from "@/components/navigation/NavigationLink";

export default async function InfoPersonelles({
  acteurUid,
  depute,
}: {
  acteurUid: string;
  depute: Acteur;
}) {
  const [mandats, periodes] = await Promise.all([
    getActeurMandats(acteurUid),
    getPeriodesMandat(acteurUid),
  ]);

  const sortedMandats = mandats.sort((a, b) =>
    a.dateDebut < b.dateDebut ? 1 : -1
  );

  const dernierMandatDepute = sortedMandats.filter(
    (mandat) => mandat.typeOrgane === "ASSEMBLEE"
  )[0];

  const derniergroupeParlementaire = sortedMandats.filter(
    (mandat) => mandat.typeOrgane === "GP"
  )[0];

  const groupe = derniergroupeParlementaire?.organeRef ?? null;
  const couleurGroupe = groupe?.couleurAssociee || "#e0e0e0";
  const chipGroupe = (
    <Chip
      clickable={!!groupe}
      label={groupe?.libelle ?? "-"}
      size="small"
      sx={{
        backgroundColor: couleurGroupe,
        color: groupe?.couleurAssociee ? "#fff" : "rgba(0, 0, 0, 0.87)",
        fontWeight: 600,
        fontSize: "0.8rem",
        height: "30px",
        mt: 0.7,
        "&:hover": { backgroundColor: couleurGroupe, filter: "brightness(0.92)" },
        "& .MuiChip-label": {
          paddingLeft: 1.5,
          paddingRight: 1.5,
        },
      }}
    />
  );
  // Lien vers la liste des députés du groupe (/deputes?groupe=…).
  const badgeGroupe = groupe ? (
    <Link href={`/deputes?groupe=${groupe.uid}`} style={{ textDecoration: "none" }} aria-label={`Voir les députés du groupe ${groupe.libelle}`}>
      {chipGroupe}
    </Link>
  ) : (
    chipGroupe
  );

  const dernierPartisPolitique = sortedMandats.filter(
    (mandat) => mandat.typeOrgane === "PARPOL"
  )[0];

  const { dateNais, villeNais, profession } = depute;
  const age =
    dateNais &&
    new Date(
      new Date().valueOf() - new Date(dateNais).valueOf()
    ).getFullYear() - 1970;

  return (
    <Paper
      sx={{ p: 2, bgcolor: "grey.100", borderRadius: "16px", width: "100%" }}
      elevation={0}
    >
      <Stack direction="column" spacing={2}>
        <Typography variant="subtitle1" fontWeight={"bold"}>
          Fiche d&apos;identité
        </Typography>
        {dernierMandatDepute === undefined ? (
          // Plus de mandat en cours : seuls les mandats actifs sont lus plus
          // haut, d'où ses périodes de député dans la législature.
          <div>
            <Typography variant="body2" fontWeight="light" color="grey.600">
              {periodes.length > 1 ? "Mandats de député" : "Mandat de député"}
            </Typography>
            {periodes.length === 0 ? (
              <Typography variant="body2" fontWeight="medium">
                Aucun pendant la législature en cours
              </Typography>
            ) : (
              periodes.map((periode) => (
                <Typography key={periode.debut} variant="body2" fontWeight="medium">
                  {periode.fin
                    ? `Du ${dateLongue(periode.debut)} au ${dateLongue(periode.fin)}`
                    : `Depuis le ${dateLongue(periode.debut)}`}
                </Typography>
              ))
            )}
          </div>
        ) : (
          <React.Fragment>
            <div>
              <Typography variant="body2" fontWeight="light" color="grey.600">
                Début de mandat
              </Typography>
              <Typography variant="body2" fontWeight="medium">
                Le{" "}
                {/* Prise de fonction : pour un suppléant, `dateDebut` est la
                    date de l'élection, parfois deux ans plus tôt. */}
                {new Date(dernierMandatDepute?.datePriseFonction ?? dernierMandatDepute?.dateDebut).toLocaleDateString(
                  "fr-FR",
                  { day: "numeric", month: "long", year: "numeric" }
                )}{" "}
                {dernierMandatDepute?.dateFin === null ? "(en cours)" : null}
              </Typography>
            </div>

            {dernierMandatDepute?.dateFin !== null ? (
              <div>
                <Typography variant="body2" fontWeight="light" color="grey.600">
                  Fin de mandat
                </Typography>
                <Typography variant="body2" fontWeight="medium">
                  {`Le ${new Date(
                    dernierMandatDepute?.dateFin
                  ).toLocaleDateString("fr-FR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}`}
                </Typography>
              </div>
            ) : null}
          </React.Fragment>
        )}

        <div>
          <Typography
            variant="body2"
            fontWeight="light"
            color="grey.600"
            sx={{
              lineHeight: 1,
              display: "flex",
              alignItems: "center",
            }}
          >
            Groupe politique
            <Box
              component="span"
              sx={{
                display: "inline-flex",
                ml: 0.5,
                verticalAlign: "text-bottom",
                "& button": {
                  p: 0,
                  minWidth: 0,
                  height: "auto",
                  lineHeight: 0,
                },
                "& svg": {
                  fontSize: "1rem",
                  color: "grey.400",
                },
              }}
            >
              <InfoDialogIcon category="organe" item="GP" />
            </Box>
          </Typography>
          {badgeGroupe}
        </div>

        <div>
          <Typography
            variant="body2"
            fontWeight="light"
            color="grey.600"
            sx={{
              lineHeight: 1,
              display: "flex",
              alignItems: "center",
            }}
          >
            Parti de rattachement
            <Box
              component="span"
              sx={{
                display: "inline-flex",
                ml: 0.5,
                verticalAlign: "text-bottom",
                "& button": {
                  p: 0,
                  minWidth: 0,
                  height: "auto",
                  lineHeight: 0,
                },
                "& svg": {
                  fontSize: "1rem",
                  color: "grey.400",
                },
              }}
            >
              <InfoDialogIcon category="organe" item="PARPOL" />
            </Box>
          </Typography>
          <Typography variant="body2" fontWeight="medium">
            {dernierPartisPolitique && dernierPartisPolitique.dateFin === null
              ? dernierPartisPolitique.organeRef?.libelle
              : "-"}
          </Typography>
        </div>

        <div>
          <Typography variant="body2" fontWeight="light" color="grey.600">
            Date de naissance
          </Typography>
          <Typography variant="body2" fontWeight="medium">
            Le {dateNais && new Date(dateNais).toLocaleDateString("fr-FR")} (
            {age} ans){villeNais ? ` à ${villeNais}` : null}
          </Typography>
        </div>

        {profession ? (
          <div>
            <Typography
              variant="body2"
              fontWeight="light"
              color="grey.600"
              sx={{ lineHeight: 1, display: "flex", alignItems: "center" }}
            >
              Profession
              <Box
                component="span"
                sx={{
                  display: "inline-flex",
                  ml: 0.5,
                  verticalAlign: "text-bottom",
                  "& button": {
                    p: 0,
                    minWidth: 0,
                    height: "auto",
                    lineHeight: 0,
                  },
                  "& svg": {
                    fontSize: "1rem",
                    color: "grey.400",
                  },
                }}
              >
                <InfoDialogIcon category="depute" item="profession" />
              </Box>
            </Typography>
            <Typography variant="body2" fontWeight="medium">
              {profession}
            </Typography>
          </div>
        ) : null}
      </Stack>
    </Paper>
  );
}
