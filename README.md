# University Technology Festival — MERN (CSC336 Task 2 / P09)

This folder is the existing React + Express + MongoDB project, extended with the P09 registration workflow. It is intended to be opened directly in VS Code.

## Requirements
- Node.js 20 or newer
- MongoDB Atlas (recommended) or a local MongoDB **replica set**
- VS Code

> **Important database requirement:** registration uses MongoDB transactions to protect capacity, duplicate-entry checks, allowance checks and simultaneous requests. MongoDB transactions require a replica set. MongoDB Atlas provides this; a standalone local MongoDB server does not. If using local MongoDB, configure it as a single-node replica set before running the app.

## 1. Open and configure
1. Extract the ZIP.
2. Open the `University_Tech_Festival` folder in VS Code.
3. Open a CMD terminal and configure the backend:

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

Never commit `.env` or share its passwords.

## 2. Start the backend
In the first CMD terminal:

```cmd
cd server
npm install
npm run seed:admin
npm run dev
```

`npm run seed:admin` creates the first administrator once. Use the email/password configured in `.env`.

## 3. Start the frontend
Open a second CMD terminal:

```cmd
cd client
copy .env.example .env
npm install
npm run dev
```

Open the Vite URL printed in the terminal, normally `http://localhost:5173`.

## 4. Configure the festival
1. Sign in as the seeded administrator.
2. Set the festival title, first date and stored clock in Admin Dashboard.
3. Create two organizer accounts from Admin → Users.
4. Sign in as each organizer and create/publish events.
5. Leave at least one Workshop and one Competition open for the required submission state.

Public registration creates participants only. Admin creates organizer/judge accounts. Participants select division A, B or C at registration.

## 5. P09 registration features added

- Individual Workshop entries and Competition team entries.
- Team creation, captaincy, accepted-member roster, 2–4 member submission and membership transfer/leave endpoints.
- Invitation records with sender/recipient, accept, decline, revoke and expiry outcomes.
- Five-confirmed-entry allowance per participant; team confirmations count against each roster member.
- Confirmed and waiting statuses, ordered waiting claims (B → A → C, then timestamp), eligibility/blocker checks and promotion.
- Global settlement after withdrawals and festival-clock advances, ordered by earliest event closing then event code.
- Entry history snapshots (original roster/captain, ID, event code, submission/confirmation times and status).
- Participant notices, persistent read state and unread count.
- Organizer claim view restricted to the event owner, with capacity, occupancy, vacancies, queue, rosters and members blocking claims.
- Closing-time processing for every event crossed by an admin clock advance; waiting entries and pending invitations expire, confirmed entries stand.

### Registration API routes

All routes are under `/api` and require a Bearer token unless stated otherwise:

- `GET /registration/events`
- `GET /registration/mine`
- `POST /teams`
- `POST /teams/:id/invitations`
- `POST /invitations/:id/accept`
- `POST /invitations/:id/decline`
- `DELETE /invitations/:id` (sender/captain revokes)
- `POST /entries`
- `POST /entries/:id/withdraw`
- `POST /teams/:id/leave`
- `POST /teams/:id/transfer`
- `GET /organizer/events/:code/claims`
- `GET /notices`
- `PATCH /notices/:id/read`

### Run automated rule tests

From the `server` folder, run:

```cmd
npm test
```

The project also has a requirement-by-requirement mapping in `docs/P09_REQUIREMENTS_MATRIX.md`. Database indexes enforce one team membership per participant/competition, one active entry per participant/event, and one pending invitation per team/recipient.

## 6. Images and design
The home hero uses a technology-event photograph from Unsplash with a dark overlay. It requires an internet connection to load; the dark gradient remains as a fallback. The existing dark/purple visual theme and responsive navigation are preserved.

## 7. Deployment
- Deploy the `server` folder to a Node host and set `MONGO_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, and `PORT` in the host's environment settings.
- Deploy the `client` folder to Vercel or another static host. Set `VITE_API_URL` to the HTTPS API base URL ending in `/api`.
- Set `CLIENT_ORIGIN` to the exact HTTPS frontend origin.
- Keep all secrets out of GitHub. Push the same tested source version to `main` and record its commit ID.

## Verification note
The included rule tests pass (`5/5`). All backend JavaScript files passed `node --check`, and the React JSX files passed syntax transpilation. A full live acceptance test was **not** possible in this workspace because the project dependencies could not be installed here and no MongoDB replica-set connection was available. Before submission, run `npm install` in both folders and test the complete workflow against MongoDB Atlas with two organizers and multiple participant accounts, including simultaneous entry requests, transaction rollback, invitation expiry, owner withdrawal, and clock advances. The ZIP is source-complete to the mapped P09 requirements, but it is not a deployed or live acceptance-tested service. HTTPS deployment, keeping a Workshop and Competition open, pushing the exact tested version to `main`, and privately submitting live/repository URLs, commit ID and dedicated credentials remain deployment/submission steps that require your hosting and GitHub accounts.
