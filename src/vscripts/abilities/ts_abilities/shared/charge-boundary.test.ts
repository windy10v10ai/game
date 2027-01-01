import { getChargeBoundaryPoint } from './charge-boundary';

const point = (x: number, y: number, z = 0) => ({ x, y, z }) as Vector;
const facing = point(1, 0);
const traversable = jest.fn<boolean, [Vector]>();
const blocked = jest.fn<boolean, [Vector]>();

beforeAll(() => {
  Object.assign(globalThis, {
    Vector: point,
    GetWorldMinX: () => -1000,
    GetWorldMaxX: () => 1000,
    GetWorldMinY: () => -500,
    GetWorldMaxY: () => 500,
    GetGroundPosition: (position: Vector) => position,
    GridNav: { IsTraversable: traversable, IsBlocked: blocked },
  });
});

beforeEach(() => {
  traversable.mockReturnValue(true);
  blocked.mockReturnValue(false);
});

it('passes an oblique click along the same line to the first map edge', () => {
  const boundary = getChargeBoundaryPoint(point(-100, 100), point(-75, 150), facing);
  expect(boundary.x).toBeCloseTo(100);
  expect(boundary.y).toBeCloseTo(500);
});

it('can turn back across the full map when already at the edge', () => {
  const boundary = getChargeBoundaryPoint(point(1000, 120), point(950, 120), facing);
  expect(boundary).toEqual(point(-1000, 120));
});

it('uses the horizontal facing when the click is directly under the hero', () => {
  const origin = point(-20, 10);
  expect(getChargeBoundaryPoint(origin, point(-20, 10, 100), point(0, -1))).toEqual(
    point(-20, -500),
  );
  expect(getChargeBoundaryPoint(origin, origin, point(0, 0))).toEqual(origin);
});

it('finds open edge terrain beyond an intervening cliff and skips blocked cells', () => {
  traversable.mockImplementation(({ x }) => x < 200 || (x >= 800 && x < 950));
  blocked.mockImplementation(({ x }) => x > 900);
  const edge = getChargeBoundaryPoint(point(0, 30), point(100, 30), facing);
  expect(edge.x).toBeGreaterThanOrEqual(800);
  expect(edge.x).toBeLessThanOrEqual(900);
  expect(edge.y).toBe(30);
});
