#!/bin/zsh
# Does the student portal's loader still answer exactly what an older one did? Loads the same students
# with the code of an older commit and with this folder's, at one moment, and compares everything: the answer,
# what was written and the errors logged. Ends with 1 when anything differs, a run breaks off, or the two did
# not cover the same students.
#   scripts/dev/portal-same/run.sh <commit> <working folder> [env file of a local database] [clerk ids, with commas]
set -e
# ids given one by one would be left out, and nobody told: they are one list
[[ $# -ge 2 && $# -le 4 ]] || { echo "run.sh <commit> <working folder> [env file] [id,id,id]"; exit 1; }
here=${0:A:h:h:h:h}; old=$2/old
rm -rf $2/old $2/old-out $2/new-out; mkdir -p $old
git -C $here archive $1 src scripts package.json tsconfig.json | tar -x -C $old
ln -s $here/node_modules $old/node_modules
cp -R $here/scripts/dev/portal-same $old/scripts/dev/
cp $here/src/test/memory-s*.ts $old/src/test/
if [[ -n $3 ]]; then
  export NEXT_PUBLIC_SUPABASE_URL=$(sed -n 's/^NEXT_PUBLIC_SUPABASE_URL=//p' $3 | tr -d "\"'")
  export SUPABASE_SERVICE_ROLE_KEY=$(sed -n 's/^SUPABASE_SERVICE_ROLE_KEY=//p' $3 | tr -d "\"'")
  export PORTAL_SAME_WHO=$4
fi
export PORTAL_SAME_NOW=${PORTAL_SAME_NOW:-$(( $(date +%s) * 1000 ))}
wrong=()
for side in ${=PORTAL_SAME_SIDES:-old new}; do
  root=$([[ $side = new ]] && echo $here || echo $old)
  (cd $root && PORTAL_SAME_ROOT=$root PORTAL_SAME_OUT=$2/$side-out \
    npx --no-install vitest run --config scripts/dev/portal-same/vitest.config.ts) \
    || wrong+=("the $side code did not finish for every student")
done
# the same students, or some were never compared
diff <(cd $2/old-out && print -l *.json) <(cd $2/new-out && print -l *.json) \
  || wrong+=("the two lists of students differ (above)")
same=0; different=()
for f in $2/old-out/*.json; do
  if cmp -s $f $2/new-out/${f:t}; then same=$((same + 1)); else different+=(${f:t:r}); fi
done
[[ ${#different} -eq 0 ]] || wrong+=("different: ${(j:, :)different}")
echo "students: $(print -l $2/new-out/*.json(:t) | sed -E 's/(\.viewed|\.later|\.did)*\.json$//' | sort -u | wc -l | tr -d ' ')"
echo "files the same: $same; different: ${#different} (.did: what it wrote and the errors it logged)"
[[ ${#wrong} -eq 0 ]] || { printf 'WRONG: %s\n' $wrong; exit 1; }
