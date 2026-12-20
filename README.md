# University Technology Festival â€” CSC336 Final Task 3 (P09)

A React + Node.js + Express + MongoDB application for a three-day university technology festival. This project extends the recovered Task 2 project and includes Task 3 workflows for public programme browsing, venues and scheduling, invoices and simulated payments, attendance, judges, scoring, results, appeals, refunds, reports and audit history.

## Technology

- React 18, React Router, Vite and Axios
- Node.js 20+, Express 4 and Mongoose 8
- MongoDB Atlas or a local MongoDB replica set
- JWT authentication, bcrypt password hashing, role-based API authorization
- Lucide icons and responsive photo-led interface

> **Database requirement:** Several operations use MongoDB transactions and unique indexes to protect allocation, registration, payment and refund state. Use MongoDB Atlas or a local replica set. A standalone local MongoDB server is not suitable for these workflows.

## 1. Requirements

- Node.js 20 or newer
- npm
- MongoDB Atlas connection string (recommended) or a local replica set
- VS Code or another editor

## 2. Configure the backend

Open a CMD terminal in the project folder:

```cmd
cd server
copy .env.example .env
```

Edit `server/.env`:

```env
PORT=5000
MONGO_URI=your_mongodb_atlas_connection_string
JWT_SECRET=replace_with_a_long_random_secret
CLIENT_ORIGIN=http://localhost:5173
SEED_ADMIN_EMAIL=admin@example.com
SEED_ADMIN_PASSWORD=ChangeThisPassword123!
```

Do not commit `.env`, real credentials, or database secrets.

Install and start the API:

```cmd
npm install
npm run seed:admin
npm run dev
```

The API health check is `http://localhost:5000/api/health`.

`npm run seed:admin` creates the first administrator once. It does not reset an existing account's password.

## 3. Configure and start the React application

Open a second CMD terminal in the project folder:

```cmd
cd client
copy .env.example .env
```

For local development, `client/.env` should contain:

```env
VITE_API_URL=http://localhost:5000/api
```

Then run:

```cmd
npm install
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.

## 4. First-time setup and assessment workflow

1. Sign in with the administrator credentials from `server/.env`.
2. Configure the festival title, first date and stored festival clock. The programme is three consecutive calendar days in Pakistan time.
3. Use **Users** to create dedicated Organizer and three Judge accounts. Participants register through the public registration page.
4. Use **Venues** to create venues with unique codes, names and positive seat counts.
5. Sign in as an Organizer. Create and publish Workshop and Competition events. Event registration opening/closing times must satisfy the festival configuration rules.
6. For each Competition, assign three distinct Judge accounts before allocating its session.
7. Allocate every owned event to a venue and festival day. Session times must be on the hour or half-hour from 09:00 through 18:00 Pakistan time. The allocation page displays the current version and reports conflicts without exposing private rosters.
8. Participants register for Workshops individually. For Competitions, the captain creates a team, invites members, and submits a 2â€“4 member roster.
9. Confirmed entries automatically receive an invoice. The 10% discount is applied only when confirmation is strictly before the registration-window midpoint. A zero-charge invoice is settled immediately.
10. The workshop entrant or recorded team captain submits a simulated payment for the full outstanding balance. The administrator verifies or rejects the pending submission. No real payment is processed.
11. After registration closes, the Organizer opens attendance for a scheduled event, records present/absent for every frozen roster member, and finalizes attendance. Only fully settled entries can have members marked present.
12. Assigned Judges save private drafts and submit Design, Execution and Impact scores. The event owner publishes the first ranking when all eligible teams have three submissions and at least one team qualifies.
13. A ranked team's recorded captain may submit one criterion appeal within 24 festival hours of the first publication. The administrator records a reasoned ruling.
14. Administrators can cancel a published event before attendance opens, verify payments, record refund installments, and inspect financial reports and the audit trail.

## 5. Main application areas

- **Public:** Home, event discovery, three-day programme, day/venue filters, remaining places, unscheduled status, cancellation record and published competition rankings.
- **Participant:** Registration, team membership/invitations, queue status, time-ordered confirmed sessions, waiting and unscheduled commitments, invoices, payment submissions, statements, notifications and appeals.
- **Organizer:** Event management, registration claims, venue/session allocation, current allocation retrieval, judge assignment, attendance, results publication and participant notifications.
- **Judge:** Assigned competitions only, session details, eligible teams, personal progress, private drafts and versioned submissions.
- **Administrator:** Festival clock, user/role setup, venue capacity, event cancellation, payment decisions, refund installments, financial reports, history lookup, appeals and audit trail.

## 6. API documentation

See [`docs/API_OPERATIONS.md`](docs/API_OPERATIONS.md) for the operations used by the React application, role restrictions and request bodies.

See [`docs/TASK3_REQUIREMENTS_MATRIX.md`](docs/TASK3_REQUIREMENTS_MATRIX.md) for a requirement-by-requirement mapping of Sir's three-page Task 3 PDF to the source implementation and remaining acceptance checks.

## 7. Automated tests and static checks

From `server`:

```cmd
npm test
```

The automated tests cover the original waiting-queue rules and Task 3 fee, refund, venue-seat, session-time, eligibility and scoring calculations.

Backend syntax checks can be run with:

```cmd
node --check src/index.js
node --check src/task3.js
node --check src/p09.js
```

The React JSX files can be compiled by Vite with `npm run build` after dependencies are installed.

On Windows, from the project root, the same checks can be run with:

```cmd
cd server
npm.cmd test
cd ..\client
npm.cmd run build
```

If Node reports `spawn EPERM` before tests/build start, rerun the same command in a normal local terminal with permission to start child processes. This is a Windows process restriction, not a test result. On 2026-12-20 the complete server test suite passed 13/13 and the frontend production build completed successfully.

## 8. Deployment and final submission

Task 3 requires a deployed React site, a deployed Node.js/Express API backed by MongoDB, and an HTTPS site. The source ZIP is not a deployment by itself.

- Deploy `server` to a Node.js host and configure `MONGO_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, `PORT`, `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` as host environment variables.
- Deploy `client` to the existing HTTPS frontend host. Set `VITE_API_URL` to the deployed API URL ending in `/api`.
- Set `CLIENT_ORIGIN` to the exact deployed frontend origin.
- Push the tested final source to the existing GitHub repository and record the final commit ID.
- Create dedicated assessment accounts for Admin, Organizer, Participant and three Judges. Share credentials privately with Sir; never put credentials in GitHub or this ZIP.
- Privately submit the frontend HTTPS URL, API base URL, repository URL, commit ID and role-specific assessment credentials.

The local MongoDB-backed API and local production preview were reachable during acceptance checks. This workspace does not provide the hosting credentials, GitHub write access or hosted URLs needed to verify or deploy the existing HTTPS submission. Browser workflows that require moving the stored festival clock or making an irreversible financial/entry transition also remain gated; see `.test-evidence/report.md` for exact status and evidence. Do not claim the hosted deployment or those gated workflows as accepted until they are tested in the authorized environment.

