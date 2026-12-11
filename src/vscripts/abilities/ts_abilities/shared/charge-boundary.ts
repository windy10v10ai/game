const HALF_NAV_CELL = 32;

export function getChargeBoundaryPoint(
  origin: Vector,
  point: Vector,
  fallbackDirection: Vector,
): Vector {
  let dx = point.x - origin.x;
  let dy = point.y - origin.y;
  if (dx === 0 && dy === 0) {
    dx = fallbackDirection.x;
    dy = fallbackDirection.y;
  }
  const length = Math.sqrt(dx * dx + dy * dy);
  if (length === 0) return origin;
  dx /= length;
  dy /= length;

  const xEdge = dx > 0 ? GetWorldMaxX() : GetWorldMinX();
  const yEdge = dy > 0 ? GetWorldMaxY() : GetWorldMinY();
  const xDistance = dx === 0 ? Infinity : (xEdge - origin.x) / dx;
  const yDistance = dy === 0 ? Infinity : (yEdge - origin.y) / dy;

  // The world bounds include impassable terrain. Work inward so cliffs along the charge never shorten it.
  for (let distance = Math.min(xDistance, yDistance); distance > 0; distance -= HALF_NAV_CELL) {
    const position = Vector(origin.x + dx * distance, origin.y + dy * distance, origin.z);
    if (GridNav.IsTraversable(position) && !GridNav.IsBlocked(position)) {
      return GetGroundPosition(position, undefined);
    }
  }
  return origin;
}
