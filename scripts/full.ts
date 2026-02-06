import { generateDailyPredictions } from "@/lib/predictionEngine";

async function main() {
  const data = await generateDailyPredictions(30, 5);
  console.log('Days', data.length);
  const insufficient = data.filter((day) => day.predictions.length < 5);
  console.log('Insufficient days', insufficient.length);
  if (insufficient.length) {
    for (const day of insufficient.slice(0, 5)) {
      console.log(day.dayIndex, day.matchDate, day.predictions.length);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
