- Work on one step at a time, then stop and wait for me.
- Read only the files you need. Don't re-read or scan everything.
- Change only what the step needs. No extra features.
- Never open real chat exports. Use small fake data.
- Don't start subagents unless I ask.
- Keep replies short: what changed and how to test it.
- If a fix fails twice, stop and explain the cause.
When you finish a step, end your reply with:
- Next: the exact prompt I should send next
- Model: Opus for planning, tricky bugs or security; Sonnet for clear,
  small steps. Include effort: low, medium or high
- Clear: yes or no, with a short reason. Say yes only when the step is
  tested and committed, and PLAN.md is up to date
Keep it to these 3 lines. Skip it for quick questions.

Version control:
- Start each step on a new branch from main, like step-2-chat-list.
- Make small commits with clear messages.
- After each step, update PLAN.md, and CHANGELOG.md with what changed,
  why, and how to test it. Update README.md only if setup or use changed.
- Push the branch, then wait for me to test it.
- Merge into main and push only when I say "approved".
- Never force push, delete branches or commit real chats without asking.
