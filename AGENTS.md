# TiffinDue

Use npm, Next.js App Router, strict TypeScript, Tailwind CSS, Geist, Lucide React,
Zod, Sonner and Vitest. Keep the app compatible with Vercel. Keep dependencies
minimal. No backend or authentication in the demo, including simulated login.

## Structure

- Use `@/*` for imports from `src/*`. Add directories as needed.
- Keep routes in `src/app`. Only `/` is in Phase 1. Future routes are
  `/customers`, `/customers/[id]`, `/orders`, `/recurring`, `/payments` and `/settings`.
- Put reusable controls in `src/components/ui`, navigation and shells in
  `src/components/layout`, and domain modules in `src/features`.
- Use `src/lib` for shared helpers, `src/providers` for context, `src/types`
  for shared types, `src/data` for data adapters and `tests` for Vitest.
- Keep business logic independent of React. Define repository interfaces in
  `src/services` so a database adapter can replace localStorage. Pages must
  never access storage directly. Store monetary amounts as integer paise.

## Business invariants

- Store one workspace under `tiffindue:workspace:v1`. Validate all inputs and
  relationships, then persist before publishing state. Seed only a missing key.
  Preserve unreadable data. Compare revisions before mutations. LocalStorage
  has no atomic compare-and-swap across tabs, so review conflicts before retrying.
- Use signed opening paise plus delivered quantity × saved unit price minus
  net payments. Reject unsafe integer math. Resolve price from override,
  customer, then settings. Never reprice history or net debts against credits.
  Preserve receipts and append at most one full, reasoned reversal per receipt.
- Include archived customers in financial reports. Only delete confirmed,
  history-free customers with zero opening balance. Use one explicit customer
  collection date, no invoice aging. Remind positive balances due today or
  earlier. Only dates strictly before today are overdue.
- Use Asia/Kolkata calendar dates and weekdays 0 (Sunday) through 6. Generate
  pending orders for today only. Enforce unique active customer/weekday/meal
  slots and schedule/date/meal keys even after cancellation. Never backfill.
- Require review before opening WhatsApp. Demo contacts are preview-only.
  Offer a current backup before explicitly confirmed restore. Mark a backup
  saved only after the owner successfully saves the exported JSON.

## UI and checks

- Prefer Server Components. Isolate browser APIs in client boundaries and
  defer browser state reads until after hydration. Never render unsafe HTML.
- Follow Compact Premium Workspace and the tokens in `src/app/globals.css`.
  Use dense, readable tables and metrics, responsive navigation, 14px desktop
  text and at least 44px mobile targets. Plan for light, dark and system themes.
  Avoid oversized cards, gradients, glass effects, heavy shadows and decorative motion.
- Run `npm run lint`, `npm run typecheck`, `npm run test` and `npm run build`.
  Fix failures without suppressing checks. Never commit secrets or generated output.
- After each completed phase, review the entire diff, test, commit and push
  verified changes to origin/main. Check the remote SHA. Never force-push.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
