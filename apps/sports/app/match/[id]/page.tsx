import { MatchDetail } from "../../../components/match-detail";

interface MatchPageProps {
  params: Promise<{ id: string }>;
}

export default async function MatchPage({ params }: MatchPageProps) {
  const { id } = await params;

  return <MatchDetail eventId={id} />;
}
