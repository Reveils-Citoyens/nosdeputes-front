import * as React from "react";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Link from "@/components/navigation/NavigationLink";

/** Comptes rendus d'un organe de contrôle : retour vers sa page. */
export default async function Layout({
  params,
  children,
}: {
  params: Promise<{ uid: string }>;
  children: React.ReactNode;
}) {
  const { uid } = await params;
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
      <Typography
        component={Link}
        href={`/controle/${uid}`}
        variant="body2"
        color="text.secondary"
        sx={{ display: "inline-block", mb: 2, textDecoration: "none", "&:hover": { textDecoration: "underline" } }}
      >
        ← Réunions et auditions
      </Typography>
      <div className="container">{children}</div>
    </Container>
  );
}
