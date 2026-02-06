import { generateDailyPredictions } from "@/lib/predictionEngine";

async function main() {
  const data = await generateDailyPredictions(30, 5);
  console.log('count', data.length);
  for (const day of data) {
    console.log(day.dayIndex, day.matchDate, day.predictions.length);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
