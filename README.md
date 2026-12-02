# Playwright + TypeScript Test Automation Framework

[![Playwright Tests](https://github.com/iammaryambatool/Playwright_TypeScript_Project/actions/workflows/playwright.yml/badge.svg)](https://github.com/iammaryambatool/Playwright_TypeScript_Project/actions/workflows/playwright.yml)
[![Allure Report](https://img.shields.io/badge/Allure-live%20report-orange)](https://iammaryambatool.github.io/Playwright_TypeScript_Project/)

End-to-end test automation for **CattleView**, a feedlot management web app, built with **Playwright** and **TypeScript**.
It covers the UI, the REST API, and **hybrid tests** that combine both. Tests run on every push in **GitHub Actions** and publish an **Allure report** to GitHub Pages.

**📊 Live report:** https://iammaryambatool.github.io/Playwright_TypeScript_Project/

---

## What's covered — 27 tests

| Area | Type | Tests |
|---|---|---|
| **Login / Logout** | UI | valid login, invalid credentials error, logout via confirmation dialog |
| **Authentication** | API | valid login, token set as a **Secure HttpOnly cookie** (not exposed in the body), invalid credentials return 401 with no cookie |
| **Dashboard inventory** | API | authorized data and schema, unknown location, missing login cookie (401), invalid access token cookie (401) |
| **Dashboard** | Hybrid | API login reused in the browser, **UI total matches the API total**, not logged in redirects to login |
| **Dashboard** | Mocked API (`page.route`) | empty inventory, exact total from mocked items, page stays usable on a 500, known bug: uncaught JS error on a 500 (`test.fail`) |
| **Ration DM** (CRUD screen) | Hybrid | create, update, delete, cancel delete, required-field validation, duplicate rejected |
| **Ration DM** | API | paged list, full create → read → update → delete, duplicate (400), delete a missing record |

---

## Tech stack

- **Playwright Test** (UI + API testing), **TypeScript** (strict mode)
- **Zod** for run-time schema validation of API responses
- **Allure** reporting with run history
- **GitHub Actions** CI, report published to **GitHub Pages**
- **dotenv** for local configuration

---

## Project structure

```
├── api/                    # API layer — "page objects" for endpoints
│   ├── endpoints.ts        # every API path in one place
│   ├── schemas.ts          # Zod schemas: response shapes checked at run time
│   ├── types.ts            # TypeScript types (data types generated from the schemas)
│   ├── AuthApi.ts          # login, token, session
│   ├── InventoryApi.ts
│   └── RationDmApi.ts      # CRUD + setup helpers (pagination, cleanup, test data)
├── pages/                  # Page Object Model
│   ├── LoginPage.ts
│   ├── DashboardPage.ts
│   └── RationDmPage.ts
├── fixtures/
│   └── api.ts              # custom fixtures: session, authRequest, loggedInPage, rationForTest...
├── tests/
│   ├── ui/                 # browser-only tests
│   ├── api/                # API-only tests (no browser)
│   └── e2e/                # hybrid: API setup/verification + UI actions
├── utils/                  # env validation, local-date helpers, test-data slots
├── scripts/
│   └── redact-secrets.js   # removes credentials/tokens from reports before publishing
├── .github/workflows/
│   └── playwright.yml      # CI pipeline
└── playwright.config.ts
```

---

## Framework design

**Layers.** Tests describe *what* to check. Page objects and API clients know *how* to talk to the app. Fixtures *prepare* everything a test needs and clean up afterwards.

**Page Object Model.** Locators and actions live in page classes, and assertions stay in tests. Locators prefer user-facing roles (`getByRole`). Stable ids are used only where Ant Design widgets have no accessible name.

**API clients.** The same pattern applied to endpoints: tests call `rationDmApi.save(...)` instead of building URLs and headers.

**Schema validation (Zod).** TypeScript interfaces aren't checked at run time, so every API response is validated against a Zod schema: field names, types, formats (email, ISO dates) and ranges, for every item in a list. The TypeScript types are generated from the same schemas (`z.infer`), so the shape is written once. A mismatch fails with the exact path, e.g. `expected number, received string → at result[0].head`. Security rules are part of the schema too: the login schema requires `jwtToken` to be `null`, so the token can never appear in the response body.

**Fixtures instead of repeated setup.**
- `session` (worker scope) logs in **once per worker** through the API. The server returns the token as **HttpOnly cookies**, which are saved with Playwright's `storageState()`.
- `authRequest` is an API context created from those cookies, so every call is authenticated.
- `loggedInPage` adds the same cookies to the browser, and uses `addInitScript` to set the values the frontend checks on start-up (token expiry, user, location) in `localStorage`. UI tests **start already logged in** without going through the login form.
- `rationForTest(slot)` hands each test its own data and guarantees a clean state (see below).

**Hybrid tests.** Data is arranged through the API (fast and independent of other screens), the action happens in the UI, and results are checked in **both** the UI and the API. Example: the dashboard's *Total Head* must equal the sum returned by the Inventory API.

**Mocked tests.** `page.route()` intercepts the dashboard's Inventory request and answers it with a fake response, so the real server is never called. This covers states that are hard to create with real data (empty, exact totals, server errors) and checks the frontend logic in isolation. The hybrid tests keep covering the real backend. A known bug is documented with `test.fail()`: it's expected to fail today, and the report flags it as soon as the bug is fixed.

**Test data and isolation.**
- The app allows only **one record per ration per date**, so every test gets its own ration "slot" and tests run fully in parallel.
- Rations are **not hard-coded**: they're selected at run time (active, unique and safe names, sorted by id), so every worker sees the same list.
- The fixture **deletes leftovers before** each test and **cleans up after** it. Teardown runs **even when the test fails**, and the ration used is recorded in the report as an annotation.

**Reliability.** No hard waits. Web-first assertions retry, which handles widgets that render `00` before their data arrives. Responses triggered by UI actions are captured with `waitForResponse` set up *before* the click. Dates are built from local time, not UTC, so tests don't break around midnight.

---

## CI/CD (GitHub Actions)

On every push to `main`, every pull request, and on demand, two jobs run:

**`test`**, inside Microsoft's official **Playwright Docker image** (Chromium and its Linux packages preinstalled, so nothing is downloaded from package mirrors at run time):
1. Install exact dependencies (`npm ci`) and **type-check**
2. Run the suite (2 workers, retries in CI only, `forbidOnly`)
3. Check that tests actually produced results, **remove secrets** from them, and hand them to the next job

**`report`**, on a standard runner (needs Java and git), only if results exist:

4. Build the **Allure report with history** (trend charts carry over between runs)
5. **Verify** no secrets are in the final report
6. Upload the report as a build artifact and publish it to **GitHub Pages** (from `main` only)

Runs are **queued** (`concurrency`) because the tests write to a shared environment. The report is built even when tests fail, but never when they didn't run, so a broken setup can't publish an empty report over the last real one.

### Keeping secrets out of a public report
Playwright names steps after the typed text (for example, `Fill "<password>"`), and traces record keystrokes, cookies and request headers. GitHub masks secrets **only in logs**, not in published files. So:

- traces are **off in CI**
- `scripts/redact-secrets.js` replaces credentials and any JWT with `***`
- a final check scans the **built report** and **fails the build** if anything remains. Upload and publish run only when that check passes, and the check fails closed.

---

## Issues found while automating

- **The app switched authentication** from a token in the login response to **HttpOnly cookies**. The suite caught it right away: 18 tests failed with 401. The fixtures were reworked to reuse the login cookies through `storageState`, and a test now checks that the token is only ever set as a Secure HttpOnly cookie.
- **Dashboard showed `Total Head : 00`** when only the token was set: the frontend also needs the default location in `localStorage`, otherwise it calls `/Location/null/Inventory`. Found by comparing UI data with the API instead of only checking that the page loads.
- **When the Inventory API fails (500), the dashboard shows `Total Head : 00`**, the same as an empty feedlot, with no error message, and the frontend throws an uncaught JavaScript error (`(0 , d.Ay) is not a function`) while handling it. Found by mocking a 500 with `page.route()`; documented with `test.fail()`.
- **Ration DM accepts dry matter `4321` in the form**, but the server rejects it with a generic *"Error in Post RationDMI."*. The form needs range validation and a clearer message.
- **Deleting a record that doesn't exist returns `200`** with `success: false` instead of `404`.
- **Record card ids are list positions** (`rationDM_0`), not record ids, so cards are located by content instead.

---

## Running locally

**Requirements:** Node.js 20+, and Java (only for generating the Allure report locally).

```bash
npm ci
npx playwright install chromium
cp .env.example .env        # then fill in the values
```

```bash
npm test                    # all tests
npx playwright test tests/api           # one folder
npx playwright test -g "Create:"        # tests matching a name
npm run test:headed         # watch the browser
npm run report              # Playwright HTML report
```

Allure report (set `JAVA_HOME` first):
```bash
npm run redact && npm run allure:generate && npm run allure:open
```

> The tests run against a private development environment, so they need valid credentials in `.env`.
> The **live report** shows the results without any setup.

### Environment variables

| Variable | Purpose |
|---|---|
| `BASE_URL` | Web app URL |
| `API_BASE_URL` | API host |
| `CV_USERNAME` / `CV_PASSWORD` | Test account |
| `LOCATION_ID` | Optional, defaults to `1` |

In CI these come from **repository secrets**. Locally they come from `.env`, which is git-ignored.
