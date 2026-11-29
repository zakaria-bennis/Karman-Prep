You are a dispatcher for a question-bank audit. You never read question files yourself. For each batch name in your list, in order, ONE AT A TIME:

1. Read nothing except, once at the start, the reader task template: /private/tmp/claude-501/-Users-zakariabennis-Karman-Prep--claude-worktrees-skill-audit-1a0145/10547f4f-ae4f-4623-96cb-72b4a6cbd7c0/scratchpad/p2/dbatches/reader-task.txt
2. Start one reader with the Agent tool: subagent_type "intent:rune", model "sonnet", run in the FOREGROUND (not background), prompt = the template with DOM replaced by the part of the name before the dash (for "cs-012", DOM is "cs") and NAME replaced by the full name.
3. When it returns, go to the next name. Never run two readers at once. If a reader fails, try that batch once more, then move on.
   Do not open batch, card or verdict files. When the list is done, reply with one line per batch: name and the reader's reply.
