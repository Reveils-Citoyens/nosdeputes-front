"use client";
import * as React from "react";
import { Box, ListSubheader, MenuItem } from "@mui/material";
import TextField from "@mui/material/TextField";
import type { Organe } from "@prisma/client";
import { departements } from "./structureCircos";

type FilterProps = {
  numeroDepartement: string | null;
  handleNumeroDepartement: (numeroDepartement: string | null) => void;
  /** Groupes politiques, dans l'ordre de l'hémicycle. */
  groupes: Organe[];
  groupeUid: string | null;
  handleGroupe: (groupeUid: string | null) => void;
};

/**
 * Filtres de /deputes : mêmes menus que ceux de /dossiers
 * (components/folderHomePage/Filter), petits et à libellé.
 */
export const Filter = (props: FilterProps) => {
  const { numeroDepartement, handleNumeroDepartement, groupes, groupeUid, handleGroupe } = props;

  // Départements par région, sous un intertitre de région.
  const optionsDepartements = React.useMemo(() => {
    const options: React.ReactNode[] = [];
    let region: string | null = null;
    for (const d of departements) {
      if (d.region !== region) {
        region = d.region;
        options.push(
          <ListSubheader key={`region-${region}`} sx={{ lineHeight: "32px", color: "text.secondary", fontWeight: 600 }}>
            {region}
          </ListSubheader>
        );
      }
      options.push(
        <MenuItem key={d.numeroDepartement} value={d.numeroDepartement}>
          {d.nomDepartement} ({d.numeroDepartement})
        </MenuItem>
      );
    }
    return options;
  }, []);

  return (
    <>
      <TextField
        select
        size="small"
        label="Département"
        value={departements.some((d) => d.numeroDepartement === numeroDepartement) ? numeroDepartement : ""}
        onChange={(e) => handleNumeroDepartement(e.target.value || null)}
        variant="outlined"
        SelectProps={{ MenuProps: { PaperProps: { sx: { maxHeight: 420 } } } }}
      >
        <MenuItem value="">Tous les départements</MenuItem>
        {optionsDepartements}
      </TextField>

      {/* Groupe politique : aussi dans l'adresse (?groupe=…), lien du badge de
          groupe sur la fiche député. */}
      <TextField
        select
        size="small"
        label="Groupe politique"
        value={groupes.some((g) => g.uid === groupeUid) ? groupeUid : ""}
        onChange={(e) => handleGroupe(e.target.value || null)}
        variant="outlined"
      >
        <MenuItem value="">Tous les groupes</MenuItem>
        {groupes.map((g) => (
          <MenuItem key={g.uid} value={g.uid} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Box
              component="span"
              sx={{ width: 10, height: 10, borderRadius: "50%", flexShrink: 0, bgcolor: g.couleurAssociee || "grey.400" }}
            />
            <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
              {g.libelle}
            </Box>
          </MenuItem>
        ))}
      </TextField>
    </>
  );
};
