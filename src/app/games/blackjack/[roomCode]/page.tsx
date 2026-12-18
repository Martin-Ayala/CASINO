import { BlackjackTable } from "@/components/blackjack/BlackjackTable";

export default async function BlackjackRoomPage(props: {
  params: Promise<{ roomCode: string }>;
}) {
  const { roomCode } = await props.params;
  return <BlackjackTable roomCode={roomCode} />;
}
