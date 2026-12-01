-- Invoke psql with -XqAt -v ON_ERROR_STOP=1 -v legacy_schema=... -f snapshot.sql.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL search_path TO pg_catalog, :"legacy_schema";
SET LOCAL timezone TO 'UTC';

SELECT json_build_object('counts', json_build_object(
  'Users', (SELECT count(*) FROM "Users"),
  'Breathes', (SELECT count(*) FROM "Breathes"),
  'DayCheckIns', (SELECT count(*) FROM "DayCheckIns"),
  'NightCheckIns', (SELECT count(*) FROM "NightCheckIns"),
  'Moods', (SELECT count(*) FROM "Moods"),
  'Origins', (SELECT count(*) FROM "Origins"),
  'Descriptions', (SELECT count(*) FROM "Descriptions"),
  'OriginPrompts', (SELECT count(*) FROM "OriginPrompts"),
  'TyPrompts', (SELECT count(*) FROM "TyPrompts")
));

SELECT json_build_object('table', 'Users', 'row', u) FROM (
  SELECT id, name, email, mute, "createdAt", "updatedAt" FROM "Users"
) u ORDER BY u.id;
SELECT json_build_object('table', 'Breathes', 'row', t) FROM "Breathes" t ORDER BY id;
SELECT json_build_object('table', 'DayCheckIns', 'row', t) FROM "DayCheckIns" t ORDER BY id;
SELECT json_build_object('table', 'NightCheckIns', 'row', t) FROM "NightCheckIns" t ORDER BY id;
SELECT json_build_object('table', 'Moods', 'row', t) FROM "Moods" t ORDER BY id;
SELECT json_build_object('table', 'Origins', 'row', t) FROM "Origins" t ORDER BY id;
SELECT json_build_object('table', 'Descriptions', 'row', t) FROM "Descriptions" t ORDER BY id;
SELECT json_build_object('table', 'OriginPrompts', 'row', t) FROM "OriginPrompts" t ORDER BY id;
SELECT json_build_object('table', 'TyPrompts', 'row', t) FROM "TyPrompts" t ORDER BY id;
COMMIT;
SELECT '{"complete":true}';
