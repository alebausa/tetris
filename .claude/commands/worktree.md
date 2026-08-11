---
description: Create an isolated git worktree under .trees/<branch> for a requirement, then execute the given instructions inside it
argument-hint: [requirement / instructions]
---

You are given a requirement in $ARGUMENTS. Do the following, in order:

1. Derive a short, descriptive kebab-case branch name from the requirement (e.g. "add dark mode toggle" → `dark-mode-toggle`). Keep it under ~40 chars, no spaces, lowercase, hyphen-separated.
2. Create the worktree and branch: `git worktree add .trees/<branch-name> -b <branch-name>`
3. Switch this session into that worktree using the EnterWorktree tool with `path: .trees/<branch-name>` (do NOT use EnterWorktree's `name` parameter — it would create a second worktree under `.claude/worktrees/`, not the one just created).
4. Once inside the worktree, treat the original requirement (the full text of $ARGUMENTS) as the task to execute. Work on it normally — read code, make edits, run tests — entirely within this isolated worktree, without touching the main working directory.
5. If $ARGUMENTS is empty, ask the user what requirement to build the worktree for before doing anything else.
</content>
