import { afterEach, describe, expect, it } from "vitest";
import { MatchCenter } from "./match-center";

describe("Krikbuzz demo match", () => {
  let match: MatchCenter | undefined;

  afterEach(() => {
    match?.dispose();
    match = undefined;
  });

  it("advances one shared ball and updates score, overs, and commentary", () => {
    match = new MatchCenter(false);
    const before = match.snapshot();

    match.advanceOneBall();

    const after = match.snapshot();
    expect(after.id).toBe("demo");
    expect(after.score).toBe(before.score + 1);
    expect(after.overs).toBe("14.4");
    expect(after.commentary[0].outcome).toBe("1 run");
    expect(after.bowler.overs).toBe("3.4");
  });

  it("starts a fresh demo cycle at the chase boundary instead of staying finished", () => {
    match = new MatchCenter(false);

    for (let ball = 0; ball < 120; ball += 1) match.advanceOneBall();

    const state = match.snapshot();
    expect(state.cycle).toBeGreaterThan(1);
    expect(state.overs).not.toBe("20.0");
    expect(state.ballsRemaining).toBeGreaterThan(0);
    expect(state.required).toBeGreaterThan(0);
  });

  it("replaces a fan's prediction instead of counting duplicate votes", () => {
    match = new MatchCenter(false);

    const firstVote = match.addVote("fan-1", "India");
    const updatedVote = match.addVote("fan-1", "Australia");

    expect(updatedVote.total).toBe(firstVote.total);
    expect(updatedVote.yourPick).toBe("Australia");
    expect(updatedVote.India + updatedVote.Australia).toBe(100);
  });

  it("answers match questions from the current demo state", () => {
    match = new MatchCenter(false);
    match.advanceOneBall();

    expect(match.ask("What do India need to win?")).toContain("38 from 32 balls");
  });
});
