# 01 App Scaffold

## Objective

Create the Next.js App Router app with TypeScript and a clean folder structure.

## Build Plan

- [x] Run `npx create-next-app@latest . --typescript --eslint --app --src-dir --import-alias "@/*" --use-npm --no-tailwind`.
- [x] Preserve existing `design`, `docs`, and `rankHackers.io` folders.
- [x] Confirm `src/app/layout.tsx` and `src/app/page.tsx` exist.
- [x] Add initial metadata for Rankhackers.io.
- [x] Confirm `npm run dev` starts.

## Validation

- [x] `npm run dev` serves a page.
- [x] App title references Rankhackers.io.
- [x] No generated files overwrite planning docs.
- [x] No stale prior-brand naming appears.

## Done Criteria

This feature is complete when the app boots locally and the generated structure is ready for design porting.

## Validation Result

Status: complete.

Evidence:

- `package.json` exists with `next` `16.2.7`, React `19.2.4`, TypeScript, and ESLint.
- `src/app/layout.tsx` and `src/app/page.tsx` exist.
- Existing `design`, `docs`, and `rankHackers.io` folders are preserved.
- `npm run lint` passed.
- `npm run build` passed.
- Fresh `npm run dev` served `http://localhost:3000` with HTTP 200 and Rankhackers.io content.

Notes:

- The project installed Next.js 16 because `create-next-app@latest` resolved to the current latest version.
