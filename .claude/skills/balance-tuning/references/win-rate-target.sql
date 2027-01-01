-- Overall win rate per game (N1-N8), split by solo and multiplayer, against the targets in SKILL.md.
-- same_player_gap compares the same player at the same difficulty in both modes, so it is not skewed
-- by who chooses to play in a party. se is clustered by player. Abandoned games are not recorded.
-- Every player reports the same game separately under its own game_id, so multiplayer rows are merged by
-- match id, version, difficulty, player count and exact duration. Solo games are one row each.
-- Set the version range in the BETWEEN below.
WITH g AS (
  SELECT steam_id p, difficulty d, IF(player_count = 1, 0, 1) m, CAST(is_winner AS INT64) w,
    IF(player_count = 1, game_id,
      FORMAT('%t', (custom_match_id, version, difficulty, player_count, dota_time_msec))) game
  FROM game_data.game_end_players
  WHERE steam_id > 0 AND route = 'proxy' AND difficulty BETWEEN 1 AND 8
    AND SAFE_CAST(REGEXP_EXTRACT(version, r'^v(\d+\.\d+)') AS FLOAT64) BETWEEN 6.01 AND 99
),
games AS (SELECT game, ANY_VALUE(m) m, MAX(w) w FROM g GROUP BY game),
pr AS (
  SELECT p, d, AVG(IF(m = 1, w, NULL)) - AVG(IF(m = 0, w, NULL)) df, SUM(m) * SUM(1 - m) / COUNT(*) wt
  FROM g GROUP BY p, d HAVING SUM(m) BETWEEN 1 AND COUNT(*) - 1
),
pm AS (SELECT SUM(wt * df) / SUM(wt) mean, SUM(wt) sw, COUNT(DISTINCT p) players FROM pr),
ps AS (
  SELECT IF(COUNT(*) >= 2, SQRT(SUM(e * e)), NULL) se
  FROM (SELECT p, SUM(wt * (df - mean)) / ANY_VALUE(sw) e FROM pr CROSS JOIN pm GROUP BY p)
)
SELECT COUNT(*) games, ROUND(100 * AVG(w), 1) win_all,
  COUNTIF(m = 0) games_solo, ROUND(100 * AVG(IF(m = 0, w, NULL)), 1) win_solo,
  COUNTIF(m = 1) games_multi, ROUND(100 * AVG(IF(m = 1, w, NULL)), 1) win_multi,
  ANY_VALUE(pm.players) pair_players, ROUND(100 * ANY_VALUE(pm.mean), 1) same_player_gap,
  ROUND(100 * ANY_VALUE(ps.se), 1) same_player_gap_se,
  ANY_VALUE(pm.players >= 30 AND ABS(pm.mean) > 0.03 AND ABS(pm.mean) > 2 * ps.se) mode_unbalanced
FROM games CROSS JOIN pm CROSS JOIN ps;
