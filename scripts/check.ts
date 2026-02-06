import { fetchScoreboardRange } from "@/lib/espn";

async function main() {
  const now = new Date();
  const approxStart = new Date(Date.UTC(now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1, 6, 1));
  const historyEndRaw = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const historyEnd = historyEndRaw < approxStart ? approxStart : historyEndRaw;
  const { matches: pastMatches } = await fetchScoreboardRange("eng.1", approxStart, historyEnd);
  const history = pastMatches.filter((m) => m.timestamp < now.getTime());
  console.log('Past matches', pastMatches.length, 'history', history.length);
  console.log(history.slice(0,3));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
