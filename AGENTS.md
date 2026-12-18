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

## UI and checks

- Prefer Server Components. Isolate browser APIs in client boundaries and
  defer browser state reads until after hydration. Never render unsafe HTML.
- Follow Compact Premium Workspace and the tokens in `src/app/globals.css`.
  Use dense, readable tables and metrics, responsive navigation, 14px desktop
  text and at least 44px mobile targets. Plan for light, dark and system themes.
  Avoid oversized cards, gradients, glass effects, heavy shadows and decorative motion.
- Run `npm run lint`, `npm run typecheck`, `npm run test` and `npm run build`.
  Fix failures without suppressing checks. Never commit secrets or generated output.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
