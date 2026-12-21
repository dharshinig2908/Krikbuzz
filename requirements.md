# Product requirements — Krikbuzz Live

## Goal
Create a professional, mobile-first cricket match centre inspired by the supplied Krikbuzz Live reference. Fans should be able to keep the live match open and understand the score, recent play, and match outlook at a glance.

## Required experience
- A clean branded match-centre dashboard with responsive desktop and mobile layouts.
- A continuously running demo match identified as `demo`, advancing by at least one delivery every three seconds and looping as a live sample rather than presenting a completed static score.
- A live scoreboard with batting/bowling context, innings state, target, required rate, and last-over delivery chips.
- Ball-by-ball commentary with recent events and simple Scorecard / Commentary / Stats navigation.
- Team win-prediction percentages with an interactive fan prediction action.
- A fan leaderboard and interactive match chat.
- An “Ask the match” panel that answers grounded demo questions about current play.
- Real-time server updates through a WebSocket hub, with HTTP refresh fallback.

## Experience and visual direction
- Premium sports-product styling: deep navy, warm white, fresh yellow/lime accents, stadium photography, confident typography, purposeful motion, and strong contrast.
- The supplied screenshot is the primary content/style reference; avoid copying its visible page layout literally.
- Sample/demo data must be clearly identified as demo data, not presented as an actual live fixture.

## Demo boundaries
- Guest participation is for the demo only. Do not ask for or store passwords or sensitive personal information.
- Demo chat, fan votes, leaderboard entries, and match state may be held in server memory and are not durable across server restarts.
- No external live-score provider, real account system, or LLM-backed answer service was requested; “Ask the match” can use deterministic answers grounded in the current demo state.
- No public publication was requested.
