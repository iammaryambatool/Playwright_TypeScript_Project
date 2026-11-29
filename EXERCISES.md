# Day 1 — UI tests (you write these)

Site: https://automationexercise.com — open it in your browser and click around first.

## Setup (once)
1. On the site, click **Signup / Login** and register a throwaway account (fake name, a made-up email).
2. Add it to your `.env` file (never commit `.env`):
   ```
   USER_EMAIL=your-made-up-email@example.com
   USER_PASSWORD=your-password
   ```
3. Read it in a test with `process.env.USER_EMAIL!` (the `!` tells TypeScript "trust me, it's set").

## Exercise 1 — login tests
Create `tests/ui/login.spec.ts`. Import `test` and `expect` from `../../fixtures/base` (look at `smoke.spec.ts`).

- [ ] **Wrong password shows an error.** Go to `/login`, fill in email and password, click Login, and assert the error message is visible.
- [ ] **Correct login works.** Log in with your `.env` account and assert that `Logged in as <your name>` is visible.
- [ ] **Logout works.** Log in, click Logout, and assert you're back on the login page (`toHaveURL`).

**Hints**
- The inputs have `data-qa` attributes, and the config maps them to `getByTestId`. Try `page.getByTestId('login-email')`.
- For text and links, prefer `getByRole(...)` or `getByText(...)`.
- Every action and assertion needs `await`.
- **No `waitForTimeout`.** If you think you need one, ask me why you don't.
- Use `npx playwright codegen https://automationexercise.com` to explore locators, but write the test yourself.

Run: `npx playwright test tests/ui/login.spec.ts --headed`

## Exercise 2 — refactor into a page object (after Exercise 1 passes)
- [ ] Create `pages/LoginPage.ts` with a class that holds the locators and has `goto()` and `login(email, password)` methods.
- [ ] Rewrite your 3 tests to use it. They should get shorter and easier to read.

When you're done (or stuck), tell me and I'll review it like a senior engineer would.

## Be able to answer
- Why `getByRole` / `getByTestId` over CSS or XPath?
- What is auto-waiting? Why is `waitForTimeout` bad?
- What's the difference between `await expect(locator).toBeVisible()` and `expect(await locator.isVisible()).toBe(true)`?
- Why do we block ads in `fixtures/base.ts`?
