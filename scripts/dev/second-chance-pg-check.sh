#!/usr/bin/env bash
# Real-Postgres check of portal_spend_second_chance (migration 20261205120000) on the LOCAL Docker
# database only: many calls at once on one run spend at most one pass and mark one question.
# Each call is its own psql session and holds the run's row lock for 0.3 s after its call, so the
# others really wait on it. Uses synthetic rows it creates and deletes; touches nothing else.
# Usage: scripts/dev/second-chance-pg-check.sh
set -euo pipefail

DB_CONTAINER="supabase_db_karman-local"
HERE="$(cd "$(dirname "$0")/../.." && pwd)"
MIGRATION="$HERE/supabase/migrations/20261205120000_second_chance_atomic.sql"
STUDENT="synthetic_second_chance_pg"
RUN="00000000-0000-4000-8000-0000000a9c01"
Q1="invented-question-1"
Q2="invented-question-2"

docker inspect "$DB_CONTAINER" >/dev/null 2>&1 || {
  echo "✗ $DB_CONTAINER is not running (docs/overnight/local-db.md)." >&2
  exit 1
}
psql_local() {
  docker exec -i -e PGPASSWORD=postgres "$DB_CONTAINER" \
    psql -X -q -At -v ON_ERROR_STOP=1 -U postgres -h 127.0.0.1 -d postgres "$@"
}
cleanup() {
  psql_local -c "delete from quiz_runs where id = '$RUN';
    delete from portal_rewards where student_id = '$STUDENT';" >/dev/null
}
trap cleanup EXIT

psql_local <"$MIGRATION" >/dev/null
echo "migration applied (twice, to show it can be run again)"
psql_local <"$MIGRATION" >/dev/null

# a fresh unrescued skill set and N passes
reset() {
  cleanup
  psql_local -c "insert into portal_rewards (student_id, passes)
      values ('$STUDENT', jsonb_build_object('Second chance', $1));
    insert into quiz_runs (id, student_id, kind, run_key, form, snapshots)
      values ('$RUN', '$STUDENT', 'practice-set', 'invented-pg-check',
        '{\"play\": {\"mode\": \"set\", \"skillId\": \"m-circles\"}, \"sections\": []}',
        '[{\"invented\": true}]');" \
    >/dev/null
}
# one session at once per question given, each holding its transaction 0.3 s after its call;
# prints how many calls got each answer
calls() {
  local out i=0 q
  out="$(mktemp -d)"
  for q in "$@"; do
    i=$((i + 1))
    psql_local -c "begin;
      select '$q -> ' || portal_spend_second_chance('$STUDENT', '$RUN', '$q');
      select pg_sleep(0.3);
      commit;" >"$out/$i" &
  done
  wait
  cat "$out"/* | grep -v '^$' | sort | uniq -c | sed 's/^ */  /'
  rm -rf "$out"
}
ten() { for _ in $(seq 10); do echo "$1"; done; }
state() {
  psql_local -c "select 'passes left: ' || coalesce(passes ->> 'Second chance', '0')
      from portal_rewards where student_id = '$STUDENT';
    select 'rescued: ' || coalesce(form -> 'play' ->> 'rescued', '(none)')
      from quiz_runs where id = '$RUN';" | sed 's/^/  /'
}

echo "1. zero passes, ten calls at once:"
reset 0
calls $(ten "$Q1")
state

echo "2. one pass, ten calls at once:"
reset 1
start=$(date +%s)
calls $(ten "$Q1")
echo "  took $(($(date +%s) - start)) s (each call held the row 0.3 s: they ran one after another)"
state

echo "3. then a different question, with a pass held:"
psql_local -c "update portal_rewards set passes = jsonb_build_object('Second chance', 1)
  where student_id = '$STUDENT';" >/dev/null
calls "$Q2"
state

echo "4. two passes, ten calls at once, five for each of two questions:"
reset 2
calls "$Q1" "$Q2" "$Q1" "$Q2" "$Q1" "$Q2" "$Q1" "$Q2" "$Q1" "$Q2"
state

echo "5. another student's run:"
psql_local -c "select portal_spend_second_chance('synthetic_someone_else', '$RUN', '$Q1');" \
  | sed 's/^/  /'

echo "6. who may call it:"
psql_local -c "select r || ': ' || has_function_privilege(r,
    'public.portal_spend_second_chance(text, uuid, text)', 'execute')
  from unnest(array['anon', 'authenticated', 'service_role']) r;" | sed 's/^/  /'
