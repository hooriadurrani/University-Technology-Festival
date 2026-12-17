# University Technology Festival — MERN Project

This is a runnable MERN starter implementing the CSC336 terminal-exam specification:
11 directly addressable views, role-based access, event catalog/search/filter/sort/pagination,
organizer event management, admin festival clock/configuration, and server-side policy checks.

## Requirements
- Node.js 20+ recommended
- MongoDB Atlas or local MongoDB
- VS Code

## 1. Install
Open this folder in VS Code. Open **two CMD terminals**.

Backend terminal:
```cmd
cd server
copy .env.example .env
npm install
npm run dev
```
Edit `server/.env` and set `MONGO_URI` and a long `JWT_SECRET` first.

Frontend terminal:
```cmd
cd client
npm install
npm run dev
```
Open the Vite URL (normally http://localhost:5173).

## 2. First admin
For safety, public registration creates participants only. Create the first administrator using the one-time seed script:
1. Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `server/.env`.
2. Run `npm run seed:admin` from `server`.
3. Sign in with that account.
4. Use Admin Dashboard → Users to create organizers and judges.

Do not commit `.env`. The supplied `.gitignore` excludes it.

## 3. Configure festival
Admin Dashboard → Festival Setup:
- Enter title and first date.
- Set initial festival clock in Pakistan time.
- Save configuration.
- The first publication locks the three festival dates.
- Clock can only be advanced, never moved backwards.

The first date and following two calendar days make the three-day festival.
Event closing must be before midnight at the start of the first festival date, as required by the paper.
The clock is stored as an ISO timestamp and displayed in Asia/Karachi.

## 4. Important notes
- The app uses server-side checks; frontend hiding is not the security boundary.
- Event code is immutable and unique.
- Drafts are visible to their owner and admins only.
- Only an event owner can edit/publish/unpublish.
- Published events can only be published/unpublished before opening; after opening only title/description can change.
- Workshop overlap policy is checked against all published windows with equal fees.
- Event states are calculated from the stored festival clock.
- Email uniqueness is case-insensitive across roles.
- Judges can only view their own identity.
- This is a complete coursework implementation scaffold, but you must run the acceptance tests yourself, configure real services, create the required two organizers/seven events, deploy over HTTPS, and verify from a fresh browser before submission.

## 5. Deployment
Deploy `server` to a Node host and `client` to a static host, configure the client `VITE_API_URL` to the deployed API URL, and set server environment variables on the hosting provider. Configure CORS to allow the deployed frontend origin. Use HTTPS for both. Do not place secrets in frontend environment variables or GitHub.
