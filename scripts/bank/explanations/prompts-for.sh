#!/bin/sh
# Writes the writer and checker prompt files for every batch of a skill.
# Batches hold real question text, so they live outside this public repository (KARMAN_BANK_DATA).
#   sh scripts/bank/explanations/prompts-for.sh <skill>
DATA="${KARMAN_BANK_DATA:-$HOME/Karman-Prep-bank-fixes-2026-12-01/explanations-data}/explanations"
for f in "$DATA"/.work/$1/b??.solve.json; do
  b=$(basename "$f" .solve.json)
  node scripts/bank/explanations/prompt.mjs write "$1" "$b" >/dev/null
  node scripts/bank/explanations/prompt.mjs check "$1" "$b" >/dev/null
done
mkdir -p "$DATA/proposals/$1" "$DATA/checks/$1"
echo "$1: prompts ready"
