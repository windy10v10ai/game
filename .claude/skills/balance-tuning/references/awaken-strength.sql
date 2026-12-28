-- Awakened vs not awakened, per hero, in percentage points. Gap is adjusted as in hero-strength.sql.
-- pair_diff compares the same player on the same hero, so it is not skewed by veterans owning awakenings.
-- Row ALL is the average over heroes with an awakening. z_* = difference from ALL divided by its
-- player-clustered standard error; clear lists the gaps beyond
-- +-2 (unrounded), and pair only with 30 or more players.
-- Free-trial heroes have no recent not-awakened games: start from an older version to get them.
WITH g AS (
  SELECT steam_id p, hero_name h, difficulty d, version v, IF(awaken > 0, 1, 0) a, CAST(is_winner AS INT64) w
  FROM game_data.game_end_players
  WHERE steam_id > 0 AND route = 'proxy' AND player_count = 1 AND difficulty BETWEEN 1 AND 8
    AND SAFE_CAST(REGEXP_EXTRACT(version, r'^v(\d+\.\d+)') AS FLOAT64) BETWEEN 5.60 AND 99
),
r AS (SELECT *, w - AVG(w) OVER (PARTITION BY v, d) gap FROM g),
phd AS (SELECT p, h, d, SUM(gap) s, COUNT(*) n FROM r GROUP BY p, h, d),
skill AS (
  SELECT a.p, a.h, a.d,
    COALESCE(SUM(IF(b.h != a.h, b.s, 0)), 0) / (COALESCE(SUM(IF(b.h != a.h, b.n, 0)), 0) + 10) k
  FROM phd a JOIN phd b ON b.p = a.p AND ABS(b.d - a.d) <= 1
  GROUP BY a.p, a.h, a.d
),
heroes AS (SELECT h FROM r GROUP BY h HAVING SUM(a) >= 30),
q0 AS (
  SELECT r.p, r.h, r.a, r.gap, r.gap - k.k adj
  FROM r JOIN skill k USING (p, h, d) JOIN heroes USING (h)
),
q AS (
  SELECT * FROM q0
  UNION ALL
  SELECT p, 'ALL', a, gap, adj FROM q0
),
m AS (SELECT h, a, AVG(adj) mean, COUNT(*) n FROM q GROUP BY h, a),
-- e = each player's share of the mean's error. Heroes and ALL share players, so the se of the
-- difference has to be built from the per-player difference, not from two separate se values.
i AS (
  SELECT q.h, q.a, q.p, SUM(q.adj - m.mean) / ANY_VALUE(m.n) e
  FROM q JOIN m USING (h, a) GROUP BY q.h, q.a, q.p
),
s AS (
  SELECT i.h, i.a, SQRT(GREATEST(0, SUM(i.e * i.e - 2 * i.e * t.e) + ANY_VALUE(v.var))) se
  FROM i JOIN (SELECT * FROM i WHERE h = 'ALL') t USING (a, p)
  JOIN (SELECT a, SUM(e * e) var FROM i WHERE h = 'ALL' GROUP BY a) v USING (a)
  WHERE i.h != 'ALL' GROUP BY i.h, i.a
),
-- Pairs are built per real hero, then pooled for ALL.
pr AS (
  SELECT p, h, AVG(IF(a = 1, gap, NULL)) - AVG(IF(a = 0, gap, NULL)) df, SUM(a) * SUM(1 - a) / COUNT(*) wt
  FROM q0 GROUP BY p, h HAVING SUM(a) BETWEEN 1 AND COUNT(*) - 1
),
x AS (SELECT p, h, df, wt FROM pr UNION ALL SELECT p, 'ALL', df, wt FROM pr),
pm AS (SELECT h, SUM(wt * df) / SUM(wt) mean, SUM(wt) sw, COUNT(DISTINCT p) players FROM x GROUP BY h),
pi AS (
  SELECT x.h, x.p, SUM(x.wt * (x.df - pm.mean)) / ANY_VALUE(pm.sw) e
  FROM x JOIN pm USING (h) GROUP BY x.h, x.p
),
ps AS (
  SELECT pi.h, SQRT(GREATEST(0, SUM(pi.e * pi.e - 2 * pi.e * t.e)
    + (SELECT SUM(e * e) FROM pi WHERE h = 'ALL'))) se
  FROM pi JOIN (SELECT * FROM pi WHERE h = 'ALL') t USING (p)
  WHERE pi.h != 'ALL' GROUP BY pi.h
),
o AS (
  SELECT m.h,
    MAX(IF(m.a = 0, m.n, NULL)) n0, MAX(IF(m.a = 0, m.mean, NULL)) g0, MAX(IF(m.a = 0, s.se, NULL)) s0,
    MAX(IF(m.a = 1, m.n, NULL)) n1, MAX(IF(m.a = 1, m.mean, NULL)) g1, MAX(IF(m.a = 1, s.se, NULL)) s1,
    MAX(pm.players) players, MAX(pm.mean) pd, MAX(IF(pm.players >= 2, ps.se, NULL)) sp
  FROM m LEFT JOIN s USING (h, a) LEFT JOIN pm USING (h) LEFT JOIN ps USING (h)
  GROUP BY m.h
),
z AS (
  SELECT o.*, o.pd - t.pd dp,
    SAFE_DIVIDE(o.g0 - t.g0, o.s0) z0, SAFE_DIVIDE(o.g1 - t.g1, o.s1) z1,
    SAFE_DIVIDE(o.pd - t.pd, o.sp) zp
  FROM o CROSS JOIN (SELECT * FROM o WHERE h = 'ALL') t
)
SELECT h hero,
  n0 games_not, ROUND(100 * g0, 1) gap_not, ROUND(z0, 1) z_not,
  n1 games_awakened, ROUND(100 * g1, 1) gap_awakened, ROUND(z1, 1) z_awakened,
  players pair_players, ROUND(100 * pd, 1) pair_diff,
  ROUND(100 * dp, 1) pair_vs_all, ROUND(100 * sp, 1) pair_vs_all_se, ROUND(zp, 1) z_pair,
  ARRAY_TO_STRING([
    IF(ABS(z0) > 2, IF(z0 > 0, 'not+', 'not-'), NULL),
    IF(ABS(z1) > 2, IF(z1 > 0, 'awakened+', 'awakened-'), NULL),
    IF(ABS(zp) > 2 AND players >= 30, IF(zp > 0, 'pair+', 'pair-'), NULL)
  ], ' ') clear
FROM z
ORDER BY gap_awakened DESC;
