-- Win-rate gap in percentage points when a drafted ability is held, against the same hero,
-- difficulty and version. Players pick from candidates, so read it as a lead, not as proof.
WITH g AS (
  SELECT hero_name h, difficulty d, version v, CAST(is_winner AS INT64) w, abilities
  FROM game_data.game_end_players
  WHERE steam_id > 0 AND route = 'proxy' AND player_count = 1 AND difficulty BETWEEN 1 AND 8
    AND SAFE_CAST(REGEXP_EXTRACT(version, r'^v(\d+\.\d+)') AS FLOAT64) >= 6.00
),
r AS (SELECT abilities, w, w - AVG(w) OVER (PARTITION BY v, d, h) gap FROM g)
SELECT ability, COUNT(*) games, ROUND(100 * AVG(w), 1) win_pct, ROUND(100 * AVG(gap), 1) gap_vs_same_hero,
  ROUND(100 * STDDEV(gap) / SQRT(COUNT(*)), 1) se
FROM r, UNNEST(abilities) ability
GROUP BY ability
HAVING games >= 150
ORDER BY gap_vs_same_hero;
