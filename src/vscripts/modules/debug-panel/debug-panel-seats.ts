/** Tracks disconnected fake-client seats retained by PlayerResource until future spawns reuse them. */

export interface SeatProbe {
  isValidPlayerId: (this: void, playerId: PlayerID) => boolean;
  getTeam: (this: void, playerId: PlayerID) => DotaTeam;
  hasPlayer: (this: void, playerId: PlayerID) => boolean;
}

export class DebugSeatTracker {
  private readonly freedByTeam = new Map<DotaTeam, Set<PlayerID>>();

  public markFreed(team: DotaTeam, playerId: PlayerID): void {
    this.markOccupied(playerId);
    let seats = this.freedByTeam.get(team);
    if (!seats) {
      seats = new Set<PlayerID>();
      this.freedByTeam.set(team, seats);
    }
    seats.add(playerId);
  }

  public markOccupied(playerId: PlayerID): void {
    for (const seats of this.freedByTeam.values()) {
      seats.delete(playerId);
    }
  }

  /**
   * Returns the freed seat the engine has just handed to a new fake client, if any.
   * The engine may reuse a seat freed by the other team.
   */
  public takeReconnectedSeat(probe: SeatProbe): PlayerID | undefined {
    for (const seats of this.freedByTeam.values()) {
      for (const playerId of seats) {
        if (probe.isValidPlayerId(playerId) && probe.hasPlayer(playerId)) {
          seats.delete(playerId);
          return playerId;
        }
      }
    }
    return undefined;
  }

  public getOccupiedSeats(team: DotaTeam, totalSeats: number, probe: SeatProbe): number {
    const seats = this.freedByTeam.get(team);
    if (!seats || seats.size === 0) {
      return totalSeats;
    }

    let reusable = 0;
    const stale: PlayerID[] = [];
    for (const playerId of seats) {
      if (
        !probe.isValidPlayerId(playerId) ||
        probe.getTeam(playerId) !== team ||
        probe.hasPlayer(playerId)
      ) {
        stale.push(playerId);
      } else {
        reusable++;
      }
    }
    for (const playerId of stale) {
      seats.delete(playerId);
    }
    return Math.max(0, totalSeats - reusable);
  }

  public hasCapacity(
    team: DotaTeam,
    totalSeats: number,
    maxPlayers: number,
    probe: SeatProbe,
  ): boolean {
    return this.getOccupiedSeats(team, totalSeats, probe) < maxPlayers;
  }
}
