import type { BingoEventSettings } from "@/lib/bingo-test";
import { isEventOpen } from "@/lib/utils";
import { seoulTime } from "@/lib/wish-publication";

export function bingoPublicationStopped(settings: Pick<BingoEventSettings, "publicationStopsAt">, now = Date.now()) {
  return now >= seoulTime(settings.publicationStopsAt);
}

export function canParticipateInBingo(settings: BingoEventSettings, mode: "live" | "test") {
  return isEventOpen(settings) && (mode === "test" ||
    (settings.status === "active" && !!settings.startDate && !!settings.endDate && !bingoPublicationStopped(settings)));
}
