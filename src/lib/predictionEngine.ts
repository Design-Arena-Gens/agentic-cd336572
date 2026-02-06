import { addDays, format, parseISO } from "date-fns";
import pLimit from "p-limit";
import { LEAGUES, LeagueConfig } from "./leagues";
import { fetchLeagueStandings, fetchScoreboardRange } from "./espn";
import {
  DailyPredictionSet,
  HeadToHeadSummary,
  LeagueStanding,
  PredictionMarket,
  PredictionPick,
  PredictionReasoning,
  SeasonMatch,
  TeamMatchSample,
  TeamStats,
} from "./types";

const MAX_CONCURRENT_LEAGUES = 2;
const REQUEST_LIMITER = pLimit(MAX_CONCURRENT_LEAGUES);

type LeagueDataset = {
  league: LeagueConfig;
  leagueName: string;
  matches: SeasonMatch[];
  history: SeasonMatch[];
  upcoming: SeasonMatch[];
  standings: LeagueStanding[];
};

type MatchContext = {
  match: SeasonMatch;
  leagueName: string;
  leagueSlug: string;
  homeStats: TeamStats;
  awayStats: TeamStats;
  headToHead: HeadToHeadSummary;
  homeStanding?: LeagueStanding;
  awayStanding?: LeagueStanding;
};

type CandidatePrediction = {
  score: number;
  market: PredictionMarket;
  label: string;
  sportyBetLabel: string;
  confidenceFactors: string[];
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function guessSeasonStart(date: Date): Date {
  const month = date.getUTCMonth(); // 0-based
  const year = date.getUTCFullYear();
  const seasonYear = month >= 6 ? year : year - 1;
  return new Date(Date.UTC(seasonYear, 6, 1)); // July 1st
}

function extractKickoff(match: SeasonMatch): string | null {
  return format(new Date(match.timestamp), "HH:mm");
}

function buildTeamMatchSample(match: SeasonMatch, teamId: string): TeamMatchSample | null {
  const role = match.homeTeamId === teamId ? "home" : match.awayTeamId === teamId ? "away" : null;
  if (!role) return null;
  return { ...match, role };
}

function pickLastMatches(matches: TeamMatchSample[], beforeTimestamp: number, limitCount: number) {
  return matches
    .filter(
      (match) =>
        match.timestamp < beforeTimestamp &&
        match.homeScore !== null &&
        match.awayScore !== null &&
        match.status !== "pre",
    )
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, limitCount);
}

function computePoints(scored: number, conceded: number) {
  if (scored > conceded) return 3;
  if (scored === conceded) return 1;
  return 0;
}

function aggregateMatches(collection: TeamMatchSample[]) {
  if (collection.length === 0) {
    return {
      points: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      cleanSheets: 0,
      failedToScore: 0,
      bothTeamsScored: 0,
      over15: 0,
      over25: 0,
      scoredThreePlus: 0,
      concededThreePlus: 0,
    };
  }

  return collection.reduce(
    (acc, match) => {
      if (match.homeScore === null || match.awayScore === null) return acc;
      const scored = match.role === "home" ? match.homeScore : match.awayScore;
      const conceded = match.role === "home" ? match.awayScore : match.homeScore;
      acc.points += computePoints(scored, conceded);
      acc.goalsFor += scored;
      acc.goalsAgainst += conceded;
      if (conceded === 0) acc.cleanSheets += 1;
      if (scored === 0) acc.failedToScore += 1;
      if (scored > 0 && conceded > 0) acc.bothTeamsScored += 1;
      if (scored + conceded >= 2) acc.over15 += 1;
      if (scored + conceded >= 3) acc.over25 += 1;
      if (scored >= 3) acc.scoredThreePlus += 1;
      if (conceded >= 3) acc.concededThreePlus += 1;
      return acc;
    },
    {
      points: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      cleanSheets: 0,
      failedToScore: 0,
      bothTeamsScored: 0,
      over15: 0,
      over25: 0,
      scoredThreePlus: 0,
      concededThreePlus: 0,
    },
  );
}

