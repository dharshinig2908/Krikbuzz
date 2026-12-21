import { randomUUID } from "node:crypto";
import type { Express } from "express";
import type { Server as HttpServer } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import type {
  BallEvent,
  ChatMessage,
  LeaderboardEntry,
  MatchSnapshot,
  PlayerLine,
  PredictionSnapshot,
  SocketMessage,
} from "../shared/cricket";

type TeamName = "India" | "Australia";
type Vote = TeamName;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const timestamp = () => new Date().toISOString();
const cleanText = (value: unknown, max: number) =>
  String(value ?? "").replace(/<[^>]*>/g, "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);

const initialCommentary: BallEvent[] = [
  { id: "demo-1", over: "14.3", outcome: "1 run", note: "Good length outside off. Dabbed behind point and they hurry through for one.", kind: "run", at: "now" },
  { id: "demo-2", over: "14.2", outcome: "4 runs", note: "Crunched away through extra cover. That raced away before the sweeper could get across.", kind: "boundary", at: "1m" },
  { id: "demo-3", over: "14.1", outcome: "0 runs", note: "Back of a length and well defended. Cummins starts the over with pressure.", kind: "dot", at: "1m" },
  { id: "demo-4", over: "13.6", outcome: "2 runs", note: "Picked off the pads. A comfortable couple to finish the over.", kind: "run", at: "2m" },
];

export class MatchCenter {
  private ballNumber = 87;
  private bowlerBallNumber = 21;
  private sequence = 0;
  private tick = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<(message: SocketMessage) => void>();
  private votes = new Map<string, Vote>();
  private chat: ChatMessage[] = [
    { id: "fan-1", name: "boundaryline", guestId: "fan-1", text: "That cover drive had no right to be that clean.", time: "now", tone: "sky" },
    { id: "fan-2", name: "Mira S.", guestId: "fan-2", text: "39 off 33 — just one partnership away now.", time: "1m", tone: "lime" },
    { id: "fan-3", name: "theleggie", guestId: "fan-3", text: "Cummins is setting this up for a big finish.", time: "2m", tone: "violet" },
  ];
  private ballot: { India: number; Australia: number } = { India: 1052, Australia: 430 };
  private cycle = 1;
  private state: MatchSnapshot = {
    id: "demo",
    status: "LIVE",
    format: "T20 INTERNATIONAL",
    series: "T20 TOUR · MATCH 2 OF 3",
    venue: "Narendra Modi Stadium · Ahmedabad",
    innings: 2,
    battingTeam: "India",
    bowlingTeam: "Australia",
    battingShort: "IND",
    bowlingShort: "AUS",
    score: 142,
    wickets: 4,
    overs: "14.3",
    target: 181,
    required: 39,
    ballsRemaining: 33,
    runRate: 9.79,
    requiredRate: 7.09,
    winProbability: { India: 71, Australia: 29 },
    batter: { name: "S. Samson", runs: 62, balls: 38, fours: 5, sixes: 3 },
    nonStriker: { name: "S. Yadav", runs: 24, balls: 15, fours: 2, sixes: 1 },
    bowler: { name: "P. Cummins", runs: 0, balls: 0, fours: 0, sixes: 0, overs: "3.3", conceded: 31, wickets: 2 },
    recentBalls: initialCommentary.slice(0, 3),
    commentary: initialCommentary,
    updatedAt: timestamp(),
    cycle: 1,
  };

  constructor(startTimer = true) {
    // The fixture is a deliberate, clearly labelled demo. It advances on the server so
    // all connected fans see the same ball rather than running independent client timers.
    if (startTimer) {
      this.timer = setInterval(() => this.advanceOneBall(), 3000);
      this.timer.unref();
    }
  }

  dispose() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  snapshot(): MatchSnapshot {
    return structuredClone(this.state);
  }

  events(limit = 12): BallEvent[] {
    return this.state.commentary.slice(0, clamp(limit, 1, 30));
  }

  subscribe(listener: (message: SocketMessage) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(message: SocketMessage) {
    for (const listener of this.listeners) listener(message);
  }

  addChat(name: string, guestId: string, text: string): ChatMessage {
    const colors: ChatMessage["tone"][] = ["lime", "sky", "coral", "violet"];
    const message: ChatMessage = {
      id: randomUUID(),
      name: name || "Matchday fan",
      guestId: guestId || "guest",
      text,
      time: "now",
      tone: colors[Math.floor(Math.random() * colors.length)],
    };
    this.chat = [message, ...this.chat].slice(0, 60);
    this.emit({ type: "chat", data: message });
    return message;
  }

  chatMessages(): ChatMessage[] {
    return this.chat;
  }

  addVote(guestId: string, pick: Vote): PredictionSnapshot {
    const oldPick = this.votes.get(guestId);
    if (oldPick !== pick) {
      if (oldPick) this.ballot[oldPick] = Math.max(0, this.ballot[oldPick] - 1);
      this.ballot[pick] += 1;
      this.votes.set(guestId, pick);
    }
    const result = this.predictions(guestId);
    this.emit({ type: "prediction", data: result });
    return result;
  }

  predictions(guestId?: string): PredictionSnapshot {
    const total = this.ballot.India + this.ballot.Australia;
    return {
      India: Math.round((this.ballot.India / total) * 100),
      Australia: Math.round((this.ballot.Australia / total) * 100),
      total,
      yourPick: guestId ? this.votes.get(guestId) : undefined,
    };
  }

  ask(question: string): string {
    const q = question.toLowerCase();
    const m = this.state;
    const last = m.commentary[0];
    if (/last over|recent balls|last ball|just happen/.test(q)) {
      return `The latest ball was ${last.outcome.toLowerCase()} at ${last.over}: ${last.note} The recent over reads ${m.recentBalls.map(ball => ball.outcome.replace(" runs", "")).join(" · ")}.`;
    }
    if (/win|winning|chance|probab/.test(q)) {
      return `India are currently at ${m.winProbability.India}% in the fan model, with Australia at ${m.winProbability.Australia}%. India need ${m.required} from ${m.ballsRemaining} balls, so the next over could move that outlook quickly.`;
    }
    if (/need|target|chase|score|how many/.test(q)) {
      return `India are ${m.score}/${m.wickets} after ${m.overs} overs. The target is ${m.target}, so they need ${m.required} from ${m.ballsRemaining} balls at a required rate of ${m.requiredRate.toFixed(2)} per over.`;
    }
    if (/batter|batting|samson|strike/.test(q)) {
      return `${m.batter.name} is on ${m.batter.runs} from ${m.batter.balls} balls (${m.batter.fours} fours, ${m.batter.sixes} sixes). ${m.nonStriker.name} has ${m.nonStriker.runs} from ${m.nonStriker.balls}.`;
    }
    if (/bowler|cummins|wicket/.test(q)) {
      return `${m.bowler.name} has ${m.bowler.wickets}/${m.bowler.conceded} from ${m.bowler.overs} overs. India still have ${m.wickets} wickets in hand.`;
    }
    return `Live read: ${m.battingShort} are ${m.score}/${m.wickets} after ${m.overs}. ${m.batter.name} is the set batter, while ${m.bowler.name} is looking to keep the finish under control. Ask me about the chase, the last over, or a player's spell.`;
  }

  advanceOneBall() {
    this.tick += 1;
    this.sequence += 1;
    const outcomes = [1, 0, 1, 2, 0, 4, 1, 0, 2, 1, 6, 0, 1, 1, 4, 0, 2, 1, "W", 1, 0, 2, 4, 1];
    const result = outcomes[(this.tick - 1) % outcomes.length];
    let runs = typeof result === "number" ? result : 0;
    let kind: BallEvent["kind"] = runs === 0 ? "dot" : runs >= 4 ? "boundary" : "run";
    let outcome = `${runs} run${runs === 1 ? "" : "s"}`;
    let note = "Worked into the gap and they keep the strike moving.";

    if (result === "W" && this.state.wickets < 9) {
      kind = "wicket";
      outcome = "WICKET";
      note = `${this.state.batter.name} looks to clear the infield, but it carries safely to the fielder. Australia find a breakthrough.`;
      this.state.wickets += 1;
      this.state.batter = { name: "H. Pandya", runs: 8, balls: 5, fours: 1, sixes: 0 };
    } else if (runs === 4) {
      note = "Driven hard between cover and mid-off. That races away to the rope.";
      this.state.batter.fours += 1;
    } else if (runs === 6) {
      note = "HIT HIGH — and all the way! The crowd is up as it clears the sightscreen.";
      this.state.batter.sixes += 1;
    } else if (runs === 0) {
      note = "Good line, good length. The batter can't find a gap this time.";
    } else if (runs === 2) {
      note = "Punched into the deep. They turn quickly and come back for two.";
    } else {
      note = "Nudged off the pads and they scamper through for a single.";
    }

    this.state.score += runs;
    if (kind !== "wicket") {
      this.state.batter.runs += runs;
      this.state.batter.balls += 1;
      if (runs % 2 === 1) [this.state.batter, this.state.nonStriker] = [this.state.nonStriker, this.state.batter];
    }
    const currentOverBall = Number(this.state.overs.split(".")[1] ?? 0);
    const currentOverNumber = Number(this.state.overs.split(".")[0] ?? 0);
    const nextBallNumber = currentOverBall + 1;
    this.ballNumber += 1;
    this.bowlerBallNumber += 1;
    if (nextBallNumber === 6) {
      this.state.overs = `${currentOverNumber + 1}.0`;
      [this.state.batter, this.state.nonStriker] = [this.state.nonStriker, this.state.batter];
    } else {
      this.state.overs = `${currentOverNumber}.${nextBallNumber}`;
    }
    this.state.bowler.overs = `${Math.floor(this.bowlerBallNumber / 6)}.${this.bowlerBallNumber % 6}`;
    this.state.bowler.conceded = (this.state.bowler.conceded ?? 31) + runs;
    if (kind === "wicket") this.state.bowler.wickets = (this.state.bowler.wickets ?? 2) + 1;

    const [over, ball] = this.state.overs.split(".");
    const event: BallEvent = {
      id: `ball-${this.sequence}`,
      over: `${over}.${Math.max(1, Number(ball))}`,
      outcome,
      note,
      kind,
      at: "now",
    };
    this.state.commentary = [event, ...this.state.commentary].slice(0, 18);
    this.state.recentBalls = [event, ...this.state.recentBalls].slice(0, 6);

    if (this.state.score >= this.state.target || this.ballNumber >= 120) {
      this.cycle += 1;
      this.ballNumber = 0;
      this.bowlerBallNumber = 0;
      this.state.cycle = this.cycle;
      this.state.score = 0;
      this.state.wickets = 0;
      this.state.overs = "0.0";
      this.state.target = 181;
      this.state.batter = { name: "S. Samson", runs: 0, balls: 0, fours: 0, sixes: 0 };
      this.state.nonStriker = { name: "S. Yadav", runs: 0, balls: 0, fours: 0, sixes: 0 };
      this.state.bowler = { name: "P. Cummins", runs: 0, balls: 0, fours: 0, sixes: 0, overs: "0.0", conceded: 0, wickets: 0 };
      this.state.commentary = [{ id: `restart-${this.cycle}`, over: "0.0", outcome: "DEMO LOOP", note: "A fresh sample chase is underway. Follow the next ball live.", kind: "start", at: "now" }];
      this.state.recentBalls = [];
    }

    this.state.required = Math.max(0, this.state.target - this.state.score);
    this.state.ballsRemaining = Math.max(0, 120 - this.ballNumber);
    this.state.runRate = Number((this.state.score / Math.max(0.1, this.ballNumber / 6)).toFixed(2));
    this.state.requiredRate = this.state.ballsRemaining
      ? Number((this.state.required / (this.state.ballsRemaining / 6)).toFixed(2))
      : 0;
    const chance = clamp(
      Math.round(72 + (8 - this.state.requiredRate) * 2.2 - Math.max(0, this.state.wickets - 4) * 4),
      8,
      92,
    );
    this.state.winProbability = { India: chance, Australia: 100 - chance };
    this.state.updatedAt = timestamp();
    this.emit({ type: "ball", data: this.snapshot() });
  }
}

const match = new MatchCenter();
const leaderboard: LeaderboardEntry[] = [
  { rank: 1, name: "sixandout", points: 2840, badge: "Top predictor", tone: "lime" },
  { rank: 2, name: "Mira S.", points: 2615, badge: "On a streak", tone: "sky" },
  { rank: 3, name: "coverdrive_7", points: 2480, badge: "Match regular", tone: "coral" },
];

export function attachMatchCenter(app: Express, server: HttpServer) {
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    let pathname = "";
    try {
      pathname = new URL(request.url ?? "/", "http://localhost").pathname;
    } catch {
      socket.destroy();
      return;
    }
    if (pathname !== "/api/ws") return;
    wss.handleUpgrade(request, socket, head, ws => wss.emit("connection", ws, request));
  });

  wss.on("connection", ws => {
    ws.send(JSON.stringify({ type: "snapshot", data: match.snapshot() } satisfies SocketMessage));
    const unsubscribe = match.subscribe(message => {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
    });
    ws.on("close", unsubscribe);
    ws.on("error", unsubscribe);
  });

  app.post("/api/auth/guest", (req, res) => {
    const name = cleanText(req.body?.name, 18) || "Matchday fan";
    res.json({ guestId: randomUUID(), name, mode: "guest-demo" });
  });

  app.get("/api/match/:id", (req, res) => {
    if (req.params.id !== "demo") return res.status(404).json({ error: "Match not found" });
    res.json(match.snapshot());
  });
  app.get("/api/match/:id/events", (req, res) => {
    if (req.params.id !== "demo") return res.status(404).json({ error: "Match not found" });
    const limit = Number(req.query.limit ?? 12);
    res.json({ events: match.events(Number.isFinite(limit) ? limit : 12) });
  });

  app.get("/api/chat", (_req, res) => res.json({ messages: match.chatMessages() }));
  app.post("/api/chat", (req, res) => {
    const text = cleanText(req.body?.text, 240);
    if (!text) return res.status(400).json({ error: "Write a message first." });
    const name = cleanText(req.body?.name, 18) || "Matchday fan";
    const guestId = cleanText(req.body?.guestId, 80) || "guest";
    res.status(201).json({ message: match.addChat(name, guestId, text) });
  });

  app.get("/api/predictions", (req, res) => {
    res.json(match.predictions(cleanText(req.query.guestId, 80)));
  });
  app.post("/api/predictions", (req, res) => {
    const pick = req.body?.pick;
    if (pick !== "India" && pick !== "Australia") return res.status(400).json({ error: "Pick India or Australia." });
    const guestId = cleanText(req.body?.guestId, 80);
    if (!guestId) return res.status(400).json({ error: "Start a guest session before voting." });
    res.json(match.addVote(guestId, pick));
  });
  app.get("/api/leaderboard", (_req, res) => res.json({ entries: leaderboard }));

  app.post("/api/ask", (req, res) => {
    const question = cleanText(req.body?.question, 240);
    if (!question) return res.status(400).json({ error: "Ask a question about the match." });
    res.json({ answer: match.ask(question), updatedAt: match.snapshot().updatedAt });
  });
}
