export type MatchStatus = "pre" | "in" | "post" | "unknown";

export type SeasonMatch = {
  id: string;
  date: string;
  timestamp: number;
  leagueSlug: string;
  leagueName: string;
  season: string;
  homeTeamId: string;
  homeTeam: string;
  awayTeamId: string;
  awayTeam: string;
  homeScore: number | null;
  awayScore: number | null;
  status: MatchStatus;
  venue?: string | null;
};

export type TeamMatchSample = SeasonMatch & {
  role: "home" | "away";
};

export type TeamStats = {
  teamId: string;
  teamName: string;
  lastMatches: TeamMatchSample[];
  homeMatches: TeamMatchSample[];
  awayMatches: TeamMatchSample[];
  sampleSize: number;
  homeSampleSize: number;
  awaySampleSize: number;
  formPoints: number;
  formPoints5: number;
  pointsPerGame: number;
  goalsForAvg: number;
  goalsAgainstAvg: number;
  goalDifferenceAvg: number;
  cleanSheetRate: number;
  failedToScoreRate: number;
  bothTeamsScoredRate: number;
  over15Rate: number;
  over25Rate: number;
  scoredThreePlusCount: number;
  concededThreePlusCount: number;
  scoringRun: number;
  homePointsPerGame: number;
  awayPointsPerGame: number;
  homeGoalsForAvg: number;
  awayGoalsForAvg: number;
  homeGoalsAgainstAvg: number;
  awayGoalsAgainstAvg: number;
};

export type HeadToHeadSummary = {
  total: number;
  homeWins: number;
  awayWins: number;
  draws: number;
  avgGoals: number;
  lastMeetings: SeasonMatch[];
};

export type LeagueStanding = {
  teamId: string;
  teamName: string;
  rank: number | null;
  points: number | null;
  form: string | null;
  played: number | null;
  wins: number | null;
  draws: number | null;
  losses: number | null;
  goalsFor: number | null;
  goalsAgainst: number | null;
  goalDiff: number | null;
  description?: string | null;
};

export type PredictionReasoning = {
  h2h: string;
  recentForm: string;
  homeAway: string;
  goalTrends: string;
};

export type PredictionMarket =
  | "double_chance_1x"
  | "double_chance_x2"
  | "double_chance_12"
  | "over_0_5"
  | "over_1_5"
  | "over_2_5"
  | "home_over_0_5"
  | "away_over_0_5"
  | "team_under_2_5_home"
  | "team_under_2_5_away";

export type PredictionPick = {
  id: string;
  dayIndex: number;
  matchDate: string;
  formattedDate: string;
  kickoffTime?: string | null;
  match: string;
  league: string;
  leagueSlug: string;
  predictionLabel: string;
  market: PredictionMarket;
  sportyBetMarket: string;
  confidence: number;
  reasons: PredictionReasoning;
  rawConfidenceFactors: string[];
};

export type DailyPredictionSet = {
  dayIndex: number;
  matchDate: string;
  formattedDate: string;
  averageConfidence: number;
  predictions: PredictionPick[];
};