function computeTeamStats(teamId: string, teamName: string, matches: SeasonMatch[], cutoffTimestamp: number): TeamStats {
  const samples: TeamMatchSample[] = matches
    .map((match) => buildTeamMatchSample(match, teamId))
    .filter((sample): sample is TeamMatchSample => Boolean(sample));

  const lastMatches = pickLastMatches(samples, cutoffTimestamp, 12);
  const lastFive = lastMatches.slice(0, 5);
  const homeMatches = pickLastMatches(
    samples.filter((match) => match.role === "home"),
    cutoffTimestamp,
    10,
  );
  const awayMatches = pickLastMatches(
    samples.filter((match) => match.role === "away"),
    cutoffTimestamp,
    10,
  );

  const totals = aggregateMatches(lastMatches);
  const totalsLastFive = aggregateMatches(lastFive);
  const homeTotals = aggregateMatches(homeMatches);
  const awayTotals = aggregateMatches(awayMatches);

  const scoringRun = (() => {
    let run = 0;
    for (const match of lastMatches) {
      if (match.homeScore === null || match.awayScore === null) continue;
      const scored = match.role === "home" ? match.homeScore : match.awayScore;
      if (scored > 0) run += 1;
      else break;
    }
    return run;
  })();

  const totalGames = lastMatches.length || 1;
  const totalHomeGames = homeMatches.length || 1;
  const totalAwayGames = awayMatches.length || 1;

  const goalsForAvg = totals.goalsFor / totalGames;
  const goalsAgainstAvg = totals.goalsAgainst / totalGames;

  return {
    teamId,
    teamName,
    lastMatches,
    homeMatches,
    awayMatches,
    sampleSize: lastMatches.length,
    homeSampleSize: homeMatches.length,
    awaySampleSize: awayMatches.length,
    formPoints: totals.points,
    formPoints5: totalsLastFive.points,
    pointsPerGame: totals.points / totalGames,
    goalsForAvg,
    goalsAgainstAvg,
    goalDifferenceAvg: goalsForAvg - goalsAgainstAvg,
    cleanSheetRate: totals.cleanSheets / totalGames,
    failedToScoreRate: totals.failedToScore / totalGames,
    bothTeamsScoredRate: totals.bothTeamsScored / totalGames,
    over15Rate: totals.over15 / totalGames,
    over25Rate: totals.over25 / totalGames,
    scoredThreePlusCount: totals.scoredThreePlus,
    concededThreePlusCount: totals.concededThreePlus,
    scoringRun,
    homePointsPerGame: homeTotals.points / totalHomeGames,
    awayPointsPerGame: awayTotals.points / totalAwayGames,
    homeGoalsForAvg: homeTotals.goalsFor / totalHomeGames,
    awayGoalsForAvg: awayTotals.goalsFor / totalAwayGames,
    homeGoalsAgainstAvg: homeTotals.goalsAgainst / totalHomeGames,
    awayGoalsAgainstAvg: awayTotals.goalsAgainst / totalAwayGames,
  };
}

function buildHeadToHead(matches: SeasonMatch[], homeId: string, awayId: string, cutoffTimestamp: number): HeadToHeadSummary {
  const relevant = matches
    .filter(
      (match) =>
        match.timestamp < cutoffTimestamp &&
        ((match.homeTeamId === homeId && match.awayTeamId === awayId) ||
          (match.homeTeamId === awayId && match.awayTeamId === homeId)) &&
        match.homeScore !== null &&
        match.awayScore !== null,
    )
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 6);

  if (relevant.length === 0) {
    return {
      total: 0,
      homeWins: 0,
      awayWins: 0,
      draws: 0,
      avgGoals: 0,
      lastMeetings: [],
    };
  }

  let homeWins = 0;
  let awayWins = 0;
  let draws = 0;
  let goals = 0;

  for (const match of relevant) {
    const homeScore = match.homeScore ?? 0;
    const awayScore = match.awayScore ?? 0;
    goals += homeScore + awayScore;

    if (match.homeTeamId === homeId) {
      if (homeScore > awayScore) homeWins += 1;
      else if (homeScore < awayScore) awayWins += 1;
      else draws += 1;
    } else {
      if (homeScore > awayScore) awayWins += 1;
      else if (homeScore < awayScore) homeWins += 1;
      else draws += 1;
    }
  }

  return {
    total: relevant.length,
    homeWins,
    awayWins,
    draws,
    avgGoals: goals / relevant.length,
    lastMeetings: relevant,
  };
}

