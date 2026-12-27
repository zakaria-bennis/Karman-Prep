#!/bin/zsh
# Does the student portal's loader still answer exactly what an older one did? Loads the same students
# with the code of an older commit and with this folder's, at one moment, and compares everything.
#   scripts/dev/portal-same/run.sh <commit> <working folder> [env file of a local database] [clerk ids]
set -e
[[ $# -ge 2 ]] || { echo "run.sh <commit> <working folder> [env file] [ids]"; exit 1; }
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
for side in ${=PORTAL_SAME_SIDES:-old new}; do
  root=$([[ $side = new ]] && echo $here || echo $old)
  (cd $root && PORTAL_SAME_ROOT=$root PORTAL_SAME_OUT=$2/$side-out \
    npx --no-install vitest run --config scripts/dev/portal-same/vitest.config.ts) || true
done
same=0; different=()
for f in $2/old-out/*.json; do
  if cmp -s $f $2/new-out/${f:t}; then same=$((same + 1)); else different+=(${f:t:r}); fi
done
echo "the same: $same; different: ${#different}"
printf '%s\n' $different
