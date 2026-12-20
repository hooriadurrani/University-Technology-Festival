# CSC336 / Final Task 3 / P09 — requirement-by-requirement matrix

This matrix follows the supplied three-page Task 3 PDF. “Source implemented” means code/UI is present in this ZIP. “Live acceptance still required” means the workflow must still be exercised against MongoDB Atlas and the deployed HTTPS frontend/API before submission.

| # | Requirement from Sir's PDF | Source implementation |
|---:|---|---|
| 1 | Public can browse the three-day programme by day and venue, open an event and see remaining places. | `GET /program`, `GET /events/:code`, `ProgramPage`, `Details` |
| 2 | Published events awaiting allocation remain registerable and are identified as unscheduled. | Registration state remains based on the registration window; programme returns `unscheduled`; `ProgramPage` labels it. |
| 3 | Participants see confirmed sessions in time order, with waiting and unscheduled commitments separately. | `GET /registration/mine` returns `confirmedSessions`, `waitingEntries`, `unscheduledCommitments`; Participant dashboard sections. |
| 4 | Every confirmed entry has one invoice, including earlier confirmed entries. | `Invoice` unique `entry` index; invoice created on direct confirmation/promotion; `migrations.js` backfills earlier confirmed entries at API startup. |
| 5 | 10% discount only when confirmation is strictly before registration midpoint. | `task3Rules.calculateCharge`; `billing.js`. |
| 6 | Original confirmation time determines the amount, including entries promoted from waiting. | Invoice stores `confirmedAt`; invoice created on actual confirmation/promotion using festival clock. |
| 7 | Rupee amounts round to nearest whole rupee, halves up. | `roundRupeesHalfUp` / `calculateCharge` in `task3Rules.js`. |
| 8 | Admin maintains unique venue code, name and positive seat count. | `Venue` schema and `POST/PATCH /venues`; Venue Management UI. |
| 9 | Workshop seat requirement equals advertised places; Competition requires four seats per admitted team. | `requiredVenueSeats` and allocation capacity validation. |
| 10 | Capacity reduction preserves every existing allocation. | `PATCH /venues/:id` checks all active allocations inside a transaction and locks venue revision. |
| 11 | Organizer assigns owned event to one venue on one festival day. | `POST /events/:code/allocate`; event-owner authorization. |
| 12 | Sessions start/end on hour or half-hour from 09:00–18:00 Pakistan time and have positive duration. | `isAllowedSession` and allocation validation. |
| 13 | Back-to-back sessions are allowed; venue, confirmed participant and assigned judge cannot overlap. | Strict interval-overlap checks in `checkAllocation`; participant confirmation also checks `scheduleRules.js`. |
| 14 | Workshop entrant or recorded captain can submit simulated payment for full outstanding balance. | `POST /entries/:id/payments`; role/entry check and exact full-balance validation. No real payment provider is used. |
| 15 | Zero-charge invoice is settled immediately. | `createInvoiceForConfirmedEntry` sets `balance: 0` and `settledAt` for zero charge. |
| 16 | All submitted roster members retain statement access after withdrawal. | `GET /entries/:id/statement` checks immutable entry roster, not active status. |
| 17 | Conflicting move identifies affected records without exposing private roster. | Allocation returns conflict kind, event code/title/day/session only. |
| 18 | Rejected move leaves original programme intact. | Allocation changes run in MongoDB transaction; validation occurs before commit. |
| 19 | First allocation and successful moves notify confirmed participants. | Task 3 `TaskNotice` records in allocation transaction. |
| 20 | Simultaneous incompatible venue reservations allow only one success. | Shared `Venue.allocationRevision` write in allocation transaction serializes reservations. Requires replica-set concurrency test. |
| 21 | Obsolete session version is rejected; organizer can retrieve current allocation. | `expectedVersion` in allocation; `GET /events/:code/allocation`; UI refresh action. |
| 22 | Any member conflict prevents confirmation, but does not block joining a full event queue. | `hasParticipantScheduleConflict` blocks confirmation/promotion; full-event submission can remain waiting. |
| 23 | After schedule change or withdrawal, open events receive eligible vacancies by earliest closing then event code. | `settleAll` called after allocation and withdrawal; `compareEventPriority`. |
| 24 | Within each event, B then A then C division priority, then original queue order. | `compareWaitingClaims` and stored submission sequence. |
| 25 | Promotion immediately counts against each member's five-entry allowance; skipped claims keep their queue status. | `confirmedCount`, `eligible`, and `settleAll`. |
| 26 | Admin verifies/rejects pending payment and records rejection reason. | `PATCH /payments/:id/decision`; Finance & Payments UI. |
| 27 | One pending payment per entry. | Route guard and partial unique `Payment` index per invoice. |
| 28 | Payment references unique festival-wide after trimming/case folding, including rejected references. | `referenceKey` and unique `FinancialReference.key`; rejected records are retained. |
| 29 | Replacement payment requires fresh reference; settled invoice accepts no further payment. | Global financial reference guard and invoice balance check. |
| 30 | Attendance opens after registration closes using festival clock for a scheduled event. | `POST /events/:code/attendance/open`. |
| 31 | Attendance opening freezes venue, session and roster. | Attendance opening requires allocated event and snapshots confirmed roster into `Attendance`; allocation is locked after opening. |
| 32 | Every confirmed member gets present/absent before finalization. | `PATCH /events/:code/attendance/:memberId`; finalize rejects remaining null decisions. |
| 33 | Only members of fully settled entries can be marked present. | Attendance present action requires an invoice with zero balance. |
| 34 | Final attendance cannot be revised. | Finalized timestamp blocks further attendance updates. |
| 35 | Voluntary withdrawal refund is 70% of verified payment; organizer withdrawal is 100%; halves round up. | `refundEntitlement` in `task3Rules.js`; Task 3 withdrawal route. |
| 36 | Withdrawal voids balance and pending submission; later registration has a new statement. | Task 3 withdrawal marks pending payments rejected/void, balance zero; each new Entry gets a new Invoice. |
| 37 | Three distinct judges are selected for each scheduled Competition. | `PUT /events/:code/judges`; allocation rejects Competition without exactly three assigned judges. |
| 38 | Judge sees only assigned competitions, session, eligible teams and own evaluation progress. | `GET /judge/competitions` scoped by `judgeIds`; progress query scoped to `req.user`. |
| 39 | Judge assignments become fixed after first evaluation submission. | Judge update checks existing submitted evaluations before changing assignment. |
| 40 | Workshop attendance has no competitive scores. | Judge/evaluation routes require `format === Competition`; attendance applies to both formats. |
| 41 | Admin can cancel published event until attendance opens. | `POST /events/:code/cancel`; Admin Event Control UI. |
| 42 | Cancellation releases venue/judges/active entries, withdraws entries, ends pending invitations, removes session and preserves public cancellation record. | Cancellation transaction clears allocation/judges, withdraws active entries, expires invitations, retains published event with cancellation data and audit. |
| 43 | Canceled event cannot be reopened. | Publish/unpublish/allocation/registration/judge operations reject canceled event. |
| 44 | Cancellation makes all verified payments fully refundable, including earlier withdrawn entries, less refunds already paid. | Cancellation iterates all entries and sets `refundEntitlement=verifiedAmount`, `refundDue=entitlement-refundsPaid`. |
| 45 | Admin can settle refund in installments with distinct transaction ID, each no more than unpaid entitlement. | `POST /invoices/:id/refunds`; unique global financial reference; Finance UI. |
| 46 | Team qualifies only when captain and at least 75% roster present, headcount rounded up. | `qualifiesTeam` and ranking calculation. |
| 47 | Excluded teams see reason and receive no rank. | Result publication includes excluded teams with reason and `rank: null`. |
| 48 | Judges save private drafts and submit only eligible-team scores after attendance final. | Draft/submit routes require assigned judge, finalized attendance and attendance eligibility; drafts are private. |
| 49 | Cancellation voids unpaid balances/pending payments and notifies every affected entrant, including changed refunds. | Cancellation transaction voids pending payments/balances, updates entitlement and creates Task 3 notifications for every historical roster. |
| 50 | Admin distinguishes verified-before-cancellation from pending-at-cancellation. | Verified payment remains `verified`; pending is marked `rejected` with `Voided by event cancellation`. |
| 51 | Simultaneous decisions respect balance/capacity; completed operations do not repeat effects; transaction IDs cannot be reused; retries produce one outcome. | MongoDB transactions, unique indexes, shared financial reference registry and idempotency records for allocation/payment/cancellation/refund operations; duplicate registration/withdrawal states are guarded. Live concurrency/retry acceptance still required. |
| 52 | Judges score Design, Execution, Impact as whole numbers 0–100; all three required. | Evaluation draft schema and route validation. |
| 53 | Judges may revise own submissions before publication; each submitted version retains author/time; draft never replaces submitted score. | `Evaluation.submissions[]` append-only versions; draft stored separately. |
| 54 | Participant sees original fee, discount, charge, verified amount, balance, refund entitlement, installments and refund due. | Statement API and Participant Billing/Statement pages. |
| 55 | Admin retrieves history by entry ID or payment reference. | `GET /admin/financial-history`; Finance page lookup. |
| 56 | Reports filter jointly by organizer and event; show status counts, verified receipts, refunds paid/outstanding and net cash retained. | `GET /admin/financial-report`; Finance page filters and report cards. |
| 57 | Each criterion averages three current judge submissions; weights Design 35%, Execution 20%, Impact 45%. | `recomputeRanking` uses latest submission per judge and `weightedScore`. |
| 58 | Rank by unrounded total, then unrounded Design average, then earlier original entry submission order; display two decimals, halves up. | Ranking sort uses raw values and `submissionSequence`; displayed fields use `roundScore2`. |
| 59 | Only event owner publishes when every eligible team has three submissions and at least one team qualifies. | `POST /events/:code/results/publish` owner and eligibility checks. |
| 60 | Unpublished evaluations remain private; publication locks ordinary edits, records immutable first ranking and notifies eligible members. | Judge-only progress endpoint; `ResultPublication` version records; event edit/unpublish lock; Task 3 notifications. |
| 61 | Visitors select competition/publication version; members see criterion averages, rank and score. | Public `/results/:code` page with publication-version selector and score table. |
| 62 | Recorded captain may challenge one criterion once per competition with written grounds. | `POST /events/:code/appeals`; unique event/team appeal index and captain authorization. |
| 63 | Appeal window is 24 festival hours from first publication, excluding closing instant; timely appeals remain actionable after closing. | Appeal route checks stored festival clock against version 1 publication time plus 24 hours. |
| 64 | Admin rules once with reasons; superseded-ranking ruling requires fresh review. | `PATCH /appeals/:id/decision`; pending-only state and current-version confirmation. |
| 65 | Accepted appeal uses a different certified whole score 0–100, preserves judge records/rulings and publishes one new ranking. | Appeal record stores ruling; evaluation submissions are untouched; `ResultPublication` appends next version. |
| 66 | Rejection leaves ranking intact; notify appellant and members whose rank/displayed score changes. | Rejection only updates appeal; acceptance compares rank/total/criterion values and notifies changed roster plus appellant. |
| 67 | Trace allocations, payments, cancellations and rulings by event/action, actor, festival time and before/after values; automated actor is System. | `AuditLog`, audit API and Admin Audit Trail page; automated promotions/expirations use actor `System`. |
| 68 | React uses deployed Node/Express API backed by MongoDB; server enforces permissions/outcomes; independent sessions agree after refresh. | React/Express/Mongoose source and JWT role middleware; persistence in MongoDB. Requires live deployment and multi-session acceptance testing. |
| 69 | Deploy final commit on existing HTTPS site and privately submit site/API URLs, repo/commit and dedicated role accounts including three judges. | Documented in README deployment/submission steps; requires user's hosting/GitHub accounts and private credentials, not available in this workspace. |
| 70 | Document API operations used by application; keep credentials out of GitHub. | `docs/API_OPERATIONS.md`, `.gitignore`, `.env.example`; real credentials must remain in host environment/private submission. |

## Verification boundary

- Pure rule tests are included and should pass with `cd server && npm test`.
- Server source syntax and React JSX syntax can be checked locally.
- The current build environment did not have network access to install npm dependencies, connect to the user's MongoDB replica set, or deploy to the existing HTTPS hosts. Therefore this matrix is a source mapping, not a claim that all live workflows have passed browser/database acceptance testing.