function buildReasoning(ctx: MatchContext): PredictionReasoning {
  const { headToHead, homeStats, awayStats, homeStanding, awayStanding } = ctx;

  const h2hSummary =
    headToHead.total === 0
      ? "Limited recent H2H data available."
      : `${headToHead.total} recent meetings: ${headToHead.homeWins}-${headToHead.draws}-${headToHead.awayWins}, avg ${headToHead.avgGoals.toFixed(
          1,
        )} goals.`;

  const formSummary = `${homeStats.teamName} points ${(homeStats.formPoints5 / 15 * 100).toFixed(0)}% vs ${
    awayStats.teamName
  } ${(awayStats.formPoints5 / 15 * 100).toFixed(0)}% over last five.`;

  const standingsSummary =
    homeStanding && awayStanding
      ? ` Table: ${homeStanding.rank ?? "?"} (${homeStanding.points ?? "?"} pts) vs ${awayStanding.rank ?? "?"} (${awayStanding.points ?? "?"} pts).`
      : "";
  const homeAwaySummary = `${homeStats.teamName} home PPG ${homeStats.homePointsPerGame.toFixed(2)}, ${
    awayStats.teamName
  } away PPG ${awayStats.awayPointsPerGame.toFixed(2)}.${standingsSummary ? ` ${standingsSummary}` : ""}`;

  const goalTrends = `${homeStats.teamName} goals for/against ${homeStats.goalsForAvg.toFixed(2)}/${homeStats.goalsAgainstAvg.toFixed(
    2,
  )}, ${awayStats.teamName} ${awayStats.goalsForAvg.toFixed(2)}/${awayStats.goalsAgainstAvg.toFixed(2)}. BTTS ${
    Math.round(homeStats.bothTeamsScoredRate * 100)
  }% vs ${Math.round(awayStats.bothTeamsScoredRate * 100)}%.`;

  return {
    h2h: h2hSummary,
    recentForm: formSummary,
    homeAway: homeAwaySummary,
    goalTrends,
  };
}

