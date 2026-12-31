# Tasks: Release 1, listings, verification, search and map

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

**Scope**: User Story 1, with FR-001 to FR-005, FR-012, FR-014 (no contact details on
listings), FR-020, FR-021 (public sees the approximate area only, because viewings do
not exist yet) and the stale-listing and let-offline edge cases.

**Not in this release**: User Stories 2 to 6.

## Phase 1: Setup

- [x] T001 Create the Next.js app and dependencies in `package.json`, `tsconfig.json`, `next.config.ts`
- [x] T002 Run a private MySQL 8 instance on port 3307 and record it in `scripts/db.ps1`, `.env`, `.env.example`, `.gitignore`

## Phase 2: Foundation

- [x] T003 Define the schema in `prisma/schema.prisma` and create the first migration
- [x] T004 Write failing tests for listing rules in `tests/unit/rules.test.ts`
- [x] T005 Implement vacancy, visibility, access, approximate-location and contact-hiding rules in `src/lib/rules.ts`
- [x] T006 [P] Implement sessions and passwords in `src/lib/auth.ts` (FR-001)
- [x] T007 [P] Implement private file storage with type and size checks in `src/lib/storage.ts`
- [x] T008 Page layout and styles in `src/app/layout.tsx`, `src/app/globals.css`

## Phase 3: User Story 1 (P1), find a vacant room

**Independent test**: a landlord submits a property, an admin approves it, and a visitor
finds it by search on a phone-width screen.

- [x] T009 [US1] Write failing database tests for search and review in `tests/integration/listings.test.ts`
- [x] T010 [US1] Implement property, room, unit, review and search operations in `src/lib/listings.ts`
- [x] T011 [US1] Register, sign-in and sign-out pages in `src/app/(auth)/`
- [x] T012 [US1] Landlord pages: properties, rooms, photos, documents, location, submit, mark taken, confirm vacancies in `src/app/landlord/`
- [x] T013 [US1] Admin review queue and reports in `src/app/admin/`
- [x] T014 [US1] Search and filters in `src/app/page.tsx`
- [x] T015 [US1] Listing page with report form in `src/app/listings/[id]/page.tsx`
- [x] T016 [US1] Map component and location picker in `src/components/`
- [x] T017 [US1] Protected file route in `src/app/files/[id]/route.ts`
- [x] T018 [US1] Sample data and test accounts in `prisma/seed.ts`

## Phase 4: Finish

- [x] T019 Run tests, type check and production build
- [x] T020 Walk the independent test in the browser at phone width
- [x] T021 Write setup steps in `README.md`

## Dependencies

Phase 1, then 2, then 3, then 4. T009 comes before T010. T010 comes before T012 to T015.
T006 and T007 can be done in parallel.

## Phase 5: Release 1 gaps (FR-022 to FR-025)

- [x] T022 Failing tests for deletion, file removal, lifting and reset in `tests/integration/account.test.ts`
- [x] T023 `User.deletedAt` and `PasswordReset` in `prisma/schema.prisma`
- [x] T024 Account deletion and password reset in `src/lib/account.ts`
- [x] T025 File removal, lift suspension, dismiss report in `src/lib/listings.ts`
- [x] T026 Pages and buttons in `src/app/account/`, `src/app/(auth)/reset/`, `src/app/landlord/`, `src/app/admin/`
- [x] T027 End-to-end tests of every journey in `tests/e2e/`

## Phase 6: Release 2, viewings and messaging (US2, US6; FR-006, FR-011, FR-014 to FR-019, FR-021)

Decisions for this release: times are Ghana time; only tenant accounts book and start
conversations; messages are stored with contact details already hidden; a conversation
outlives a deleted property; reminders are sent by `npm run reminders`, to be scheduled
when the site goes online; landlords accept the terms before offering viewing times.

**Independent test**: a landlord offers a time, a student books it, the landlord confirms,
the student sees the address and code, both message, and the landlord enters the code.

- [x] T028 Failing tests in `tests/integration/viewings.test.ts` and `messages.test.ts`
- [x] T029 Slot, viewing, thread and message models in `prisma/schema.prisma`
- [x] T030 [US2] Booking, confirming, proposing, moving, cancelling, code, follow-up and reminders in `src/lib/viewings.ts`
- [x] T031 [US6] Conversations, hiding, reporting and unread counts in `src/lib/messages.ts`
- [x] T032 [US2] Pages in `src/app/viewings/`, `src/app/listings/[id]/`, `src/app/landlord/[id]/`, `src/app/terms/`
- [x] T033 [US6] Pages in `src/app/messages/` and reported conversations in `src/app/admin/`
- [x] T034 Cancel viewings on suspension and account deletion in `src/lib/cancel.ts`
- [x] T035 End-to-end journey in `tests/e2e/release2.spec.ts`
