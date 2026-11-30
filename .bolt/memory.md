# Project memory

## Product intent & audience

- Campus Library application for managing or browsing library resources.
- Static client-side app; no backend or build step.

## Brand personality & voice

- Not yet inferred; original app content preserved as-is.

## Visual design & UX direction

- Plain HTML/CSS/JS with relative `src/` asset paths.
- Entry point: `app/index.html`.
- No UI framework; original markup and styles must remain untouched.

## Decisions, constraints & rationale

- Do not redesign, rewrite, or alter app HTML/CSS/JS, business logic, or tests.
- Root `package.json` and `package-lock.json` were empty stubs; no server was configured.
- Added minimal root `vite.config.js` pointing Vite root to `app/` so preview launches `app/index.html` without modifying app files.
- Vite is installed; app served as a static site with no build step.

## Open questions & assumptions

- Test execution method (browser-based vs. runner) not yet confirmed.
- Specific library features and data model not yet inspected in detail.