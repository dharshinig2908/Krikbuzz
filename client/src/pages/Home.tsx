import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  CircleHelp,
  Menu,
  MessageCircle,
  Radio,
  Send,
  Shield,
  Sparkles,
  Target,
  UsersRound,
  X,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type {
  BallEvent,
  ChatMessage,
  LeaderboardEntry,
  MatchSnapshot,
  PredictionSnapshot,
  SocketMessage,
} from "@shared/cricket";

const fallbackMatch: MatchSnapshot = {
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
  recentBalls: [],
  commentary: [],
  updatedAt: new Date().toISOString(),
  cycle: 1,
};

const initialMessages: ChatMessage[] = [
  { id: "fan-1", name: "boundaryline", guestId: "fan-1", text: "That cover drive had no right to be that clean.", time: "now", tone: "sky" },
  { id: "fan-2", name: "Mira S.", guestId: "fan-2", text: "39 off 33 — just one partnership away now.", time: "1m", tone: "lime" },
  { id: "fan-3", name: "theleggie", guestId: "fan-3", text: "Cummins is setting this up for a big finish.", time: "2m", tone: "violet" },
];

const initialLeaderboard: LeaderboardEntry[] = [
  { rank: 1, name: "sixandout", points: 2840, badge: "Top predictor", tone: "lime" },
  { rank: 2, name: "Mira S.", points: 2615, badge: "On a streak", tone: "sky" },
  { rank: 3, name: "coverdrive_7", points: 2480, badge: "Match regular", tone: "coral" },
];

const initialPredictions: PredictionSnapshot = { India: 71, Australia: 29, total: 1482 };

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path, { credentials: "same-origin" });
  if (!response.ok) throw new Error("Could not load match data");
  return response.json() as Promise<T>;
}

function shortOver(event: BallEvent) {
  return event.outcome === "WICKET" ? "W" : event.outcome.replace(" runs", "");
}

function TeamMark({ team, compact = false }: { team: "India" | "Australia"; compact?: boolean }) {
  return <span className={`team-mark ${team === "India" ? "mark-india" : "mark-australia"} ${compact ? "team-mark-small" : ""}`}>{team === "India" ? "IND" : "AUS"}</span>;
}

function BallChip({ event }: { event: BallEvent }) {
  return <span className={`ball-chip ball-${event.kind}`} title={`${event.over}: ${event.outcome}`}>{shortOver(event)}</span>;
}

