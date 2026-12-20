# API operations used by the React application — Task 3

All paths below are relative to `/api`. Protected requests use `Authorization: Bearer <JWT>`. The server, not the browser, enforces roles and computes financial, scheduling, attendance and ranking outcomes.

## Public operations

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | API health check |
| GET | `/home` | Festival title, dates, clock, published event count and deadlines |
| GET | `/events` | Search/filter published events; includes remaining places |
| GET | `/events/:code` | Published event details and remaining places |
| GET | `/program?day=1&venue=<id>` | Public three-day programme, venue/day filtering, unscheduled/canceled status |
| GET | `/venues` | Public venue list used by programme filters |
| GET | `/events/:code/results` | Public immutable publication versions for a competition |

## Authentication and user management

| Method | Path | Roles | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Participant registration |
| POST | `/auth/login` | Public | Sign in and issue JWT |
| GET | `/me` | Any signed-in user | Current account |
| PATCH | `/me` | Participant | Update own profile |
| GET | `/users` | Admin | Search accounts by role/name/email |
| POST | `/users` | Admin | Create Organizer or Judge account |

## Festival, events and registration

| Method | Path | Roles | Purpose |
|---|---|---|---|
| GET | `/festival` | Public | Festival setup and stored clock |
| PUT | `/festival` | Admin | Configure festival title/date/clock |
| POST | `/festival/advance` | Admin | Advance stored festival clock |
| GET | `/my/events` | Organizer/Admin | Owned events or all events for admin |
| POST | `/events` | Organizer | Create event |
| PATCH | `/events/:id` | Event owner | Edit event before publication lock |
| POST | `/events/:id/publish` | Event owner | Publish event |
| POST | `/events/:id/unpublish` | Event owner | Unpublish before opening, unless results are locked |
| GET | `/registration/events` | Participant | Vacancies, queue, own status and event state |
| GET | `/registration/mine` | Participant | Entries, time-ordered sessions, waiting/unscheduled commitments, teams, invitations and notifications |
| POST | `/teams` | Participant | Create a competition team |
| POST | `/teams/:id/invitations` | Team captain | Invite participant by email |
| POST | `/invitations/:id/accept` | Invitee | Accept invitation |
| POST | `/invitations/:id/decline` | Invitee | Decline invitation |
| DELETE | `/invitations/:id` | Team captain | Revoke pending invitation |
| POST | `/entries` | Participant/captain | Submit workshop or competition entry |
| POST | `/entries/:id/withdraw` | Participant/Organizer | Original Task 2 withdrawal operation |
| POST | `/task3/entries/:id/withdraw` | Entrant/captain/event owner | Task 3 withdrawal and refund entitlement |
| POST | `/teams/:id/leave` | Participant | Leave unlocked team |
| POST | `/teams/:id/transfer` | Team captain | Transfer captaincy |
| GET | `/organizer/events/:code/claims` | Event owner/Admin | Confirmed and ordered waiting claims; private rosters limited to owner |

## Venues and schedule allocation

| Method | Path | Roles | Purpose |
|---|---|---|---|
| POST | `/venues` | Admin | Create unique venue code/name/seat count |
| PATCH | `/venues/:id` | Admin | Update venue; capacity reduction checked against all allocations |
| GET | `/events/:code/available-judges` | Event owner/Admin | List Judge accounts for assignment |
| PUT | `/events/:code/judges` | Event owner/Admin | Assign exactly three distinct Judges; frozen after first submitted evaluation |
| POST | `/events/:code/allocate` | Event owner/Admin | First allocation or move; requires `expectedVersion`, venue, day, start and end |
| GET | `/events/:code/allocation` | Event owner/Admin | Retrieve current allocation and version |

Example allocation request:

```json
{
  "venueId": "<venue-id>",
  "day": 1,
  "start": "2027-02-01T04:00:00.000Z",
  "end": "2027-02-01T05:30:00.000Z",
  "expectedVersion": 0
}
```

