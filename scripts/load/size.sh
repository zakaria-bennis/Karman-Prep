#!/bin/bash
# Holds the local Supabase (all its containers together) to the processor and memory of one of its sizes,
# on this machine only. Needs root, docker and cgroup v1.
#   size.sh <nano|micro|small|medium|large|free> [burst|steady]      free takes the limits off again
# The speed of their disks is not copied. Figures: supabase.com/docs/guides/platform/compute-and-disk. The small sizes have two shared processors for a
# while and then only a part of them: "steady" is what is left when that credit is used up.
set -e
DB=${DB:-supabase_db_karman-student}; REST=${REST:-supabase_rest_karman-student}
#      processors(%) steady(%) memory(MB) connections shared_buffers(MB)
case $1 in
  nano)   row="200 10 512 60 128" ;;
  micro)  row="200 20 1024 60 256" ;;
  small)  row="200 40 2048 90 512" ;;
  medium) row="200 40 4096 120 1024" ;;
  large)  row="200 200 8192 160 2048" ;;
  free)   row="-1 -1 -1 100 128" ;;
  *) echo "which size?"; exit 2 ;;
esac
read -r cpu steady memory connections buffers <<< "$row"
[ "$2" = steady ] && cpu=$steady
C=/sys/fs/cgroup
echo -1 > $C/cpu/docker/cpu.cfs_quota_us
echo -1 > $C/memory/docker/memory.limit_in_bytes
if [ "$NO_RESTART" != 1 ]; then
  docker exec $DB psql -U supabase_admin -d postgres -qc "alter system set max_connections = $connections" \
    -c "alter system set shared_buffers = '${buffers}MB'" -c "alter system set effective_cache_size = '$((buffers * 3))MB'"
  docker restart $DB > /dev/null
  until docker exec $DB pg_isready -U postgres -q; do sleep 0.5; done
  docker restart $REST > /dev/null
  echo 3 > /proc/sys/vm/drop_caches
fi
[ "$memory" != -1 ] && echo "${memory}M" > $C/memory/docker/memory.limit_in_bytes
[ "$cpu" != -1 ] && echo $((cpu * 1000)) > $C/cpu/docker/cpu.cfs_quota_us
echo "$1 ${2:-burst}: processors ${cpu}%, memory ${memory} MB, $connections connections"
