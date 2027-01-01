-- Item win-rate gap in percentage points, solo games of 20+ minutes, after removing difficulty and game length.
-- adj also removes player skill (the same player's gap in games without the item, shrunk by 10 games).
-- same_p compares the same player with and without the item. se is clustered by player.
-- Finished late-game items are inflated because winning players get more gold: compare items of similar
-- price with each other, never read a gap as the item's own effect.
-- Set the version range in the BETWEEN below.
-- One game can arrive as several rows, each with part of the items, so rows are merged per player and game first.
WITH u AS (
  SELECT custom_match_id c, version v, difficulty d, steam_id p, hero_name h, dota_time_msec t,
    LOGICAL_OR(is_win) w, LEAST(DIV(dota_time_msec, 300000), 12) b,
    ARRAY_CONCAT_AGG(ARRAY(SELECT item_name FROM UNNEST(items))) items
  FROM game_data.hero_item_usage
  WHERE steam_id > 0 AND player_count = 1 AND difficulty BETWEEN 1 AND 8 AND dota_time_msec >= 1200000
    AND SAFE_CAST(REGEXP_EXTRACT(version, r'^v(\d+\.\d+)') AS FLOAT64) BETWEEN 6.01 AND 99
  GROUP BY c, v, d, p, h, t
),
r AS (SELECT *, CAST(w AS INT64) - AVG(CAST(w AS INT64)) OVER (PARTITION BY d, b) gap FROM u),
pt AS (SELECT p, SUM(gap) s, COUNT(*) n FROM r GROUP BY p),
i AS (SELECT DISTINCT r.c, r.v, r.p, r.d, r.h, r.t, r.gap, x FROM r, UNNEST(items) x),
pi AS (SELECT p, x, SUM(gap) s, COUNT(*) n FROM i GROUP BY p, x),
z AS (SELECT pi.x, pi.p, pi.s, pi.n, (pt.s - pi.s) / (pt.n - pi.n + 10) k, pt.n - pi.n o,
  SAFE_DIVIDE(pt.s - pi.s, pt.n - pi.n) om FROM pi JOIN pt USING (p)),
a AS (SELECT x, SUM(n) n, SUM(s - n * k) / SUM(n) adj, SUM(s) / SUM(n) raw,
   SUM(IF(o > 0, (s / n - om) * n * o / (n + o), 0)) / NULLIF(SUM(n * o / (n + o)), 0) same_p,
   COUNTIF(o > 0) pairs FROM z GROUP BY x)
SELECT a.x, a.n, ROUND(100 * a.n / (SELECT COUNT(*) FROM u), 1) pick, ROUND(100 * raw, 2) raw, ROUND(100 * adj, 2) adj,
  ROUND(100 * (SELECT SQRT(SUM(POW(z.s - z.n * z.k - z.n * a.adj, 2))) FROM z WHERE z.x = a.x) / a.n, 2) se,
  ROUND(100 * same_p, 2) same_p, pairs
FROM a WHERE a.n >= 400 ORDER BY adj DESC
