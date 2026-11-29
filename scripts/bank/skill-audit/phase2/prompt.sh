#!/bin/sh
# prints the reader prompt for a batch name: srw-/smath- = second read, else first read
W=/private/tmp/claude-501/-Users-zakariabennis-Karman-Prep--claude-worktrees-skill-audit-1a0145/10547f4f-ae4f-4623-96cb-72b4a6cbd7c0/scratchpad/p2
n=$1
case $n in
 srw-*) sed "s/SEC/rw/; s/NAME/$n/g" $W/second/reader-task.txt;;
 smath-*) sed "s/SEC/math/; s/NAME/$n/g" $W/second/reader-task.txt;;
 *) d=${n%%-*}; sed "s/DOM/$d/; s/NAME/$n/g" $W/dbatches/reader-task.txt;;
esac