Times are UTC ISO strings representing the selected Pakistan-time session. The server validates local PKT boundaries, venue capacity, overlapping venue sessions, assigned judges and confirmed participant commitments. Conflict responses contain event identifiers/details only, not private rosters.

## Invoices, payments and refunds

| Method | Path | Roles | Purpose |
|---|---|---|---|
| GET | `/billing/mine` | Participant | Own invoices, payments and refund installments |
| GET | `/entries/:id/statement` | Entry roster member | Full statement, including after withdrawal |
| POST | `/entries/:id/payments` | Workshop entrant/recorded captain | Submit simulated payment for full outstanding balance |
| PATCH | `/payments/:id/decision` | Admin | Verify or reject pending payment; rejection requires reason |
| POST | `/invoices/:id/refunds` | Admin | Record a refund installment by unique transaction ID |
| GET | `/admin/payments` | Admin | Payment decision queue/history |
| GET | `/admin/financial-report` | Admin | Status counts, verified receipts, refunds and net cash retained; optional organizer and event filters |
| GET | `/admin/financial-history?entryId=...` | Admin | Retrieve statement by entry ID |
| GET | `/admin/financial-history?reference=...` | Admin | Retrieve statement by payment reference |

Financial operations use a shared normalized reference registry and idempotency records. The UI does not connect to a real payment provider.

## Attendance, judging, results and appeals

| Method | Path | Roles | Purpose |
|---|---|---|---|
| POST | `/events/:code/cancel` | Admin | Cancel published event before attendance opens |
| POST | `/events/:code/attendance/open` | Event owner/Admin | Freeze scheduled session and confirmed roster after registration closes |
| GET | `/events/:code/attendance` | Event owner/Admin | Retrieve frozen attendance register |
| PATCH | `/events/:code/attendance/:memberId` | Event owner/Admin | Mark present/absent; present requires settled invoice |
| POST | `/events/:code/attendance/finalize` | Event owner/Admin | Finalize when every member has a decision |
| GET | `/judge/competitions` | Judge | Only assigned competitions, eligible teams and personal progress |
| PUT | `/judge/events/:code/teams/:teamId/draft` | Assigned Judge | Save private 0–100 whole-number draft scores |
| POST | `/judge/events/:code/teams/:teamId/submit` | Assigned Judge | Append a versioned evaluation submission |
| POST | `/events/:code/results/publish` | Event owner | Publish immutable first ranking |
| POST | `/events/:code/appeals` | Ranked team captain | Submit one criterion appeal with written grounds |
| PATCH | `/appeals/:id/decision` | Admin | Accept/reject appeal with reasons; acceptance publishes a new ranking |

## Notifications and audit

| Method | Path | Roles | Purpose |
|---|---|---|---|
| GET | `/notices` | Participant | Task 2 registration notifications |
| PATCH | `/notices/:id/read` | Participant | Mark Task 2 notice read |
| GET | `/task3/notices` | Signed-in user | Task 3 allocation/payment/cancellation/result notifications |
| PATCH | `/task3/notices/:id/read` | Signed-in user | Mark Task 3 notice read |
| GET | `/admin/audit-trail?event=CODE&action=...` | Admin | Trace actor, festival time and before/after values |

## Concurrency and data integrity

- MongoDB transactions protect multi-document registration, payment, refund, cancellation and allocation operations.
- Venue allocation increments a shared venue revision inside the transaction so incompatible concurrent reservations conflict.
- Event allocation uses an optimistic `expectedVersion`; stale changes are rejected.
- Unique indexes protect venue codes, invoice-per-entry, payment references, one pending payment per invoice, refund transaction IDs, global financial references, attendance member rows, judge/team evaluation rows and appeal-per-team-per-competition.
- Idempotency records prevent repeated allocation, cancellation, payment and refund requests from repeating side effects.
