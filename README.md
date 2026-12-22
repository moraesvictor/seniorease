# SeniorEase

English | [Português](README.pt-BR.md)

A web and mobile app that lets older adults adapt the interface to their needs and follow daily activities one step at a time. This is a course project: the final hackathon of the FIAP postgraduate programme in Front End Engineering (Pós Tech). It has no real users and is not currently hosted.

The interface is in Brazilian Portuguese.

## Screenshots

Web app running locally with fictional data.

| Default settings | Large font and high contrast |
|---|---|
| ![Personalisation panel with buttons for font size, contrast, spacing and navigation mode, dark text on a white background](docs/img/panel-default.png) | ![The same panel with larger text, white on black, and yellow option buttons](docs/img/panel-high-contrast.png) |

![Activities page: the activity "Tomar o remédio da manhã" shows step 2 of 3 with buttons to complete the step or delete, and a history of completed activities below](docs/img/activities.png)

## Main features

- **Personalisation panel:** seven controls that apply immediately: font size, contrast, spacing, basic or advanced mode, reinforced feedback, extra confirmation before critical actions, and reduced motion.
- **Guided activities:** each activity is a list of steps, and the app shows only the next one. Completed activities move to a simple history.
- **Profile:** account with email and password, a summary of the current settings, and reminder preferences.

## Technical decisions

The full reasoning is in nine decision records in [docs/DECISIONS.md](docs/DECISIONS.md) (Portuguese). The main ones:

- **Shared domain package.** Entities and use cases live in `packages/domain`, with no framework imports. Web, mobile and API all run the same use cases with different repositories (HTTP on the clients, Prisma on the server), so rules are written once.
- **Accessibility as tokens.** Settings become CSS variables on the web and a tokens object on mobile. Screens read the tokens, so one change reaches the whole app. The base minimum touch target is 48 px.
- **One set of UI components per platform.** `Button`, `Input` and `Card` have similar props on web and mobile. `react-native-web` was considered and rejected because of the build risk late in the hackathon.
- **Own API instead of local storage only.** Settings and activities are stored per account in PostgreSQL. The clients also keep a local copy of the settings.
- **Expo with EAS Build.** Android builds run in the cloud, without native SDKs on the CI runner.

## Stack

| Part | Technology |
|---|---|
| Web | Next.js 15 (App Router), React 19, TypeScript |
| Mobile | Expo 54, React Native 0.81, TypeScript |
| API | NestJS 10, Prisma 5, PostgreSQL 16, JWT |
| Monorepo | pnpm workspaces, Turborepo |
| CI/CD | GitHub Actions, Docker, GitHub Container Registry, EAS Build |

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
- Mobile: scan the QR code in the terminal with Expo Go. On a physical phone, set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` to your computer's local network address.

More detail in [docs/SETUP.md](docs/SETUP.md) (Portuguese).

## Structure

```
apps/
  api/       NestJS API: auth, profile, tasks
  web/       Next.js app
  mobile/    Expo app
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
```

There are 13 automated tests in five files. They cover two domain use cases, the API authentication service, the rendering of the web panel and the mobile accessibility tokens. There are no end-to-end tests.

GitHub Actions runs lint, typecheck, tests and build on every push and pull request.

## Known limitations

- Settings are saved to the account, but the app reads them back only from the local copy. After login on a second device, the interface starts with the defaults.
- Reminder preferences are stored, but no reminder or notification is sent.
- After deleting an activity on the web, the confirmation dialog stays open and the list updates only when the page is reloaded.

## Licence

[MIT](LICENSE)
