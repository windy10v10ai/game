-- Hero win-rate gap in percentage points, after removing difficulty, version and player skill.
-- Player skill = the same player's gap on OTHER heroes at difficulty +-1, shrunk by 10 games.
-- se is clustered by player; the 95% interval is about +-2 se.
-- verdict is computed from unrounded values.
-- Set the version range in the BETWEEN below.
WITH g AS (
  SELECT steam_id p, hero_name h, difficulty d, version v, CAST(is_winner AS INT64) w
  FROM game_data.game_end_players
  WHERE steam_id > 0 AND route = 'proxy' AND player_count = 1 AND difficulty BETWEEN 1 AND 8
    AND SAFE_CAST(REGEXP_EXTRACT(version, r'^v(\d+\.\d+)') AS FLOAT64) BETWEEN 6.01 AND 99
),
r AS (SELECT *, w - AVG(w) OVER (PARTITION BY v, d) gap FROM g),
phd AS (SELECT p, h, d, SUM(gap) s, COUNT(*) n FROM r GROUP BY p, h, d),
skill AS (
  SELECT a.p, a.h, a.d,
    COALESCE(SUM(IF(b.h != a.h, b.s, 0)), 0) / (COALESCE(SUM(IF(b.h != a.h, b.n, 0)), 0) + 10) k
  FROM phd a JOIN phd b ON b.p = a.p AND ABS(b.d - a.d) <= 1
  GROUP BY a.p, a.h, a.d
),
q AS (SELECT r.p, r.h, r.w, r.gap - k.k adj FROM r JOIN skill k USING (p, h, d)),
m AS (SELECT h, AVG(adj) mean, AVG(w) win, COUNT(*) n,
  COUNT(*) / SUM(COUNT(*)) OVER () pick FROM q GROUP BY h),
c AS (SELECT q.h, q.p, SUM(q.adj - m.mean) e FROM q JOIN m USING (h) GROUP BY q.h, q.p)
SELECT m.h hero, m.n games, ROUND(100 * m.pick, 2) pick_pct,
  ROUND(100 * m.win, 1) win_pct, ROUND(100 * m.mean, 2) adjusted_gap,
  ROUND(100 * s.se, 2) se,
  CASE
    WHEN m.pick >= 0.01 AND m.mean >= 0.015 AND m.mean > 2 * s.se THEN 'nerf'
    WHEN m.mean <= -0.05 AND m.mean < -2 * s.se THEN 'buff'
  END verdict
FROM m JOIN (SELECT h, SQRT(SUM(e * e)) / ANY_VALUE(n) se FROM c JOIN m USING (h) GROUP BY h) s USING (h)
WHERE m.n >= 150
ORDER BY adjusted_gap DESC;
