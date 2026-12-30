# Hostel Management System Constitution

## Core Principles

### I. Phone first, plain language
Every screen MUST work on a small Android phone over a slow connection. A first-time
user MUST be able to search, book a viewing and pay without training.

### II. One unit, one tenant
The system MUST never let two people reserve or pay for the same room or bed space for
overlapping dates. This rule is enforced inside a database transaction and covered by
tests.

### III. Trust before money
A listing MUST NOT be public until the landlord's identity and right to let the
property have been checked. Payments go through a licensed payment provider; the
platform MUST NOT store card or mobile money credentials.

### IV. Every agreement and payment leaves a record
Signed contracts MUST be stored unchanged, with who signed and when. Payment status
MUST come from the provider's server confirmation, never from the user's browser.

### V. Collect only what is needed
Identity documents and phone numbers are visible only to the people who need them for
a booking. Users can ask for their data to be deleted, subject to legal record keeping.

## Technical constraints

One web application and one database until real usage shows a need for more.
No native mobile app in the first release.

## Development workflow

Work follows Spec Kit: specify, plan, tasks, analyse, implement. Booking, payment and
access rules have automated tests written before the code.

## Governance

Plans are checked against these principles before implementation. A change to a
principle is written here with a new version number and a reason.

**Version**: 1.1.0 | **Ratified**: 2026-12-30 | **Last Amended**: 2026-12-30

1.1.0: Principle II now covers whole rooms as well as bed spaces, as each landlord declares.
