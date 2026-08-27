<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

A [Nest](https://github.com/nestjs/nest) TypeScript boilerplate, extended from the official starter with a ready-to-use **Auth & Account** module: register → verify → login → logout for email, phone, and Google SSO.

## Project setup

Requires a running PostgreSQL instance.

```bash
$ npm install
$ cp .env.example .env   # adjust DATABASE_URL to match your local Postgres user/password
$ npm run prisma:migrate
```

`npm install` also runs `prisma generate` automatically (via `postinstall`), so the Prisma client is ready as soon as dependencies are installed.

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests (requires a migrated database — see Project setup)
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## API docs

Interactive Swagger UI is served at [`/docs`](http://localhost:3000/docs) once the app is running (raw OpenAPI JSON at `/docs-json`) — the docs UI itself sits outside the `/api/v1` prefix, but every documented path includes it. Every `/api/v1/auth` endpoint is documented there with request/response schemas; protected endpoints (`/api/v1/auth/me`, `/api/v1/auth/logout`) accept a bearer token via the "Authorize" button.

## Health check

`GET /health` (deliberately outside the `/api/v1` prefix — infra probes like Kubernetes liveness/readiness checks, load balancers, and uptime monitors expect a stable, unversioned path). Checks database connectivity via Prisma and returns the standard Terminus shape:

```json
{ "status": "ok", "info": { "database": { "status": "up" } }, "error": {}, "details": { "database": { "status": "up" } } }
```

Returns `200` when healthy, `503` when the database check fails (e.g. Postgres unreachable). Note that if the database is unreachable *at boot*, the app won't start at all — `PrismaService.onModuleInit` connects eagerly and fails fast — so `/health` reporting `503` specifically covers a database that goes down *after* a successful startup (a restart, network blip, etc.), which is the scenario a liveness probe actually needs to catch.

## Auth & Account module

All routes are served under the global `/api/v1` prefix (set in `main.ts` via `app.setGlobalPrefix('api/v1')`). Endpoints under `/api/v1/auth`, all covering the same shape for each of the three sign-up methods:

| Method | Register | Verify | Login |
| --- | --- | --- | --- |
| Email | `POST /api/v1/auth/register/email` | `POST /api/v1/auth/verify/email` | `POST /api/v1/auth/login/email` |
| Phone | `POST /api/v1/auth/register/phone` | `POST /api/v1/auth/verify/phone` | `POST /api/v1/auth/login/phone` |
| Google SSO | `POST /api/v1/auth/google` — register/verify/login collapse into a single call, see below | — | — |

Plus: `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout` (both protected), `GET /api/v1/auth/me` (protected, sanity-check endpoint).

**Verification codes**: register endpoints send a 6-digit code via a pluggable `MAIL_SENDER`/`SMS_SENDER` (console-log implementations by default — see `src/modules/mail` and `src/modules/sms`). With `SHOW_DEV_VERIFICATION_CODE=true` (the `.env.example` default), the code is also echoed back as `devCode` in the response so a fresh clone is fully curl-testable without a real email/SMS provider. **Set this to `false` before deploying anywhere real** — it defeats the purpose of verification otherwise.

**Tokens**: a short-lived JWT access token plus an opaque, rotating refresh token, both returned in the JSON response body (not cookies). This was a deliberate choice: this boilerplate may be paired with an SPA, a mobile app, or a server-to-server client, and body-based tokens keep every endpoint curl-testable without CORS/cookie configuration. A browser-only downstream project that wants httpOnly-cookie hardening against XSS can layer that on top — `TokenService` (`src/modules/auth/token.service.ts`) isolates issuance so swapping the transport is a controller-level change.

**Google SSO — client-side flow, backend just verifies.** The frontend uses Google's own SDK (`@react-oauth/google` or Google Identity Services) to sign the user in directly in the browser and gets back a Google **ID token**. The frontend then sends that raw token to the backend:

```
POST /api/v1/auth/google
{ "idToken": "<ID token from Google's client-side SDK>" }
```

The backend verifies the token's signature, expiry, and audience against Google's public keys via `google-auth-library` ([google-token-verifier.service.ts](src/modules/auth/google-token-verifier.service.ts)), extracts the Google account id (`sub`) and email, and calls the same `UsersService.findOrCreateFromOAuth` used for account linking — first sign-in creates the user (`emailVerifiedAt` set immediately, since Google already verified it and reports so via the `email_verified` claim), a returning sign-in just logs in. Returns the same `AuthResponseDto` shape (`{ accessToken, refreshToken, user }`) as every other login endpoint.

There is **no server-side redirect and no authorization-code exchange** — this is deliberately not the OAuth "Authorization Code" flow, so there's no callback URL to register and no client secret needed server-side. Only `GOOGLE_CLIENT_ID` is required in `.env` (used as the expected `audience` when verifying the token); leave it blank to disable Google SSO locally — the app still boots fine and the other two methods work. In Google Cloud Console, under the OAuth Client's **Authorized JavaScript origins**, add your frontend's origin (e.g. `http://localhost:3000` for a React dev server) — no Authorized redirect URI is needed for this flow.

**Rate limiting**: not implemented yet on `/api/v1/auth/login/*` and `/api/v1/auth/verify/*` — a TODO for `@nestjs/throttler` before any real deployment.

**Phone numbers** are validated as real E.164 numbers (`class-validator`'s `@IsPhoneNumber`), so placeholder numbers like `+15551234567` (fictional `555` area code) will be rejected — use a plausible real number pattern (e.g. `+14155552671`) when testing locally.

### Manual walkthrough (email)

```bash
curl -X POST localhost:3000/api/v1/auth/register/email -H 'Content-Type: application/json' \
  -d '{"email":"a@example.com","password":"Passw0rd!"}'
# -> { "message": "...", "devCode": "123456" }

curl -X POST localhost:3000/api/v1/auth/verify/email -H 'Content-Type: application/json' \
  -d '{"email":"a@example.com","code":"123456"}'

curl -X POST localhost:3000/api/v1/auth/login/email -H 'Content-Type: application/json' \
  -d '{"email":"a@example.com","password":"Passw0rd!"}'
# -> { "accessToken": "...", "refreshToken": "...", "user": {...} }

curl localhost:3000/api/v1/auth/me -H "Authorization: Bearer $ACCESS_TOKEN"

curl -X POST localhost:3000/api/v1/auth/refresh -H 'Content-Type: application/json' \
  -d "{\"refreshToken\":\"$REFRESH_TOKEN\"}"

curl -X POST localhost:3000/api/v1/auth/logout -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H 'Content-Type: application/json' -d "{\"refreshToken\":\"$REFRESH_TOKEN\"}"
```

The phone flow is identical, against `/api/v1/auth/register/phone` etc. with `{"phone": "+14155552671", "password": "..."}`. Google SSO isn't curl-testable end-to-end either — it needs a real ID token minted by Google's client-side SDK in an actual browser session — but once your frontend has one:

```bash
curl -X POST localhost:3000/api/v1/auth/google -H 'Content-Type: application/json' \
  -d '{"idToken":"<paste the ID token from the frontend>"}'
# -> { "accessToken": "...", "refreshToken": "...", "user": {...} }
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
