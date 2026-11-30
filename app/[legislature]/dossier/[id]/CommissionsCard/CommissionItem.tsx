import * as React from "react";
import Typography, { TypographyProps } from "@mui/material/Typography";
import { getOrgane } from "@/data/getOrgane";

export default async function CommissionItem({
  id,
  ...other
}: { id: string } & TypographyProps) {
  const commission = await getOrgane(id);

  if (commission == null) {
    return null;
  }

  return (
    <Typography
      key={commission.uid}
      variant="body2"
      fontWeight="bold"
      {...other}
    >
      {commission.libelleAbrege || commission.libelle}
      {/* Les commissions de l'Assemblée vont de soi ; celles du Sénat, qui
          portent souvent le même nom, sont signalées. */}
      {commission.chambre === "SN" ? (
        <Typography component="span" variant="body2" fontWeight="regular" color="text.secondary">
          {" "}
          · Sénat
        </Typography>
      ) : null}
    </Typography>
  );
}
