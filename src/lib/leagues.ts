export type LeagueConfig = {
  slug: string;
  name: string;
  shortName: string;
  country: string;
  priority: number;
};

export const LEAGUES: LeagueConfig[] = [
  { slug: "eng.1", name: "English Premier League", shortName: "Premier League", country: "England", priority: 1 },
  { slug: "eng.2", name: "English Championship", shortName: "Championship", country: "England", priority: 1 },
  { slug: "eng.3", name: "English League One", shortName: "League One", country: "England", priority: 1 },
  { slug: "eng.4", name: "English League Two", shortName: "League Two", country: "England", priority: 2 },
  { slug: "esp.1", name: "Spanish La Liga", shortName: "La Liga", country: "Spain", priority: 1 },
  { slug: "esp.2", name: "Spanish La Liga 2", shortName: "La Liga 2", country: "Spain", priority: 1 },
  { slug: "bel.1", name: "Belgian Pro League", shortName: "Pro League", country: "Belgium", priority: 1 },
  { slug: "tur.1", name: "Turkish Super Lig", shortName: "Super Lig", country: "Turkey", priority: 1 },
  { slug: "tur.2", name: "Turkish 1. Lig", shortName: "1. Lig", country: "Turkey", priority: 2 },
  { slug: "ger.1", name: "German Bundesliga", shortName: "Bundesliga", country: "Germany", priority: 2 },
  { slug: "ger.2", name: "German 2. Bundesliga", shortName: "2. Bundesliga", country: "Germany", priority: 2 },
  { slug: "ita.1", name: "Italian Serie A", shortName: "Serie A", country: "Italy", priority: 2 },
  { slug: "ita.2", name: "Italian Serie B", shortName: "Serie B", country: "Italy", priority: 2 },
  { slug: "fra.1", name: "French Ligue 1", shortName: "Ligue 1", country: "France", priority: 2 },
  { slug: "fra.2", name: "French Ligue 2", shortName: "Ligue 2", country: "France", priority: 2 },
  { slug: "ned.1", name: "Dutch Eredivisie", shortName: "Eredivisie", country: "Netherlands", priority: 2 },
  { slug: "ned.2", name: "Dutch Eerste Divisie", shortName: "Eerste Divisie", country: "Netherlands", priority: 2 },
  { slug: "por.1", name: "Portuguese Primeira Liga", shortName: "Primeira Liga", country: "Portugal", priority: 2 },
  { slug: "sco.1", name: "Scottish Premiership", shortName: "Scottish Premiership", country: "Scotland", priority: 3 },
  { slug: "sco.2", name: "Scottish Championship", shortName: "Scottish Championship", country: "Scotland", priority: 3 },
  { slug: "sui.1", name: "Swiss Super League", shortName: "Swiss Super League", country: "Switzerland", priority: 3 },
  { slug: "aut.1", name: "Austrian Bundesliga", shortName: "Austrian Bundesliga", country: "Austria", priority: 3 },
  { slug: "den.1", name: "Danish Superliga", shortName: "Superliga", country: "Denmark", priority: 3 },
  { slug: "gre.1", name: "Greek Super League", shortName: "Super League Greece", country: "Greece", priority: 3 },
  { slug: "swe.1", name: "Swedish Allsvenskan", shortName: "Allsvenskan", country: "Sweden", priority: 3 },
  { slug: "nor.1", name: "Norwegian Eliteserien", shortName: "Eliteserien", country: "Norway", priority: 3 },
  { slug: "cyp.1", name: "Cypriot First Division", shortName: "Cypriot 1st", country: "Cyprus", priority: 3 },
  { slug: "uefa.champions", name: "UEFA Champions League", shortName: "Champions League", country: "Europe", priority: 2 },
  { slug: "uefa.europa", name: "UEFA Europa League", shortName: "Europa League", country: "Europe", priority: 2 },
  { slug: "usa.1", name: "Major League Soccer", shortName: "MLS", country: "USA", priority: 3 },
  { slug: "mex.1", name: "Liga MX", shortName: "Liga MX", country: "Mexico", priority: 3 },
  { slug: "arg.1", name: "Argentine Primera División", shortName: "Liga Profesional", country: "Argentina", priority: 3 },
  { slug: "bra.1", name: "Brazilian Série A", shortName: "Brasileirão", country: "Brazil", priority: 3 },
  { slug: "jpn.1", name: "J1 League", shortName: "J1 League", country: "Japan", priority: 3 },
  { slug: "aus.1", name: "A-League", shortName: "A-League", country: "Australia", priority: 3 },
].sort((a, b) => a.priority - b.priority);
