import type { BingoEventSettings } from "@/lib/bingo-test";
import { isEventOpen } from "@/lib/utils";
import { bingoPublicationStopped } from "@/lib/bingo-publication";

export function canParticipateInBingo(settings: BingoEventSettings, mode: "live" | "test") {
  return isEventOpen(settings) && (mode === "test" ||
    (settings.status === "active" && !!settings.startDate && !!settings.endDate && !bingoPublicationStopped(settings)));
}
