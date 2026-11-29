import type { BingoEventSettings } from "@/lib/bingo-test";
import { seoulTime } from "@/lib/wish-publication";

export function bingoPublicationStopped(settings: Pick<BingoEventSettings, "publicationStopsAt">, now = Date.now()) {
  return now >= seoulTime(settings.publicationStopsAt);
}
