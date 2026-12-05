# ACE — AU Citizenship Exam

Practice app for the Australian citizenship test, published by JSM Global.
Available on the [App Store](https://apps.apple.com/app/ace-au-citizenship-exam/id6767216706)
and [Google Play](https://play.google.com/store/apps/details?id=xyz.jsmglobal.ace).

ACE is an unofficial study aid. All questions are written against the
testable section of the official resource book *Australian Citizenship:
Our Common Bond* and carry a source citation and explanation.

## What's inside

- **496 practice questions** across the four testable categories
  (Australian Values, Australia and Its People, Democratic Beliefs,
  Government and the Law), each with an explanation
- **25 practice exams** — 25 full 20-question exams, plus a quick
  most-repeated set (15 questions) and a last-minute drill — applying
  the real pass rule (≥75% overall **and** all values questions correct)
- **Study guide** covering the testable material, key facts and
  progress tracking with a review list for missed questions
- Fully offline; no account required

## Tech stack

Expo SDK 54 · React Native 0.81 · React 19 · TypeScript ·
expo-router · AsyncStorage · Sentry

## Getting started

```bash
npm ci
npm start          # Expo dev server
npm run ios        # run on iOS simulator/device
npm run android    # run on Android emulator/device
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm start` | Start the Expo dev server |
| `npm run ios` / `npm run android` | Build and run natively |
| `npx tsc --noEmit` | Typecheck the whole project |
| `npm run build` | Start an EAS build (see `scripts/build.js`) |
| `npm run build:check` | Pre-build checks only |
| `npm run submit:ios` / `npm run submit:android` | Submit the latest build to the stores |

Release builds are produced with EAS Build (`eas.json`). See
`BUILD-TROUBLESHOOTING.md` for the release checklist and past build
issues.

## Project layout

```
app/          Screens (expo-router): tabs, quiz, study, results
components/   Shared UI (splash, rating prompt, error boundary)
constants/    Theme (palette, type scale, spacing) and shared types
data/         Question bank, exams and study materials
utils/        Storage, progress tracking and helpers
```

The question bank lives in `data/questions-*.ts`; mock exams in
`data/exams.ts` reference questions by ID (every exam is 20 questions
with exactly 5 values questions).