function evaluateCandidates(ctx: MatchContext): CandidatePrediction[] {
  const candidates: CandidatePrediction[] = [];
  const { homeStats, awayStats, headToHead, homeStanding, awayStanding } = ctx;

  const rankGap =
    homeStanding?.rank && awayStanding?.rank ? awayStanding.rank - homeStanding.rank : 0;
  const tableGapDescription = homeStanding?.rank && awayStanding?.rank ? `${homeStanding.rank} vs ${awayStanding.rank}` : "n/a";
  const formGap = homeStats.pointsPerGame - awayStats.pointsPerGame;
  const awayFormGap = awayStats.pointsPerGame - homeStats.pointsPerGame;
  const h2hBias =
    headToHead.total > 0 ? (headToHead.homeWins - headToHead.awayWins) / headToHead.total : 0;
  const awayH2HBias =
    headToHead.total > 0 ? (headToHead.awayWins - headToHead.homeWins) / headToHead.total : 0;

  // Double chance 1X
  {
    let score = 60;
    const factors: string[] = [];
    if (formGap > 0.3) {
      score += 8;
      factors.push(`Home form edge ${formGap.toFixed(2)} PPG.`);
    }
    if (homeStats.homePointsPerGame > 2) {
      score += 10;
      factors.push(`Home PPG ${homeStats.homePointsPerGame.toFixed(2)}.`);
    }
    if (awayStats.awayPointsPerGame < 1.2) {
      score += 6;
      factors.push(`Away PPG ${awayStats.awayPointsPerGame.toFixed(2)}.`);
    }
    if (homeStats.cleanSheetRate > 0.4) {
      score += 4;
      factors.push(`Clean sheet ${(homeStats.cleanSheetRate * 100).toFixed(0)}%.`);
    }
    if (awayStats.failedToScoreRate > 0.35) {
      score += 4;
      factors.push(`Opp failed to score ${(awayStats.failedToScoreRate * 100).toFixed(0)}%.`);
    }
    if (rankGap > 3) {
      score += 5;
      factors.push(`Table advantage (${tableGapDescription}).`);
    }
    if (h2hBias > 0.2) {
      score += 3;
      factors.push(`Positive H2H.`);
    }
    score = clamp(score, 55, 88);
    if (score >= 65) {
      candidates.push({
        score,
        market: "double_chance_1x",
        label: "Double Chance: 1X",
        sportyBetLabel: "SportyBet - Double Chance (1X)",
        confidenceFactors: factors,
      });
    }
  }

  // Double chance X2
  {
    let score = 60;
    const factors: string[] = [];
    if (awayFormGap > 0.3) {
      score += 8;
      factors.push(`Away form edge ${awayFormGap.toFixed(2)} PPG.`);
    }
    if (awayStats.awayPointsPerGame > 2) {
      score += 10;
      factors.push(`Away PPG ${awayStats.awayPointsPerGame.toFixed(2)}.`);
    }
    if (homeStats.homePointsPerGame < 1.2) {
      score += 6;
      factors.push(`Home PPG ${homeStats.homePointsPerGame.toFixed(2)}.`);
    }
    if (awayStats.cleanSheetRate > 0.35) {
      score += 4;
      factors.push(`Away clean sheet ${(awayStats.cleanSheetRate * 100).toFixed(0)}%.`);
    }
    if (homeStats.failedToScoreRate > 0.3) {
      score += 4;
      factors.push(`Home failed to score ${(homeStats.failedToScoreRate * 100).toFixed(0)}%.`);
    }
    if (rankGap < -3) {
      score += 5;
      factors.push(`Table advantage (${tableGapDescription}).`);
    }
    if (awayH2HBias > 0.2) {
      score += 3;
      factors.push(`H2H favours travellers.`);
    }
    score = clamp(score, 55, 88);
    if (score >= 65) {
      candidates.push({
        score,
        market: "double_chance_x2",
        label: "Double Chance: X2",
        sportyBetLabel: "SportyBet - Double Chance (X2)",
        confidenceFactors: factors,
      });
    }
  }

  // Double chance 12
  {
    let score = 55;
    const drawRate = (homeStats.failedToScoreRate + awayStats.failedToScoreRate) / 2;
    const averageBTTS = (homeStats.bothTeamsScoredRate + awayStats.bothTeamsScoredRate) / 2;
    const combinedOver15 = (homeStats.over15Rate + awayStats.over15Rate) / 2;
    const factors: string[] = [];
    if (averageBTTS > 0.6) {
      score += 8;
      factors.push(`BTTS ${(averageBTTS * 100).toFixed(0)}%.`);
    }
    if (combinedOver15 > 0.8) {
      score += 10;
      factors.push(`Over 1.5 ${(combinedOver15 * 100).toFixed(0)}%.`);
    }
    if (drawRate < 0.2) {
      score += 5;
      factors.push(`Low draw incidence.`);
    }
    if (Math.abs(formGap) > 0.4) {
      score += 4;
      factors.push(`Form disparity ${formGap.toFixed(2)} PPG.`);
    }
    score = clamp(score, 55, 82);
    if (score >= 66) {
      candidates.push({
        score,
        market: "double_chance_12",
        label: "Double Chance: 12",
        sportyBetLabel: "SportyBet - Double Chance (12)",
        confidenceFactors: factors,
      });
    }
  }

  // Home over 0.5
  {
    if (homeStats.sampleSize >= 5 && awayStats.sampleSize >= 5 && homeStats.goalsForAvg >= 1.1 && awayStats.awayGoalsAgainstAvg >= 1.0) {
      let score = 55;
      const factors: string[] = [];
      const scoringRate = 1 - homeStats.failedToScoreRate;
      if (scoringRate > 0.85) {
        score += 12;
        factors.push(`Home scored ${(scoringRate * 100).toFixed(0)}% recently.`);
      } else if (scoringRate > 0.75) {
        score += 6;
        factors.push(`Home scored ${(scoringRate * 100).toFixed(0)}% of matches.`);
      } else {
        score -= 5;
      }
      if (homeStats.homeGoalsForAvg >= 1.7) {
        score += 7;
        factors.push(`Home avg goals ${homeStats.homeGoalsForAvg.toFixed(2)}.`);
      }
      if (awayStats.awayGoalsAgainstAvg >= 1.3) {
        score += 6;
        factors.push(`Away concede ${awayStats.awayGoalsAgainstAvg.toFixed(2)}.`);
      }
      if (awayStats.cleanSheetRate < 0.2) {
        score += 4;
        factors.push(`Away clean sheet ${(awayStats.cleanSheetRate * 100).toFixed(0)}%.`);
      }
      if (headToHead.avgGoals > 2.6) {
        score += 3;
        factors.push(`H2H avg goals ${headToHead.avgGoals.toFixed(1)}.`);
      }
      score = clamp(score, 55, 88);
      if (score >= 70) {
        candidates.push({
          score,
          market: "home_over_0_5",
          label: "Home Team Over 0.5 Goals",
          sportyBetLabel: "SportyBet - Home Team Over 0.5",
          confidenceFactors: factors,
        });
      }
    }
  }

  // Away over 0.5
  {
    if (homeStats.sampleSize >= 5 && awayStats.sampleSize >= 5 && awayStats.goalsForAvg >= 1.05 && homeStats.homeGoalsAgainstAvg >= 1.0) {
      let score = 55;
      const factors: string[] = [];
      const scoringRate = 1 - awayStats.failedToScoreRate;
      if (scoringRate > 0.82) {
        score += 12;
        factors.push(`Away scored ${(scoringRate * 100).toFixed(0)}% recently.`);
      } else if (scoringRate > 0.72) {
        score += 6;
        factors.push(`Away scored ${(scoringRate * 100).toFixed(0)}% of matches.`);
      } else {
        score -= 5;
      }
      if (awayStats.awayGoalsForAvg >= 1.5) {
        score += 7;
        factors.push(`Away avg goals ${awayStats.awayGoalsForAvg.toFixed(2)}.`);
      }
      if (homeStats.homeGoalsAgainstAvg >= 1.2) {
        score += 6;
        factors.push(`Home concede ${homeStats.homeGoalsAgainstAvg.toFixed(2)}.`);
      }
      if (homeStats.cleanSheetRate < 0.25) {
        score += 4;
        factors.push(`Home clean sheet ${(homeStats.cleanSheetRate * 100).toFixed(0)}%.`);
      }
      if (headToHead.avgGoals > 2.6) {
        score += 3;
        factors.push(`High scoring H2H profile.`);
      }
      score = clamp(score, 55, 88);
      if (score >= 70) {
        candidates.push({
          score,
          market: "away_over_0_5",
          label: "Away Team Over 0.5 Goals",
          sportyBetLabel: "SportyBet - Away Team Over 0.5",
          confidenceFactors: factors,
        });
      }
    }
  }

  // Over 1.5 goals
  {
    let score = 58;
    const factors: string[] = [];
    const combinedGoalsAvg = homeStats.goalsForAvg + awayStats.goalsForAvg;
    const combinedAgainst = homeStats.goalsAgainstAvg + awayStats.goalsAgainstAvg;
    const combinedBTTS = (homeStats.bothTeamsScoredRate + awayStats.bothTeamsScoredRate) / 2;
    const combinedOver15 = (homeStats.over15Rate + awayStats.over15Rate) / 2;
    if (combinedGoalsAvg > 3) {
      score += 10;
      factors.push(`Combined scoring avg ${combinedGoalsAvg.toFixed(2)}.`);
    }
    if (combinedAgainst > 2.5) {
      score += 6;
      factors.push(`Combined concessions ${combinedAgainst.toFixed(2)}.`);
    }
    if (combinedOver15 > 0.75) {
      score += 8;
      factors.push(`Over 1.5 ${(combinedOver15 * 100).toFixed(0)}%.`);
    }
    if (combinedBTTS > 0.6) {
      score += 4;
      factors.push(`BTTS ${(combinedBTTS * 100).toFixed(0)}%.`);
    }
    if (headToHead.avgGoals > 2.8) {
      score += 3;
      factors.push(`H2H avg goals ${headToHead.avgGoals.toFixed(1)}.`);
    }
    score = clamp(score, 58, 86);
    if (score >= 68) {
      candidates.push({
        score,
        market: "over_1_5",
        label: "Over 1.5 Goals",
        sportyBetLabel: "SportyBet - Over 1.5 Goals",
        confidenceFactors: factors,
      });
    }
  }

  // Over 0.5 goals
  {
    let score = 55;
    const factors: string[] = [];
    const combinedScoring =
      (1 - homeStats.failedToScoreRate + (1 - awayStats.failedToScoreRate)) / 2;
    const combinedOver05Rate = (homeStats.over15Rate + awayStats.over15Rate) / 2;
    if (combinedScoring > 0.9) {
      score += 8;
      factors.push(`Scoring rate ${(combinedScoring * 100).toFixed(0)}%.`);
    }
    if (combinedOver05Rate > 0.85) {
      score += 10;
      factors.push(`High goals consistency.`);
    }
    if (homeStats.cleanSheetRate < 0.3 && awayStats.cleanSheetRate < 0.3) {
      score += 5;
      factors.push(`Defences concede regularly.`);
    }
    score = clamp(score, 55, 82);
    if (score >= 67) {
      candidates.push({
        score,
        market: "over_0_5",
        label: "Over 0.5 Goals",
        sportyBetLabel: "SportyBet - Over 0.5 Goals",
        confidenceFactors: factors,
      });
    }
  }

  // Team under 2.5 (home)
  {
    if (homeStats.sampleSize >= 5 && awayStats.sampleSize >= 5) {
      let score = 60;
      const factors: string[] = [];
      if (homeStats.scoredThreePlusCount <= 1) {
        score += 8;
        factors.push("Home side rarely reaches 3+ goals.");
      }
      if (homeStats.goalsForAvg < 1.5) {
        score += 8;
        factors.push(`Home avg goals ${homeStats.goalsForAvg.toFixed(2)}.`);
      }
      if (awayStats.goalsAgainstAvg < 1.2) {
        score += 6;
        factors.push(`Opp concede ${awayStats.goalsAgainstAvg.toFixed(2)}.`);
      }
      if (awayStats.cleanSheetRate > 0.35) {
        score += 5;
        factors.push(`Opp clean sheet ${(awayStats.cleanSheetRate * 100).toFixed(0)}%.`);
      }
      score = clamp(score, 58, 86);
      if (score >= 70) {
        candidates.push({
          score,
          market: "team_under_2_5_home",
          label: "Home Team Under 2.5 Goals",
          sportyBetLabel: "SportyBet - Home Team Under 2.5 Goals",
          confidenceFactors: factors,
        });
      }
    }
  }

  // Team under 2.5 (away)
  {
    if (homeStats.sampleSize >= 5 && awayStats.sampleSize >= 5) {
      let score = 60;
      const factors: string[] = [];
      if (awayStats.scoredThreePlusCount <= 1) {
        score += 8;
        factors.push("Away side rarely reaches 3+ goals.");
      }
      if (awayStats.goalsForAvg < 1.4) {
        score += 8;
        factors.push(`Away avg goals ${awayStats.goalsForAvg.toFixed(2)}.`);
      }
      if (homeStats.goalsAgainstAvg < 1.1) {
        score += 6;
        factors.push(`Home concede ${homeStats.goalsAgainstAvg.toFixed(2)}.`);
      }
      if (homeStats.cleanSheetRate > 0.33) {
        score += 5;
        factors.push(`Home clean sheet ${(homeStats.cleanSheetRate * 100).toFixed(0)}%.`);
      }
      score = clamp(score, 58, 86);
      if (score >= 70) {
        candidates.push({
          score,
          market: "team_under_2_5_away",
          label: "Away Team Under 2.5 Goals",
          sportyBetLabel: "SportyBet - Away Team Under 2.5 Goals",
          confidenceFactors: factors,
        });
      }
    }
  }

  return candidates;
}

