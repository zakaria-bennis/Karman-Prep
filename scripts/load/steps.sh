#!/bin/bash
# Steps a crowd up on one size after another until it breaks: slowest 5% over 5 s, or one in 50 things fails.
#   steps.sh <label> <recordings> <ids folder> "<size[:steady]> ..." "<people> ..."
cd "$(dirname "$0")"
DB=${DB:-supabase_db_karman-student}
export JSON_OUT=$3/results.jsonl
for size in $4; do
  ./size.sh ${size%%:*} $([ "$size" != "${size#*:}" ] && echo steady)
  # a container that was started again can have another address
  TARGET=http://$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' ${REST:-supabase_rest_karman-student}):3000
  export TARGET
  # what the last step did is not the next one's burden; and the memory fills again as it is used
  LABEL=warm JSON_OUT= node crowd.mjs "$2" "$3" 100 25 > /dev/null
  for people in $5; do
    docker exec -i $DB psql -U postgres -q < "$3/clear.sql"
    LABEL="$1 $size" node crowd.mjs "$2" "$3" "$people" "${SECONDS_EACH:-50}" "${MIX:-evening}"
    tail -1 "$JSON_OUT" | node -e 'const r=JSON.parse(require("fs").readFileSync(0));process.exit(r.all.slow5>5000||r.all.failed>r.all.times/50||!r.all.times?1:0)' || break
  done
done
./size.sh free
