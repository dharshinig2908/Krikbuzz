# Krikbuzz Live — Architecture & design

## Product structure
- React + TypeScript client in `client/`, served through the initialized Vite/Express application.
- Express HTTP API under `/api/match/*`, `/api/chat/*`, `/api/predictions/*`, `/api/leaderboard`, `/api/ask`, and `/api/auth/guest`.
- A Node WebSocket endpoint at `/api/ws` broadcasts match events and state changes to connected fans.
- One deterministic demo-match simulator on the backend advances the innings at a three-second cadence and exposes the same state to the API and WebSocket clients. The browser also refreshes the match on a slower HTTP interval as a resilient fallback.
- The managed MySQL resource is available, but the demo scope does not require durable match-state or fan-interaction persistence. Chat/votes remain explicitly ephemeral in process memory.
- Interactions are guest-mode demo actions. “Ask” uses deterministic, current-state-aware answers; it does not imply an external AI integration.

## Design system
- **Design movement:** Contemporary sports editorial — the clarity of a broadcast score bug combined with the warmth of a fan clubhouse.
- **Core principles:** scores lead and are instantly legible; keep supporting insights adjacent to play; bold contrast with restrained color; make every live state unmistakably live.
- **Color philosophy:** Midnight navy grounds the experience and lets numbers feel important. A warm chalk background makes long-form commentary comfortable. Volt-lime owns the brand and marks live activity or a fan action. Muted slate separates utility labels from high-signal facts.
- **Palette:** midnight `#0C1424`, ink `#101826`, chalk `#F5F6F2`, paper `#FFFFFF`, volt `#D6F36A`, muted slate `#778293`, and coral `#F07562` for dismissals/alerts.
- **Layout paradigm:** Desktop is a broadcast-console canvas with a single commanding scorecard, match content as the primary column, and a compact fan-insight rail; mobile becomes a focused vertical match stream with compact top navigation and horizontally scrollable innings tabs.
- **Signature elements:** a lime live pulse with red ball-by-ball event marker; circular delivery chips with event-specific fills; an oversized, tabular score paired with compact all-caps match metadata.
- **Interaction philosophy:** Immediate, low-friction fan participation. Updates should land in place without startling layout shifts; pressed/selected states are visible; motion communicates the delivery and score rather than decorating idle space.
- **Animation:** Subtle 180–260 ms easing for cards, tabs, and chat; a soft pulse on LIVE; brief score-number highlight on a new ball; respect reduced-motion preferences.
- **Typography system:** Space Grotesk for the expressive wordmark and section headlines, DM Sans for body/UI, with tabular numerals for scores and rates. Use a concise all-caps tracking style only for secondary labels.
- **Brand essence:** The matchday control room for fans who want the whole story between balls; spirited, clear, connected.
- **Brand voice:** Confident, cricket-literate, and never noisy. Examples: “One swing changes everything.” / “India need 39 from 33.”
- **Wordmark & logo:** A compact custom cricket-stump/ball mark paired with a bold “krikbuzz” wordmark; the final “z”/spark is highlighted in volt.
- **Signature brand color:** Volt lime `#D6F36A`.

## Project conventions
- Keep `/manus-routes.json` synchronized with client routes before starting Vite.
- Use runtime-managed `pnpm dev` on port 3000; do not start a duplicate development server in the terminal.
- No production publication is planned in this task.
