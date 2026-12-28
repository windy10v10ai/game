-- Awakened vs not awakened, per hero, in percentage points. Gap is adjusted as in hero-strength.sql.
-- pair_diff compares the same player on the same hero, so it is not skewed by veterans owning awakenings.
-- Row ALL is the typical awakening gain. se is clustered by player; the 95% interval is about +-2 se.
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
q0 AS (SELECT r.p, r.h, r.a, r.gap, r.gap - k.k adj FROM r JOIN skill k USING (p, h, d)),
q AS (
  SELECT * FROM q0 WHERE h IN (SELECT h FROM q0 GROUP BY h HAVING SUM(a) >= 30)
  UNION ALL
  SELECT p, 'ALL', a, gap, adj FROM q0 WHERE h IN (SELECT h FROM q0 GROUP BY h HAVING SUM(a) >= 30)
),
m AS (SELECT h, a, AVG(adj) mean, COUNT(*) n FROM q GROUP BY h, a),
s AS (
  SELECT h, a, SQRT(SUM(e * e)) / ANY_VALUE(n) se
  FROM (SELECT q.h, q.a, q.p, SUM(q.adj - m.mean) e, ANY_VALUE(m.n) n FROM q JOIN m USING (h, a) GROUP BY q.h, q.a, q.p)
  GROUP BY h, a
),
-- Pairs are built per real hero, then pooled for ALL.
pr AS (
  SELECT p, h, AVG(IF(a = 1, gap, NULL)) - AVG(IF(a = 0, gap, NULL)) df, SUM(a) * SUM(1 - a) / COUNT(*) wt
  FROM q0 GROUP BY p, h HAVING SUM(a) BETWEEN 1 AND COUNT(*) - 1
),
x AS (SELECT p, h, df, wt FROM pr UNION ALL SELECT p, 'ALL', df, wt FROM pr),
pm AS (SELECT h, SUM(wt * df) / SUM(wt) mean, SUM(wt) sw FROM x GROUP BY h),
ps AS (
  SELECT h, SQRT(SUM(e * e)) se
  FROM (SELECT x.h, x.p, SUM(x.wt * (x.df - pm.mean)) / ANY_VALUE(pm.sw) e FROM x JOIN pm USING (h) GROUP BY x.h, x.p)
  GROUP BY h
)
SELECT m.h hero,
  MAX(IF(m.a = 0, m.n, NULL)) games_not, ROUND(100 * MAX(IF(m.a = 0, m.mean, NULL)), 1) gap_not,
  ROUND(100 * MAX(IF(m.a = 0, s.se, NULL)), 1) se_not,
  MAX(IF(m.a = 1, m.n, NULL)) games_awakened, ROUND(100 * MAX(IF(m.a = 1, m.mean, NULL)), 1) gap_awakened,
  ROUND(100 * MAX(IF(m.a = 1, s.se, NULL)), 1) se_awakened,
  ROUND(MAX(pm.sw)) pair_size, ROUND(100 * MAX(pm.mean), 1) pair_diff, ROUND(100 * MAX(ps.se), 1) pair_se
FROM m JOIN s USING (h, a) LEFT JOIN pm USING (h) LEFT JOIN ps USING (h)
GROUP BY m.h
ORDER BY gap_awakened DESC;
