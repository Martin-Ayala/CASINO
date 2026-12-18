import { MonopolyTable } from "@/components/monopoly/MonopolyTable";

export default async function MonopolyRoomPage(props: {
  params: Promise<{ roomCode: string }>;
}) {
  const { roomCode } = await props.params;
  return <MonopolyTable roomCode={roomCode} />;
}