function buildPrediction(ctx: MatchContext, candidate: CandidatePrediction, dayIndex: number): PredictionPick {
  const matchDate = parseISO(ctx.match.date);
  const formattedDate = format(matchDate, "EEEE, dd MMMM yyyy");
  const kickoff = extractKickoff(ctx.match);
  const reasons = buildReasoning(ctx);

  return {
    id: `${ctx.match.id}-${candidate.market}`,
    dayIndex,
    matchDate: ctx.match.date,
    formattedDate,
    kickoffTime: kickoff,
    match: `${ctx.match.homeTeam} vs ${ctx.match.awayTeam}`,
    league: ctx.leagueName,
    leagueSlug: ctx.leagueSlug,
    predictionLabel: candidate.label,
    market: candidate.market,
    sportyBetMarket: candidate.sportyBetLabel,
    confidence: Math.round(candidate.score),
    reasons,
    rawConfidenceFactors: candidate.confidenceFactors,
  };
}

function sortPredictions(predictions: PredictionPick[]): PredictionPick[] {
  return predictions.sort((a, b) => b.confidence - a.confidence);
}

async function loadLeagueDataset(league: LeagueConfig, futureStart: Date, end: Date, now: Date): Promise<LeagueDataset> {
  const approxStart = guessSeasonStart(now);
  const historyEndRaw = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const historyEnd = historyEndRaw < approxStart ? approxStart : historyEndRaw;
  const [pastData, futureData, standings] = await Promise.all([
    fetchScoreboardRange(league.slug, approxStart, historyEnd).catch(() => ({ matches: [], leagueName: league.name })),
    fetchScoreboardRange(league.slug, futureStart, end).catch(() => ({ matches: [], leagueName: league.name })),
    fetchLeagueStandings(league.slug),
  ]);

  const leagueName = futureData.leagueName || pastData.leagueName || league.name;
  const matches = [...pastData.matches, ...futureData.matches];

  const history = matches.filter(
    (match) =>
      match.timestamp < now.getTime() && match.homeScore !== null && match.awayScore !== null && match.status !== "pre",
  );

  const upcoming = matches.filter(
    (match) =>
      match.timestamp >= now.getTime() &&
      match.timestamp <= end.getTime() &&
      (match.status === "pre" || match.status === "in"),
  );

  return {
    league,
    leagueName,
    matches,
    history,
    upcoming,
    standings,
  };
}

