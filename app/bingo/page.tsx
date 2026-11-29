import BingoParticipant from "@/components/BingoParticipant";
import { redirect } from "next/navigation";
import { bingoPublicationStopped } from "@/lib/bingo-publication";
import { bingoEvent, readBingoConfig } from "@/lib/bingo-test-server";

export const dynamic = "force-dynamic";

export default async function BingoPage() {
  const snapshot = await bingoEvent("live").get();
  if (bingoPublicationStopped(readBingoConfig(snapshot.data(), "live"))) redirect("/");
  return <main><BingoParticipant mode="live" /></main>;
}
