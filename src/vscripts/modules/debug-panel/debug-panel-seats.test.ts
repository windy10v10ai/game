import { DebugSeatTracker, SeatProbe } from './debug-panel-seats';

const RADIANT = 2 as DotaTeam;
const DIRE = 3 as DotaTeam;

interface SlotState {
  team: DotaTeam;
  connected: boolean;
}

function createProbe(slots: Map<PlayerID, SlotState>): SeatProbe {
  return {
    isValidPlayerId: (id) => slots.has(id),
    getTeam: (id) => slots.get(id)?.team ?? (-1 as DotaTeam),
    hasPlayer: (id) => slots.get(id)?.connected ?? false,
  };
}

describe('DebugSeatTracker', () => {
  it('excludes disconnected fake seats retained on a full team so a new bot can reuse them', () => {
    const tracker = new DebugSeatTracker();
    const slots = new Map<PlayerID, SlotState>([
      [13 as PlayerID, { team: RADIANT, connected: false }],
    ]);
    const probe = createProbe(slots);

    expect(tracker.hasCapacity(RADIANT, 10, 10, probe)).toBe(false);

    tracker.markFreed(RADIANT, 13 as PlayerID);
    expect(tracker.getOccupiedSeats(RADIANT, 10, probe)).toBe(9);
    expect(tracker.hasCapacity(RADIANT, 10, 10, probe)).toBe(true);
    expect(tracker.hasCapacity(DIRE, 10, 10, probe)).toBe(false);

    slots.set(13 as PlayerID, { team: RADIANT, connected: true });
    tracker.markOccupied(13 as PlayerID);
    expect(tracker.getOccupiedSeats(RADIANT, 10, probe)).toBe(10);
    expect(tracker.hasCapacity(RADIANT, 10, 10, probe)).toBe(false);
  });

  it('tracks multiple freed seats and prunes seats reconnected outside the tracker', () => {
    const tracker = new DebugSeatTracker();
    const slots = new Map<PlayerID, SlotState>([
      [13 as PlayerID, { team: RADIANT, connected: false }],
      [14 as PlayerID, { team: RADIANT, connected: false }],
    ]);
    const probe = createProbe(slots);

    tracker.markFreed(RADIANT, 13 as PlayerID);
    tracker.markFreed(RADIANT, 14 as PlayerID);
    expect(tracker.getOccupiedSeats(RADIANT, 10, probe)).toBe(8);

    // Engine reuses slot 13 without markOccupied having been called first.
    slots.set(13 as PlayerID, { team: RADIANT, connected: true });
    expect(tracker.getOccupiedSeats(RADIANT, 10, probe)).toBe(9);

    // Once pruned, disconnecting slot 13 again outside the panel does not resurrect it.
    slots.set(13 as PlayerID, { team: RADIANT, connected: false });
    expect(tracker.getOccupiedSeats(RADIANT, 10, probe)).toBe(9);
  });

  it('prunes seats that the engine actually removed or reassigned to another team', () => {
    const tracker = new DebugSeatTracker();
    const slots = new Map<PlayerID, SlotState>([
      [13 as PlayerID, { team: DIRE, connected: false }],
    ]);
    const probe = createProbe(slots);

    tracker.markFreed(RADIANT, 13 as PlayerID);
    tracker.markFreed(RADIANT, 14 as PlayerID);

    // Slot 13 moved to Dire, slot 14 is no longer valid -> neither reduces Radiant's count.
    expect(tracker.getOccupiedSeats(RADIANT, 9, probe)).toBe(9);
  });

  it('moves a freed seat cleanly if the same PlayerID is later freed on the other team', () => {
    const tracker = new DebugSeatTracker();
    const slots = new Map<PlayerID, SlotState>([
      [13 as PlayerID, { team: DIRE, connected: false }],
    ]);
    const probe = createProbe(slots);

    tracker.markFreed(RADIANT, 13 as PlayerID);
    tracker.markFreed(DIRE, 13 as PlayerID);

    expect(tracker.getOccupiedSeats(RADIANT, 10, probe)).toBe(10);
    expect(tracker.getOccupiedSeats(DIRE, 10, probe)).toBe(9);
  });

  it('hands out a freed seat once it has a player again, even on the other team, and only once', () => {
    const tracker = new DebugSeatTracker();
    const slots = new Map<PlayerID, SlotState>([
      [13 as PlayerID, { team: RADIANT, connected: false }],
      [14 as PlayerID, { team: RADIANT, connected: false }],
    ]);
    const probe = createProbe(slots);

    tracker.markFreed(RADIANT, 13 as PlayerID);
    tracker.markFreed(RADIANT, 14 as PlayerID);
    expect(tracker.takeReconnectedSeat(probe)).toBeUndefined();

    slots.set(14 as PlayerID, { team: DIRE, connected: true });
    expect(tracker.takeReconnectedSeat(probe)).toBe(14);
    expect(tracker.takeReconnectedSeat(probe)).toBeUndefined();
    expect(tracker.getOccupiedSeats(RADIANT, 10, probe)).toBe(9);
  });
});
