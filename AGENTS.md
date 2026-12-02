<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Preserve the original Millio One experience

The original app at commit `1233a84e9af70845d616c4e7de1faeda924ff223` is the product and design reference. Technical modernization does not authorize a product redesign.

- Preserve the original monochrome palette, DM Sans, centered canvas, illustration paths, motion, recordings, wording, bottom navigation and contextual page arrows.
- Preserve the ordered reflection steps, structured responses, and the four breathing phases. These define the experience and remain part of its acceptance criteria.
- Reuse the original implementation and media where practical. Establish parity before introducing discretionary improvements. Use the same interface for demonstration and authenticated journals.
- Evaluate changes in rendered desktop and mobile browsers with actual navigation, writing, playback and completion. Automated checks on isolated components are only part of verification.
- Obtain the owner's explicit approval before substantially changing the visual identity, navigation or core rituals.
