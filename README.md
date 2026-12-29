# SeniorEase

English | [Português](README.pt-BR.md)

A web app that helps a family look after the medication routine of an older relative. The family sets everything up. The older person's phone only shows what to take or do now, with one large button to confirm it.

**Live:** https://seniorease-web.onrender.com (free hosting, so the first visit can take about a minute)

It started as the final hackathon of the FIAP postgraduate programme in Front End Engineering (Pós Tech), where the focus was an interface that adapts to each person. That part is still here. The family routine came later. The interface is in Brazilian Portuguese.

## Screenshots

Fictional data.

| The older person's phone | The family's phone | Connecting the two |
|---|---|---|
| ![Today screen with the oldest pending dose in a teal card and a yellow button that says it was taken, followed by other pending doses, each with its own button and hour](docs/img/person-today.png) | ![Family screen with an unconfirmed dose highlighted at the top, buttons to confirm it or say you will check, and the list of today's doses](docs/img/family-today.png) | ![Screen with an eight character code, the steps to type it on the other phone and a QR code](docs/img/connect-phone.png) |

| Default settings | Large font and high contrast |
|---|---|
| ![Personalisation panel with buttons for font size, contrast, spacing and navigation mode, dark text on a cream background, and the selected options filled in teal with a check mark](docs/img/panel-default.png) | ![The same panel with larger text, white on black, with the selected options filled in yellow with a check mark](docs/img/panel-high-contrast.png) |

## Main features

- **No account for the older person.** A family member types a one-time code on their phone, or scans a QR code. No email, password or setup.
- **One thing at a time.** The oldest pending dose comes first. Each dose has its own button with the hour, so it is hard to confirm the wrong one. Only the family can undo a confirmation, so a stray tap on this phone cannot erase one.
- **A real alarm on Android.** It rings on the locked screen at alarm volume and repeats until someone answers. The first ring opens the day in the app. If nobody marks the dose, it rings again three minutes later and asks whether it was taken, which also works without internet.
- **Family view.** Doses without confirmation come first. "Not confirmed" is never shown as "not taken", because the app cannot know that.
- **Support network.** Responsible members change the routine; supporters follow it and help confirm. The server refuses changes from anyone else, including the older person's phone.
- **History.** Who confirmed, postponed or changed something, and when. Events cannot be edited.
- **Installable.** The site can be added to the home screen. The icon opens the day on the older person's phone and the family view on a signed-in phone. New versions load by themselves, but never over a form being filled in or a dose being saved.
- **Data deletion.** A responsible member can delete a person and all their records, and anyone can delete their own account.
- **Personalisation.** Font size, contrast, spacing, simpler navigation and reduced motion apply immediately.

## Technical decisions

The full reasoning is in thirteen decision records in [docs/DECISIONS.md](docs/DECISIONS.md) (Portuguese). The main ones:

- **Doses are calculated, not stored in advance.** The schedule keeps versions, so editing a medication never rewrites the past. Each dose keeps its own time zone, including daylight saving changes.
- **Safe when two people act at once.** Changes to one person's routine run one at a time, and the first confirmation wins.
- **The phone has its own kind of access.** Its token works only on a short list of routes, and new routes are closed to it by default. The family can disconnect a lost phone at any time.
- **No health data in the offline cache.** The service worker only stores a "no internet" page. API responses and pages with data are never cached.
- **Shared domain package.** Entities and use cases live in `packages/domain`, with no framework imports. Web and API run the same rules with different repositories (HTTP on the web, Prisma on the server), so they are written once.
- **Accessibility as tokens.** Settings become CSS variables. Screens read the variables, so one change reaches the whole site. The base minimum touch target is 48 px.
- **The Android app is the site plus a native alarm.** The screens come from the site, so they are always up to date. Only the alarm, the waiting and offline screens and the alarm settings are part of the app. The alarm is written in Kotlin and works with the app closed, without internet and after a restart.
- **Own API instead of local storage only.** Settings and activities are stored per account in PostgreSQL. The clients also keep a local copy of the settings.
- **Expo with EAS Build.** The signed app is built in the cloud. GitHub Actions builds a test version and runs it on Android emulators.

## Stack

| Part | Technology |
|---|---|
| Web | Next.js 15 (App Router), React 19, TypeScript |
| Android | Expo 54, React Native 0.81, WebView, Kotlin module for the alarm |
| API | NestJS 10, Prisma 5, PostgreSQL 16, JWT |
| Monorepo | pnpm workspaces, Turborepo |
| CI/CD | GitHub Actions, Docker, GitHub Container Registry, EAS Build |
| Tests | Vitest, Jest, JUnit, Playwright, axe, Android emulators |

## How to run

You need Node.js 20 or later, pnpm 9 and Docker.

```bash
git clone https://github.com/moraesvictor/seniorease.git
cd seniorease
pnpm install

cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
cp apps/mobile/.env.example apps/mobile/.env

docker compose up -d postgres
pnpm --filter @seniorease/api exec prisma generate
pnpm --filter @seniorease/api exec prisma migrate deploy
pnpm dev
```

- Web: http://localhost:3000
- API: http://localhost:3333
- Android: `pnpm --filter @seniorease/mobile android` needs the Android SDK. Expo Go does not work, because the alarm is native code. The example `.env` points to an emulator. On a physical phone, use your computer's local network address.

More detail in [docs/SETUP.md](docs/SETUP.md) (Portuguese).

## Structure

```
apps/
  api/       NestJS API: accounts, family care, profile, activities
  web/       Next.js app
  mobile/    Android app: the site inside, plus the alarm
  e2e/       Playwright tests with two phones
packages/
  domain/    entities, use cases and repository interfaces
  config/    shared TypeScript and ESLint settings
docs/        architecture, decisions, accessibility, setup, CI/CD (Portuguese)
```

## Tests

```bash
pnpm test
pnpm lint
pnpm typecheck
pnpm e2e
```

Unit tests cover the dose schedule, time zones, permissions and screens. More than 100 end-to-end tests run the real API and database with two simulated phones: connecting them, confirming and undoing doses, roles, midnight, slow or missing connection, keyboard use and accessibility checks with axe.

The Android app has its own tests on Android 11, 14 and 16 emulators, with a fake local server: closed app, deep sleep, restart, no internet, slow server, snooze and time zone changes. See [docs/CI_CD.md](docs/CI_CD.md) (Portuguese).

`pnpm e2e` needs Docker. It starts a temporary Postgres, the built API and the built web app, runs the tests in `apps/e2e` and removes what it started. GitHub Actions runs everything on every pull request, and the site is only deployed if it passes.

## Known limitations

- The alarm exists only in the Android app. The site alone cannot ring, and the family is not notified about a missed dose.
- A change made by the family reaches the phone when it has internet: when the app opens, about once an hour, and minutes before each alarm. There is no push message yet.
- Some phone brands stop apps to save battery. The app shows what to change, but it cannot check every brand setting.
- Activities are simple lists of steps. They do not repeat and are not part of the daily medication view yet.
- There is no password recovery yet.
- This is not a medical device and gives no medical advice.

## Licence

[MIT](LICENSE)