function Home() {
  const [match, setMatch] = useState<MatchSnapshot>(fallbackMatch);
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [predictions, setPredictions] = useState<PredictionSnapshot>(initialPredictions);
  const [leaders, setLeaders] = useState<LeaderboardEntry[]>(initialLeaderboard);
  const [guestId, setGuestId] = useState("");
  const [guestName, setGuestName] = useState("Matchday fan");
  const [activeTab, setActiveTab] = useState<"commentary" | "scorecard" | "stats">("commentary");
  const [chatText, setChatText] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [asking, setAsking] = useState(false);
  const [voting, setVoting] = useState(false);
  const [socketOnline, setSocketOnline] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [errorNote, setErrorNote] = useState("");

  const loadMatch = useCallback(async () => {
    try {
      const data = await getJson<MatchSnapshot>("/api/match/demo");
      setMatch(data);
      setErrorNote("");
    } catch {
      setErrorNote("Reconnecting to the demo feed…");
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const applyInitialData = async () => {
      try {
        let id = localStorage.getItem("krikbuzz-guest-id") || "";
        let name = localStorage.getItem("krikbuzz-guest-name") || "Matchday fan";
        if (!id) {
          const guest = await fetch("/api/auth/guest", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name }),
          }).then(response => response.json());
          id = guest.guestId;
          name = guest.name;
          localStorage.setItem("krikbuzz-guest-id", id);
          localStorage.setItem("krikbuzz-guest-name", name);
        }
        if (alive) {
          setGuestId(id);
          setGuestName(name);
        }
      } catch {
        if (alive) {
          setGuestId(`local-${Math.random().toString(36).slice(2)}`);
          setErrorNote("Live feed unavailable; showing the sample score.");
        }
      }
      const [matchData, chatData, predictionData, leaderboardData] = await Promise.allSettled([
        getJson<MatchSnapshot>("/api/match/demo"),
        getJson<{ messages: ChatMessage[] }>("/api/chat"),
        getJson<PredictionSnapshot>(`/api/predictions${localStorage.getItem("krikbuzz-guest-id") ? `?guestId=${encodeURIComponent(localStorage.getItem("krikbuzz-guest-id")!)}` : ""}`),
        getJson<{ entries: LeaderboardEntry[] }>("/api/leaderboard"),
      ]);
      if (!alive) return;
      if (matchData.status === "fulfilled") setMatch(matchData.value);
      if (chatData.status === "fulfilled") setMessages(chatData.value.messages);
      if (predictionData.status === "fulfilled") setPredictions(predictionData.value);
      if (leaderboardData.status === "fulfilled") setLeaders(leaderboardData.value.entries);
    };
    void applyInitialData();
    return () => { alive = false; };
    // A single guest identity is created for this browser session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const socket = new WebSocket(`${protocol}//${window.location.host}/api/ws`);
    let alive = true;
    socket.onopen = () => alive && setSocketOnline(true);
    socket.onclose = () => alive && setSocketOnline(false);
    socket.onerror = () => alive && setSocketOnline(false);
    socket.onmessage = event => {
      try {
        const message = JSON.parse(event.data) as SocketMessage;
        if (message.type === "snapshot" || message.type === "ball") {
          setMatch(message.data as MatchSnapshot);
        } else if (message.type === "chat") {
          const incoming = message.data as ChatMessage;
          setMessages(current => [incoming, ...current.filter(item => item.id !== incoming.id)].slice(0, 18));
        } else if (message.type === "prediction") {
          setPredictions(message.data as PredictionSnapshot);
        }
      } catch {
        // Ignore a malformed frame; the HTTP refresh below remains available.
      }
    };
    const refresh = window.setInterval(() => { void loadMatch(); }, 7000);
    return () => {
      alive = false;
      window.clearInterval(refresh);
      socket.close();
    };
  }, [loadMatch]);

  const currentRunRate = useMemo(() => match.runRate.toFixed(2), [match.runRate]);
  const winningTeam = match.winProbability.India >= 50 ? "India" : "Australia";

  async function submitVote(team: "India" | "Australia") {
    if (!guestId || voting) return;
    setVoting(true);
    try {
      const result = await fetch("/api/predictions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestId, pick: team }),
      });
      if (result.ok) setPredictions(await result.json() as PredictionSnapshot);
    } catch {
      setErrorNote("Your pick could not be sent. Please try again.");
    } finally {
      setVoting(false);
    }
  }

  async function sendChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = chatText.trim();
    if (!text) return;
    setChatText("");
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, guestId: guestId || "guest", name: guestName }),
      });
      if (!response.ok) throw new Error("Chat send failed");
      const result = await response.json() as { message: ChatMessage };
      setMessages(current => [result.message, ...current.filter(item => item.id !== result.message.id)].slice(0, 18));
    } catch {
      setChatText(text);
      setErrorNote("Chat is reconnecting. Your message is still here.");
    }
  }

  async function askQuestion(prompt = question) {
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt || asking) return;
    setQuestion(cleanPrompt);
    setAsking(true);
    setAnswer("");
    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: cleanPrompt }),
      });
      const result = await response.json() as { answer?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "Try asking again.");
      setAnswer(result.answer || "The live match is updating. Ask me again in a moment.");
    } catch (error) {
      setAnswer(error instanceof Error ? error.message : "I couldn't reach the match feed. Try again.");
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="krikbuzz-app">
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="#top" aria-label="Krikbuzz Live home">
            <span className="brand-ball"><span /></span>
            <span className="brand-word">krik<span>buzz</span><i>.</i></span>
          </a>
          <nav className={`main-nav ${menuOpen ? "nav-open" : ""}`} aria-label="Main navigation">
            <a className="nav-link nav-link-active" href="#live" onClick={() => setMenuOpen(false)}><span className="nav-live-dot" />Live centre</a>
            <a className="nav-link" href="#match-pulse" onClick={() => setMenuOpen(false)}>Match pulse</a>
            <a className="nav-link" href="#fan-chat" onClick={() => setMenuOpen(false)}>Fan lounge</a>
          </nav>
          <div className="header-actions">
            <span className="guest-pill"><span className="guest-avatar">{guestName.charAt(0).toUpperCase()}</span><span>{guestName}</span><ChevronDown size={13} /></span>
            <button className="mobile-menu" aria-label={menuOpen ? "Close menu" : "Open menu"} onClick={() => setMenuOpen(value => !value)}>{menuOpen ? <X size={19} /> : <Menu size={19} />}</button>
          </div>
        </div>
      </header>

      <main id="top" className="page-shell">
        <div className="page-intro">
          <div className="intro-copy">
            <span className="eyebrow"><span className="eyebrow-line" />THE GAME, IN EVERY DETAIL</span>
            <h1>The matchday <span>never misses a beat.</span></h1>
            <p>Every ball, every read, every fan — all in one place.</p>
          </div>
          <div className={`connection-state ${socketOnline ? "is-connected" : ""}`}><span className="connection-pulse" />{socketOnline ? "LIVE CONNECTION" : "RECONNECTING"}<span className="connection-separator">·</span> <span>DEMO MATCH</span></div>
        </div>

        <section className="score-hero" id="live" aria-label="India versus Australia live score">
          <div className="hero-photo" />
          <div className="hero-shade" />
          <div className="hero-content">
            <div className="hero-topline">
              <div className="match-meta"><span className="live-tag"><span />{match.status}</span><span>{match.format}</span><span className="meta-divider">/</span><span>{match.series}</span></div>
              <span className="sample-label"><Shield size={12} /> SAMPLE FIXTURE</span>
            </div>
            <div className="hero-main">
              <div className="hero-teams">
                <div className="hero-team-name"><TeamMark team={match.battingTeam === "India" ? "India" : "Australia"} /><div><span className="team-full-name">{match.battingTeam}</span><span className="team-role">BATTING · INNINGS {match.innings}</span></div></div>
                <span className="hero-vs">VS</span>
                <div className="hero-team-name"><TeamMark team={match.bowlingTeam === "India" ? "India" : "Australia"} /><div><span className="team-full-name">{match.bowlingTeam}</span><span className="team-role">BOWLING</span></div></div>
              </div>
              <div className="hero-score-row">
                <div className="score-display"><span className="score-number">{match.score}<span className="score-wickets">/{match.wickets}</span></span><span className="score-overs">{match.overs} <i>OVERS</i><span className="overs-divider">·</span> RR {currentRunRate}</span></div>
                <div className="hero-target"><span className="target-kicker">THE CHASE</span><strong>{match.required}<small> / {match.ballsRemaining}</small></strong><span>runs needed · balls remaining</span></div>
              </div>
              <div className="hero-footer">
                <span className="venue-label"><Radio size={14} />{match.venue}</span>
                <span className="target-summary">Target <strong>{match.target}</strong> <span className="summary-dot">·</span> Req. rate <strong>{match.requiredRate.toFixed(2)}</strong></span>
              </div>
            </div>
          </div>
          <div className="hero-corner-mark" aria-hidden="true"><span /><span /><span /></div>
        </section>

        <div className="match-toolbar">
          <div className="toolbar-left"><span className="toolbar-star"><Zap size={14} fill="currentColor" /></span><span>One swing changes everything.</span><span className="toolbar-divider">/</span><span className="toolbar-muted">Ball {match.overs}</span></div>
          <a className="toolbar-link" href="#match-pulse">Match insights <ArrowRight size={14} /></a>
        </div>

        <div className="dashboard-grid">
          <div className="primary-column">
            <section className="panel score-panel" aria-labelledby="score-heading">
              <div className="panel-head">
                <div><span className="section-kicker">THE LIVE FEED</span><h2 id="score-heading">Inside the innings</h2></div>
                <div className="over-widget"><span className="over-caption">LAST SIX</span><div className="over-balls">{match.recentBalls.length ? match.recentBalls.slice(0, 6).reverse().map((ball, index) => <BallChip key={ball.id || index} event={ball} />) : <><span className="ball-chip ball-run">1</span><span className="ball-chip ball-boundary">4</span><span className="ball-chip ball-dot">0</span><span className="ball-chip ball-run">1</span><span className="ball-chip ball-dot">0</span><span className="ball-chip ball-run">1</span></>}</div></div>
              </div>

              <div className="player-strip">
                <div className="player-cell player-batter"><span className="player-icon"><Activity size={15} /></span><div><span className="player-label">AT THE CREASE <i className="strike-star">*</i></span><strong>{match.batter.name} <b>{match.batter.runs}<small> ({match.batter.balls})</small></b></strong><span className="player-detail">{match.batter.fours} fours <span>·</span> {match.batter.sixes} sixes <span>·</span> SR {match.batter.balls ? ((match.batter.runs / match.batter.balls) * 100).toFixed(1) : "0.0"}</span></div></div>
                <div className="player-cell"><span className="player-icon player-icon-muted"><UsersRound size={15} /></span><div><span className="player-label">NON-STRIKER</span><strong>{match.nonStriker.name} <b>{match.nonStriker.runs}<small> ({match.nonStriker.balls})</small></b></strong><span className="player-detail">{match.nonStriker.fours} fours <span>·</span> {match.nonStriker.sixes} sixes</span></div></div>
                <div className="player-cell bowler-cell"><span className="player-icon player-icon-warm"><Target size={15} /></span><div><span className="player-label">BOWLING</span><strong>{match.bowler.name} <b>{match.bowler.wickets}/{match.bowler.conceded}</b></strong><span className="player-detail">{match.bowler.overs} overs <span>·</span> Economy {(Number(match.bowler.conceded ?? 0) / Math.max(Number(match.bowler.overs?.split(".")[0] ?? 0) + Number(match.bowler.overs?.split(".")[1] ?? 0) / 6, 1)).toFixed(2)}</span></div></div>
              </div>

              <div className="feed-tabs" role="tablist" aria-label="Match details">
                <button role="tab" aria-selected={activeTab === "commentary"} className={activeTab === "commentary" ? "feed-tab active" : "feed-tab"} onClick={() => setActiveTab("commentary")}>Commentary <span className="tab-count">LIVE</span></button>
                <button role="tab" aria-selected={activeTab === "scorecard"} className={activeTab === "scorecard" ? "feed-tab active" : "feed-tab"} onClick={() => setActiveTab("scorecard")}>Scorecard</button>
                <button role="tab" aria-selected={activeTab === "stats"} className={activeTab === "stats" ? "feed-tab active" : "feed-tab"} onClick={() => setActiveTab("stats")}>Match stats</button>
                <span className="feed-updated"><span className="updated-dot" /> Just updated</span>
              </div>

              {activeTab === "commentary" && <div className="commentary-list" role="tabpanel">
                {(match.commentary.length ? match.commentary.slice(0, 5) : fallbackMatch.commentary).map((event, index) => <div className="commentary-row" key={event.id || index}>
                  <div className="commentary-ball-time"><span>{event.over}</span><BallChip event={event} /></div>
                  <div className="commentary-copy"><div className="commentary-head"><strong className={event.kind === "wicket" ? "wicket-text" : ""}>{event.outcome}</strong><span>{event.at}</span></div><p>{event.note}</p></div>
                  {index === 0 && <span className="now-ribbon">NOW</span>}
                </div>)}
                <div className="feed-footer"><span><span className="feed-live-pulse" />BALL-BY-BALL · AUTO-UPDATES EVERY 3 SEC</span><button onClick={() => void loadMatch()}>Refresh feed <ArrowRight size={13} /></button></div>
              </div>}

              {activeTab === "scorecard" && <div className="scorecard-view" role="tabpanel">
                <div className="innings-label"><TeamMark team={match.battingTeam === "India" ? "India" : "Australia"} compact /> <span>{match.battingTeam} innings</span><b>{match.score}/{match.wickets}</b></div>
                <div className="score-table-head"><span>BATTER</span><span>R</span><span>B</span><span>4s</span><span>6s</span><span>SR</span></div>
                {[match.batter, match.nonStriker].map((player, index) => <div className="score-table-row" key={player.name}><span>{player.name}{index === 0 && <i className="strike-star">*</i>}</span><b>{player.runs}</b><span>{player.balls}</span><span>{player.fours}</span><span>{player.sixes}</span><span>{player.balls ? ((player.runs / player.balls) * 100).toFixed(1) : "—"}</span></div>)}
                <div className="innings-label bowling-label"><Target size={14} /> <span>Australia bowling</span><b>{match.bowler.overs} overs</b></div>
                <div className="score-table-row bowler-row"><span>{match.bowler.name}</span><span>{match.bowler.wickets} wkts</span><span>{match.bowler.conceded} runs</span><span className="bowler-economy">ECON {((match.bowler.conceded ?? 0) / Math.max(Number(match.bowler.overs?.split(".")[0] ?? 0) + Number(match.bowler.overs?.split(".")[1] ?? 0) / 6, 1)).toFixed(2)}</span></div>
              </div>}

              {activeTab === "stats" && <div className="stats-view" role="tabpanel">
                <div className="stat-tile"><span>RUN RATE</span><strong>{currentRunRate}</strong><small>Runs per over</small><div className="stat-mini-bar"><i style={{ width: `${Math.min(100, match.runRate * 7)}%` }} /></div></div>
                <div className="stat-tile"><span>REQUIRED RATE</span><strong>{match.requiredRate.toFixed(2)}</strong><small>To reach {match.target}</small><div className="stat-mini-bar stat-bar-lime"><i style={{ width: `${Math.min(100, match.requiredRate * 7)}%` }} /></div></div>
                <div className="stat-tile"><span>WICKETS LEFT</span><strong>{10 - match.wickets}<small className="stat-denom"> / 10</small></strong><small>India innings</small><div className="wicket-dots">{Array.from({ length: 10 }, (_, index) => <i key={index} className={index < 10 - match.wickets ? "wicket-dot-filled" : ""} />)}</div></div>
                <div className="stat-tile"><span>PARTNERSHIP</span><strong>31<small className="stat-denom"> (18)</small></strong><small>Current stand · runs (balls)</small><div className="partnership-note"><Activity size={13} /> Building momentum</div></div>
              </div>}
            </section>

            <section className="ask-panel" aria-labelledby="ask-heading">
              <div className="ask-icon"><Sparkles size={20} /></div>
              <div className="ask-content">
                <div className="ask-title-row"><div><span className="section-kicker">YOUR PERSONAL COMMENTATOR</span><h2 id="ask-heading">Ask the match<span className="ask-period">.</span></h2></div><span className="ask-powered">MATCH-AWARE · DEMO</span></div>
                <p className="ask-subtitle">Get the read between the numbers. Ask about the chase, the players or that last over.</p>
                <div className="suggested-questions"><button onClick={() => void askQuestion("What do India need to win?")}>What do India need to win?</button><button onClick={() => void askQuestion("Who is winning right now?")}>Who has the edge?</button><button onClick={() => void askQuestion("Tell me about the last over")}>Read the last over</button></div>
                <form className="ask-form" onSubmit={event => { event.preventDefault(); void askQuestion(); }}><CircleHelp size={17} /><input aria-label="Ask a question about the match" value={question} onChange={event => setQuestion(event.target.value)} placeholder="Ask anything about this match…" maxLength={240} /><button type="submit" disabled={!question.trim() || asking}>{asking ? <span className="button-spinner" /> : <ArrowRight size={17} />}<span className="sr-only">Ask</span></button></form>
                {answer && <div className="ask-answer"><span className="answer-spark"><Sparkles size={14} /></span><div><span>THE MATCH SAYS</span><p>{answer}</p></div></div>}
              </div>
            </section>
          </div>

          <aside className="insight-rail">
            <section className="pulse-card" id="match-pulse" aria-labelledby="pulse-heading">
              <div className="pulse-top"><span className="section-kicker">THE CROWD CALL</span><span className="pulse-model"><Activity size={12} /> LIVE MODEL</span></div>
              <h2 id="pulse-heading">Who takes it<br />from here?</h2>
              <p className="pulse-summary">{winningTeam} hold the edge, but this game is still asking questions.</p>
              <div className="probability-bars">
                <div className="probability-row"><span><TeamMark team="India" compact /> India</span><strong>{predictions.India}%</strong></div><div className="prob-bar"><i className="india-prob" style={{ width: `${predictions.India}%` }} /></div>
                <div className="probability-row probability-row-aus"><span><TeamMark team="Australia" compact /> Australia</span><strong>{predictions.Australia}%</strong></div><div className="prob-bar prob-bar-aus"><i style={{ width: `${predictions.Australia}%` }} /></div>
              </div>
              <div className="pulse-foot"><span><UsersRound size={13} /> {predictions.total.toLocaleString()} fan calls</span><span>Demo fan model <CircleHelp size={12} /></span></div>
              <div className="prediction-prompt"><span>{predictions.yourPick ? "YOUR PICK IS IN" : "MAKE YOUR CALL"}</span>{predictions.yourPick ? <strong className="vote-thanks"><Check size={14} /> {predictions.yourPick} to win</strong> : <div className="prediction-actions"><button disabled={voting} onClick={() => void submitVote("India")}><span className="vote-abbr">IND</span>India</button><button disabled={voting} onClick={() => void submitVote("Australia")}><span className="vote-abbr vote-aus">AUS</span>Australia</button></div>}</div>
              <div className="demo-note"><Shield size={12} /> Fan predictions are for fun, not betting advice.</div>
            </section>

            <section className="leaderboard-card" aria-labelledby="leaderboard-heading">
              <div className="compact-card-head"><div><span className="section-kicker">FAN LEADERBOARD</span><h2 id="leaderboard-heading">Read the game.</h2></div><button className="more-button" aria-label="Leaderboard details"><ArrowUpRight size={16} /></button></div>
              <div className="leader-list">{leaders.slice(0, 3).map((person, index) => <div className="leader-row" key={person.name}><span className={`leader-rank ${index === 0 ? "rank-first" : ""}`}>{String(index + 1).padStart(2, "0")}</span><span className={`leader-avatar avatar-${person.tone}`}>{person.name.slice(0, 1).toUpperCase()}</span><div className="leader-info"><strong>{person.name}</strong><span>{person.badge}</span></div><b className="leader-points">{person.points.toLocaleString()}<small> pts</small></b></div>)}</div>
              <button className="leaderboard-link" onClick={() => document.querySelector("#fan-chat")?.scrollIntoView({ behavior: "smooth" })}>Join the fan lounge <ArrowRight size={14} /></button>
            </section>

            <section className="chat-card" id="fan-chat" aria-labelledby="chat-heading">
              <div className="compact-card-head chat-card-head"><div><span className="section-kicker">THE FAN LOUNGE <span className="chat-count">{messages.length}</span></span><h2 id="chat-heading">In the stands.</h2></div><span className="online-count"><i /> 218 here</span></div>
              <div className="chat-messages" aria-live="polite">{messages.slice(0, 4).map(message => <div className="chat-message" key={message.id}><span className={`chat-avatar chat-${message.tone}`}>{message.name.slice(0, 1).toUpperCase()}</span><div className="chat-message-content"><div className="chat-byline"><strong>{message.name}</strong><time>{message.time}</time></div><p>{message.text}</p></div></div>)}</div>
              <form className="chat-form" onSubmit={event => void sendChat(event)}><input value={chatText} onChange={event => setChatText(event.target.value)} placeholder="Say something to the fans…" maxLength={240} aria-label="Message to the fan chat" /><button type="submit" aria-label="Send message" disabled={!chatText.trim()}><Send size={15} /></button></form>
              <div className="chat-foot"><span><MessageCircle size={12} /> Keep it matchday friendly</span><span>GUEST MODE</span></div>
            </section>
          </aside>
        </div>

        <footer className="site-footer"><a className="footer-brand" href="#top"><span className="footer-mark">k.</span><span>krikbuzz</span></a><span className="footer-center">MADE FOR THE MOMENT BETWEEN BALLS.</span><span className="footer-right"><span className="footer-live-dot" />DEMO FEED <span>·</span> SESSION {match.cycle}</span></footer>
      </main>
      {errorNote && <div className="toast-note" role="status"><span className="toast-dot" />{errorNote}<button aria-label="Dismiss" onClick={() => setErrorNote("")}><X size={13} /></button></div>}
    </div>
  );
}

export default Home;
