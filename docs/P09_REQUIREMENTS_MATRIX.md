# CSC336 Task 2 — P09 implementation checklist

This checklist maps the supplied two-page P09 brief to the project implementation. “Implemented in source” means the relevant UI/API/model logic is present; it does not mean the workflow has been live-tested against the user's MongoDB deployment.

| Requirement from the brief | Implementation location |
|---|---|
| Individual workshop entries; competition entries as teams; one event place per entry | `server/src/p09.js` — `POST /entries`; `Entry` model |
| Participant sees vacancies, queue size, own status, requests a place/waitlist, allowance and history | `GET /registration/events`, `GET /registration/mine`; Participant dashboard in `client/src/App.jsx` |
| Create named competition team; captain counts toward four; one team per participant per competition; team details and pending invites | `POST /teams`, team/invitation queries; `Team` and `Invitation` models; My teams UI |
| Five confirmed entries maximum across the festival, including closed events; team confirmations count per member; waiting does not consume allowance | `confirmedCount`, `eligible`, `POST /entries`, `settleAll` in `server/src/p09.js` |
| Full event accepts waiting claims until close; otherwise-valid capped participant may wait | `POST /entries` and `settleAll` |
| Organizer sees only own events, capacity, occupancy, vacancies, queue, ordered claims, rosters, status and blockers | `GET /my/events`, `GET /organizer/events/:code/claims`; Claims UI |
| Eligible waiting claims ahead of new applicants; no vacancy while an eligible claim exists | `POST /entries` invokes `settleAll`; `settleAll` promotes eligible claims before returning; waiting queue sorted by `compareWaitingClaims` |
| Invite registered participants by email; only captain can invite/revoke; recipient alone accepts/declines; one pending invite per team/person | Invitation routes in `server/src/p09.js`; partial unique invitation index in `server/src/models.js` |
| Invitation/revocation notices to invitees; acceptance/refusal notices to captains | `notify` calls in invitation routes; persistent `Notice` model |
| Entrant, recorded captain, or event owner may withdraw before close; owner supplies reason | `POST /entries/:id/withdraw`; owner withdrawal prompt in Claims UI |
| Withdrawal settles eligible claims across all open events, earliest close then event-code text; no displacement | `settleAll`, `compareEventPriority`; withdrawal transaction |
| Captain submits all 2–4 accepted members; event must be open; allowance checked if place is available; simultaneous requests serialized | `POST /entries`; MongoDB transaction and shared Festival revision lock |
| Duplicate submissions do not create another active entry; invalid/unauthorized operations roll back | Active-entry checks and transaction wrapper in `server/src/p09.js`; unique partial active-entry index in `server/src/models.js` |
| History retains entry ID, event code, original roster/captain, submission time, confirmation time and current status; promotion preserves ID/time | `Entry` fields and `GET /registration/mine`; promotion updates the existing entry |
| Division B, then A, then C; same-division submission order is stable; blocked claims retain queue position | `compareWaitingClaims` in `server/src/registrationRules.js`; `submissionSequence` stored on Festival and Entry |
| Joining/forming a team expires the participant's other pending invites for that competition; invitation history records all outcomes | `expireInvitations`; `Invitation` model; sent/received invitation lists |
| Waiting/confirmed entries lock roster/captaincy and expire team invites; withdrawal unlocks; only confirmed entries consume place/allowance; fresh entry gets new ID | `POST /entries`, `expireInvitations`, withdrawal and closing-time processing |
| Entry decisions, promotions, withdrawals and waiting expiry create dated notices for each entrant; no notices for rejected/repeated operations; read state persists | `notify`, `Notice` model, `/notices` routes and Notifications UI |
| Members can leave unlocked teams only while registration open; captain transfers leadership first | `POST /teams/:id/leave`, `POST /teams/:id/transfer`; team controls in Participant UI |
| Festival clock expires invitations/waiting entries at every crossed close; waiting teams unlock; confirmed entries stand | `processFestivalAdvance` in `server/src/p09.js`; admin festival clock controls |
| Current outcomes on refresh, role-based access, mobile navigation and direct links | Express `auth`/`allow` middleware, React Router routes, responsive CSS |

## Automated checks included

- `cd server && npm test` runs the pure scheduling/date rule tests in `server/test/registrationRules.test.js`.
- `node --check` was run on all server source and test files.
- The React JSX files were syntax-transpiled with the installed TypeScript compiler.

## Acceptance checks still requiring a real MongoDB replica set and deployment

The P09 workflow uses MongoDB transactions, so it must be tested against MongoDB Atlas or a local replica set. This workspace did not have the project dependencies installed or a MongoDB connection available; therefore it could not perform live concurrent-registration, transaction rollback, email/in-app delivery, or browser end-to-end acceptance tests. The ZIP is a completed source package with automated rule tests, not proof of a deployed/acceptance-tested service.
