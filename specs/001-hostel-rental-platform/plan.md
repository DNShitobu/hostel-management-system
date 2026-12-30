# Implementation Plan: Hostel and property rental platform

**Branch**: `001-hostel-rental-platform` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## Summary

A mobile-friendly web application with three areas: public search and tenant actions,
a landlord dashboard, and an admin review queue.

## Technical Context

**Language/Version**: TypeScript

**Primary Dependencies**: Next.js, Tailwind CSS, Prisma

**Storage**: MySQL 8.0. Photos, IDs and contracts on local disk at first, behind one
storage module so they can move to cloud storage later. Sign-in is part of the app.

**Testing**: Vitest for rules and database behaviour; main journeys walked in the browser

**Target Platform**: Phone and desktop browsers, installable as a web app

**Project Type**: One web application

**Outside services**: Paystack (mobile money and card, split payments), an SMS
provider, an email provider. None is needed to run locally: messages and one-time codes
are written to the server log, and payments use Paystack's test keys. Hosting is chosen
before going online.

**Performance Goals**: Search results in under 2 seconds on a 3G-class connection

**Scale/Scope**: First release for one university area, assumed under 500 properties
and 10,000 users

Paystack's current support for split payments to mobile money wallets, and its fees,
need checking before this choice is final.

## Screens

| Who | Screens |
|---|---|
| Visitor or tenant | Home with search, results, listing, book viewing, apply, sign contract, pay, my bookings |
| Landlord | My properties, add or edit property, viewing requests, applications, rooms and payments |
| Administrator | Verification queue, reports, users |

## Main flow

```text
Landlord lists -> Admin verifies -> Student searches -> Views (optional)
-> Applies -> Landlord accepts (48h hold) -> Both sign -> Pays -> Tenancy active
```

## Data model

```text
users 1--* properties 1--* rooms 1--* units
users 1--* viewings *--1 properties
users 1--* applications *--1 units
applications 1--1 contracts 1--* payments
conversations (property, tenant, landlord) 1--* messages
```

`properties.latitude` and `properties.longitude` are optional `DECIMAL(9,6)` columns.
Maps use Leaflet with OpenStreetMap tiles, with a link to Google Maps for directions.
The free OpenStreetMap tile server is for light use, so choose a tile provider before
going online. The server sends only a rounded position until a viewing is confirmed.

`rooms.letting_mode` is `whole` (one unit) or `bed` (one unit per bed). The mode cannot
change while the room has an active hold or tenancy.

MySQL has no exclusion constraint for date ranges, so the one-tenant rule is a
transaction: lock the unit row (`SELECT ... FOR UPDATE`), check for an application in
an active state (held, signed, paid) with overlapping dates, then insert the hold.

## Key decisions

Contracts are signed in the app: the user confirms a one-time code sent to their
phone and types their name. The system stores the time, IP address and a hash of the
PDF. A service such as Docusign can replace this later if a lawyer asks for it; it
adds a cost per contract.

Payment status changes only when the provider's signed webhook arrives and the amount
has been checked against the contract.

The application checks on every request that a user can only reach their own documents,
applications and payments. MySQL will not do this for us, so it has its own tests.

Locally, the server cannot receive Paystack's webhook without a tunnel. The app also
confirms a payment by asking Paystack's verify API from the server.

Contact details in messages are hidden by pattern matching on the server, keeping the
original for disputes. People can get round it (numbers spelled out, a note handed over
at a viewing), so it discourages bypassing and does not prevent it.

## Constitution Check

| Principle | How the plan meets it |
|---|---|
| Phone first | Web app designed at phone width first |
| One tenant per unit | Locked transaction and tests |
| Trust before money | Admin queue before publication; provider handles credentials |
| Records | Locked PDF, signing log, webhook-only payment status |
| Minimal data | Access checks in the app; contact details hidden until rent is paid |

## Release order

1. Listings, verification, search and map location (User Story 1). Pilot with a few real hostels.
2. Viewings and messaging (User Stories 2 and 6).
3. Applications and contracts (User Story 3).
4. Online payment (User Story 4).
5. Landlord management (User Story 5).

Release 1 is worth showing to students and landlords before anything else is built.

## Project Structure

```text
src/
  app/          pages for tenant, landlord and admin
  components/
  lib/          booking, payment, contract and notification rules
prisma/
  schema.prisma
  migrations/
tests/
  unit/
  e2e/
```
