export type BallKind = "dot" | "run" | "boundary" | "wicket" | "start";

export interface BallEvent {
  id: string;
  over: string;
  outcome: string;
  note: string;
  kind: BallKind;
  at: string;
}

export interface PlayerLine {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  overs?: string;
  conceded?: number;
  wickets?: number;
}

export interface MatchSnapshot {
  id: "demo";
  status: "LIVE";
  format: string;
  series: string;
  venue: string;
  innings: number;
  battingTeam: string;
  bowlingTeam: string;
  battingShort: string;
  bowlingShort: string;
  score: number;
  wickets: number;
  overs: string;
  target: number;
  required: number;
  ballsRemaining: number;
  runRate: number;
  requiredRate: number;
  winProbability: { India: number; Australia: number };
  batter: PlayerLine;
  nonStriker: PlayerLine;
  bowler: PlayerLine;
  recentBalls: BallEvent[];
  commentary: BallEvent[];
  updatedAt: string;
  cycle: number;
}

export interface ChatMessage {
  id: string;
  name: string;
  guestId: string;
  text: string;
  time: string;
  tone: "lime" | "sky" | "coral" | "violet";
}

export interface PredictionSnapshot {
  India: number;
  Australia: number;
  total: number;
  yourPick?: string;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  points: number;
  badge: string;
  tone: string;
}

export interface SocketMessage {
  type: "snapshot" | "ball" | "chat" | "prediction";
  data: MatchSnapshot | ChatMessage | PredictionSnapshot;
}
