import { format, parseISO } from "date-fns";
import { withCache } from "./cache";
import { LeagueStanding, MatchStatus, SeasonMatch } from "./types";

const API_BASE = "https://site.api.espn.com/apis";

type EspnScoreboardResponse = {
  events?: Array<{
    id: string;
    date: string;
    name: string;
    season?: {
      year?: number;
      displayName?: string;
    };
    competitions?: Array<{
      id: string;
      date?: string;
      status?: {
        type?: {
          state?: string;
          completed?: boolean;
          detail?: string;
        };
      };
      venue?: {
        fullName?: string;
      };
      competitors?: Array<{
        id: string;
        homeAway: "home" | "away";
        team: {
          id: string;
          displayName: string;
          shortDisplayName?: string;
        };
        score?: {
          value?: number;
          displayValue?: string;
        };
      }>;
    }>;
  }>;
  leagues?: Array<{
    name?: string;
    season?: {
      startDate?: string;
      displayName?: string;
    };
  }>;
};

type EspnStandingsResponse = {
  children?: Array<{
    standings?: {
      entries?: Array<{
        team: {
          id: string;
          displayName: string;
        };
        stats?: Array<{
          name: string;
          value?: number | null;
          displayValue?: string | null;
        }>;
      }>;
    };
  }>;
};

function formatDateParam(date: Date) {
  return format(date, "yyyyMMdd");
}

function mapStatus(state?: string | null): MatchStatus {
  switch (state) {
    case "pre":
      return "pre";
    case "in":
      return "in";
    case "post":
      return "post";
    default:
      return "unknown";
  }
}

function parseScore(score: unknown): number | null {
  if (score === null || score === undefined) return null;
  if (typeof score === "number") return score;
  if (typeof score === "string") {
    const parsed = Number.parseFloat(score);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (typeof score === "object") {
    const maybe = score as { value?: number; displayValue?: string | null };
    if (typeof maybe.value === "number") return maybe.value;
    if (maybe.displayValue) {
      const parsed = Number.parseFloat(maybe.displayValue);
      return Number.isFinite(parsed) ? parsed : null;
    }
  }
  return null;
}

async function fetchJson<T>(url: string): Promise<T> {
  return withCache(url, async () => {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`ESPN request failed: ${response.status} ${response.statusText}`);
    }
    return (await response.json()) as T;
  });
}

export async function fetchScoreboardRange(slug: string, start: Date, end: Date) {
  const safeStart = start <= end ? start : end;
  const safeEnd = end >= start ? end : start;
  const params = `${formatDateParam(safeStart)}-${formatDateParam(safeEnd)}`;
  const url = `${API_BASE}/site/v2/sports/soccer/${slug}/scoreboard?dates=${params}&limit=500`;
  const data = await fetchJson<EspnScoreboardResponse>(url);

  const leagueName = data.leagues?.[0]?.name ?? slug;
  const seasonStartRaw = data.leagues?.[0]?.season?.startDate ?? safeStart.toISOString();
  const seasonStart = parseISO(seasonStartRaw);
  const seasonLabel = data.leagues?.[0]?.season?.displayName ?? "";

  const matches: SeasonMatch[] = [];

  for (const event of data.events ?? []) {
    const competition = event.competitions?.[0];
    if (!competition) continue;
    const home = competition.competitors?.find((team) => team.homeAway === "home");
    const away = competition.competitors?.find((team) => team.homeAway === "away");
    if (!home || !away) continue;

    const competitionDate = competition.date ?? event.date;
    const timestamp = parseISO(competitionDate).getTime();

    matches.push({
      id: event.id,
      date: competitionDate.split("T")[0] ?? event.date.split("T")[0],
      timestamp,
      leagueSlug: slug,
      leagueName,
      season: event.season?.displayName ?? seasonLabel,
      homeTeamId: home.team.id,
      homeTeam: home.team.displayName,
      awayTeamId: away.team.id,
      awayTeam: away.team.displayName,
      homeScore: parseScore(home.score),
      awayScore: parseScore(away.score),
      status: mapStatus(competition.status?.type?.state),
      venue: competition.venue?.fullName ?? null,
    });
  }

  return { matches, leagueName, seasonStart, seasonLabel };
}

export async function fetchLeagueStandings(slug: string): Promise<LeagueStanding[]> {
  const url = `${API_BASE}/v2/sports/soccer/${slug}/standings`;
  const data = await fetchJson<EspnStandingsResponse>(url);
  const entries = data.children?.[0]?.standings?.entries ?? [];

  return entries.map((entry) => {
    const stat = (name: string) =>
      entry.stats?.find((item) => item.name === name)?.value ??
      Number.parseFloat(entry.stats?.find((item) => item.name === name)?.displayValue ?? "");

    const getDisplay = (name: string) => entry.stats?.find((item) => item.name === name)?.displayValue ?? null;

    return {
      teamId: entry.team.id,
      teamName: entry.team.displayName,
      rank: Number(stat("rank")) || null,
      points: Number(stat("points")) || null,
      form: getDisplay("streak"),
      played: Number(stat("gamesPlayed")) || null,
      wins: Number(stat("wins")) || null,
      draws: Number(stat("ties")) || null,
      losses: Number(stat("losses")) || null,
      goalsFor: Number(stat("pointsFor")) || null,
      goalsAgainst: Number(stat("pointsAgainst")) || null,
      goalDiff: Number(stat("pointDifferential")) || null,
      description: getDisplay("overall"),
    };
  });
}