async function buildMatchContext(match: SeasonMatch, dataset: LeagueDataset): Promise<MatchContext | null> {
  const cutoff = match.timestamp;
  const homeStats = computeTeamStats(match.homeTeamId, match.homeTeam, dataset.history, cutoff);
  const awayStats = computeTeamStats(match.awayTeamId, match.awayTeam, dataset.history, cutoff);
  if (homeStats.sampleSize < 3 || awayStats.sampleSize < 3) {
    return null;
  }
  const headToHead = buildHeadToHead(dataset.history, match.homeTeamId, match.awayTeamId, cutoff);
  const homeStanding = dataset.standings.find((item) => item.teamId === match.homeTeamId);
  const awayStanding = dataset.standings.find((item) => item.teamId === match.awayTeamId);

  return {
    match,
    leagueName: dataset.leagueName,
    leagueSlug: dataset.league.slug,
    homeStats,
    awayStats,
    headToHead,
    homeStanding,
    awayStanding,
  };
}

type ScheduledMatch = {
  match: SeasonMatch;
  dataset: LeagueDataset;
};

export async function generateDailyPredictions(days = 30, minPerDay = 5): Promise<DailyPredictionSet[]> {
  const now = new Date();
  const startDate = addDays(now, 1);
  const end = addDays(startDate, days - 1);
  const leagueDatasets: LeagueDataset[] = await Promise.all(
    LEAGUES.map((league) =>
      REQUEST_LIMITER(() => loadLeagueDataset(league, startDate, end, now).catch((error) => {
        console.warn(`Skipping league ${league.name}: ${(error as Error).message}`);
        return null;
      })),
    ),
  ).then((results) => results.filter((dataset): dataset is LeagueDataset => dataset !== null));

  const matchesByDate = new Map<string, ScheduledMatch[]>();
  for (const dataset of leagueDatasets) {
    for (const match of dataset.upcoming) {
      const list = matchesByDate.get(match.date) ?? [];
      list.push({ match, dataset });
      matchesByDate.set(match.date, list);
    }
  }

  const results: DailyPredictionSet[] = [];

  for (let offset = 0; offset < days; offset += 1) {
    const targetDate = addDays(startDate, offset);
    const key = format(targetDate, "yyyy-MM-dd");
    const entries = (matchesByDate.get(key) ?? []).sort((a, b) => a.match.timestamp - b.match.timestamp);
    if (entries.length === 0) continue;

    const dayPredictions: PredictionPick[] = [];

    await Promise.all(
      entries.map(({ match, dataset }) =>
        REQUEST_LIMITER(async () => {
          const ctx = await buildMatchContext(match, dataset);
          if (!ctx) return;
          const candidates = evaluateCandidates(ctx);
          if (candidates.length === 0) return;
          const best = candidates.sort((a, b) => b.score - a.score)[0];
          if (!best) return;
          dayPredictions.push(buildPrediction(ctx, best, offset + 1));
        }),
      ),
    );

    const sorted = sortPredictions(dayPredictions);
    if (sorted.length === 0) continue;

    const limited = sorted.slice(0, Math.max(minPerDay, Math.min(sorted.length, 12)));
    const averageConfidence = limited.reduce((sum, item) => sum + item.confidence, 0) / limited.length;

    results.push({
      dayIndex: offset + 1,
      matchDate: key,
      formattedDate: format(targetDate, "EEEE, dd MMMM yyyy"),
      averageConfidence: Math.round(averageConfidence),
      predictions: limited,
    });
  }

  return results;
}
