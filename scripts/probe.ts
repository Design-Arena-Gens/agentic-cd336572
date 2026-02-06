import { generateDailyPredictions } from "@/lib/predictionEngine";

async function main() {
  const predictions = await generateDailyPredictions(7, 5);
  console.log(`Days computed: ${predictions.length}`);
  for (const day of predictions) {
    console.log(`Day ${day.dayIndex} ${day.matchDate} -> picks: ${day.predictions.length}, avg: ${day.averageConfidence}`);
    for (const pick of day.predictions) {
      console.log(
        `  - ${pick.match} :: ${pick.predictionLabel} :: ${pick.confidence}% :: ${pick.sportyBetMarket}`,
      );
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
