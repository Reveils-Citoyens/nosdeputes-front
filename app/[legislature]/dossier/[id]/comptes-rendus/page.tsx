import { redirect } from "next/navigation";
import { organeDuDossier } from "@/data/mongo/controleAN";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  // Dossier d'une commission d'enquête ou d'une mission : ses réunions sont
  // sur la page de l'organe.
  const { id } = await params;
  const organe = await organeDuDossier(id);
  if (organe) redirect(`/controle/${organe}`);
  return <p>Sélectionnez un compte rendu dans la liste ci-dessus.</p>;
}
