import { NextResponse } from "next/server";
import { generateDailyPredictions } from "@/lib/predictionEngine";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const daysParam = Number.parseInt(searchParams.get("days") ?? "30", 10);
  const minParam = Number.parseInt(searchParams.get("min") ?? "5", 10);

  const days = Number.isFinite(daysParam) ? Math.min(Math.max(daysParam, 1), 45) : 30;
  const minPerDay = Number.isFinite(minParam) ? Math.min(Math.max(minParam, 1), 12) : 5;

  try {
    const predictions = await generateDailyPredictions(days, minPerDay);
    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      days,
      minPerDay,
      data: predictions,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: 500 },
    );
  }
}

