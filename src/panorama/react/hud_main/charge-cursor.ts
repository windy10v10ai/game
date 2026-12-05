let polling: ScheduleID | undefined;
let lastPoint: [number, number, number] | undefined;
let chargingHero: EntityIndex | undefined;

function sendCursor(): void {
  const hero = chargingHero;
  if (hero === undefined) return;
  const point = GameUI.GetScreenWorldPosition(GameUI.GetCursorPosition());
  if (point && (lastPoint?.[0] !== point[0] || lastPoint[1] !== point[1])) {
    lastPoint = point;
    GameEvents.SendCustomGameEventToServer('spirit_breaker_charge_cursor', {
      hero,
      x: point[0],
      y: point[1],
    });
  }
  polling = $.Schedule(1 / 30, sendCursor);
}

GameEvents.Subscribe('spirit_breaker_charge_tracking', ({ hero, active }) => {
  if (!active && chargingHero !== hero) return;
  if (polling !== undefined) $.CancelScheduled(polling);
  polling = undefined;
  lastPoint = undefined;
  chargingHero = active ? hero : undefined;
  if (active) sendCursor();
});

export {};
