# v2 recognition check: does a reader remember these questions?

Standard first step for every skill (orchestrator, 2026-12-01). Judge rounds can only measure writing where
the reals are not memorable; where most reals are recognized, a judge finds ours by elimination.

You are an expert on SAT practice material. `ITEMS` holds at most 20 SAT questions of one skill (JSON lines
with n, question, table, choices). For each, answer ONE thing from memory: do you recognize this specific
question, or one with the same scenario (same subjects, setting and design, perhaps with different
numbers), from published or released SAT material (College Board practice tests, Bluebook, the SAT Suite
question bank, Khan Academy, or similar)? Do not judge style or quality. Say "no" unless you specifically
remember it.

Write `OUT` as JSON lines: `{"n": <n>, "recognized": true|false, "confidence": 1-5, "where": "<source if recognized, else empty>"}`.
Read only ITEMS; no web; no scripts except a JSON parse check. Never write into any git repository.
Reply with only: `done <count>`.
