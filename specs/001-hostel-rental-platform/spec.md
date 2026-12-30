# Feature Specification: Hostel and property rental platform

**Feature Branch**: `001-hostel-rental-platform`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "Students find it difficult to identify vacant hostels and landlords or house owners find it difficult to let students know that there are vacancies in their property. We want to create a hostel or property management system where landlords can list out available properties and their prices and those who are interested can book to see the facility, rent it, sign digital contract, if possible make payment on it. It should be user friendly and easy to use."

## The problem

Students don't know where the vacancies are, and owners can't reach the students who
are looking. Today both sides depend on walking around, posters, friends and agents.
The platform puts current vacancies and prices in one place and carries a student from
search to a signed, paid tenancy.

## Users

| User | What they need |
|---|---|
| Student or other tenant | Find a vacant room they can afford, see it, secure it without being cheated |
| Landlord or caretaker | Show vacancies, handle viewing requests, know who has paid |
| Administrator | Check landlords and listings, handle complaints |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find a vacant room (Priority: P1)

A landlord registers, adds a property with its rooms, photos and prices, says for each
room whether it is let whole or by bed space, and submits it. An administrator checks it and it goes live. A student
searches by school or area, price, room type and gender, and opens a listing.

**Why this priority**: This solves the stated problem by itself, even if everything
else is still done offline.

**Independent Test**: Publish one property and find it by search from a phone.

**Acceptance Scenarios**:

1. **Given** a verified property with 2 free bed spaces in a room let by bed space, **When** a student filters by
   that area and price range, **Then** the listing appears showing 2 spaces.
2. **Given** an unverified property, **When** anyone searches, **Then** it does not appear.
3. **Given** a room with no free spaces, **When** a student searches, **Then** it is not
   offered as available.

### User Story 2 - Book a viewing (Priority: P2)

A student picks one of the landlord's viewing times. The landlord confirms or proposes
another. Both get a reminder.

**Why this priority**: Most people will not pay for a room they have not seen.

**Independent Test**: Request, confirm and cancel a viewing between two accounts.

**Acceptance Scenarios**:

1. **Given** an open viewing slot, **When** a student requests it, **Then** the landlord
   is notified and the student sees "waiting for confirmation".
2. **Given** a confirmed viewing, **When** either side cancels, **Then** the other is told
   and the slot reopens.

### User Story 3 - Reserve and sign (Priority: P3)

A student applies for a room or a bed space, as the landlord offers it. The landlord
accepts. It is held while the
student reads the contract and signs on screen, then the landlord signs.

**Why this priority**: It turns interest into an agreement and stops double letting.

**Independent Test**: Take one application through to a contract both sides can download.

**Acceptance Scenarios**:

1. **Given** the last free room or bed space, **When** two students try to reserve it, **Then** only
   one succeeds and the other is told it has been taken.
2. **Given** an accepted application, **When** both parties sign, **Then** each can
   download the same PDF with names, room, price, period, terms and signing times.
3. **Given** a held space, **When** the hold time passes without signature and payment,
   **Then** the space becomes available again.

### User Story 4 - Pay online (Priority: P4)

The student pays with mobile money or card. Both sides get a receipt and the tenancy
becomes active.

**Why this priority**: Useful, and the user described it as "if possible". Landlords can
record cash or bank payments by hand until then.

**Independent Test**: Complete a payment in the provider's test mode.

**Acceptance Scenarios**:

1. **Given** a signed contract, **When** the provider confirms payment, **Then** the
   tenancy is active, the space is marked occupied and a receipt is issued.
2. **Given** a failed or abandoned payment, **When** the student returns, **Then** nothing
   is marked paid and they can try again while the hold lasts.

### User Story 5 - Manage the property (Priority: P5)

A landlord sees every room, who occupies it, what has been paid and what is free next
session, and can relist a space when a tenancy ends.

**Why this priority**: It keeps listings accurate after the first letting.

**Independent Test**: End a tenancy and check the space shows as vacant again.

**Acceptance Scenarios**:

1. **Given** an active tenancy, **When** it reaches its end date, **Then** the landlord is
   asked to renew it or release the space.

### User Story 6 - Talk on the platform (Priority: P2)

A student and a landlord message each other about a listing inside the platform, and
the whole history is kept, much as on Airbnb.

**Why this priority**: It keeps a record for disputes and gives neither side a reason
to leave the platform. It ships with viewings.

**Independent Test**: Hold a conversation between two accounts and reload it later.

**Acceptance Scenarios**:

1. **Given** a listing, **When** a student sends a question, **Then** the landlord is
   notified and both can read the thread later.
2. **Given** a tenancy not yet paid for, **When** a message contains a phone number,
   email address or link, **Then** that part is hidden and the sender is told why.

### Edge Cases

- A landlord lets a room offline: they must be able to mark it taken in two taps.
- Listings go stale: ask the landlord to confirm vacancies, and hide listings not
  confirmed within 30 days.
- Payment confirmation arrives after the hold expired and someone else took the space:
  flag it for refund and notify an administrator.
- Fake landlord or copied photos: students can report a listing, which an administrator
  can suspend at once.
- Price changes after a student applied: the student's contract keeps the price shown
  when they applied unless they agree to the new one.
- Applicant under 18: a guardian is needed before signing.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Users MUST be able to register and sign in with a phone number or email.
- **FR-002**: Landlords MUST be able to add properties and rooms, declare each room as
  let whole or by bed space, and set prices per period, photos, amenities, house rules and location.
- **FR-003**: Administrators MUST verify a landlord and property before publication.
- **FR-004**: Visitors MUST be able to search and filter without an account.
- **FR-005**: The system MUST count vacancies as each landlord declared: free rooms for
  whole-room letting, free bed spaces for bed-space letting. Listings MUST say which.
- **FR-006**: Students MUST be able to request, reschedule and cancel viewings.
- **FR-007**: The system MUST hold a room or bed space for 48 hours after acceptance and
  allow only one active hold or tenancy on it for any overlapping dates.
- **FR-008**: The system MUST generate a contract from a template plus the landlord's
  extra terms, collect both signatures and lock the signed copy.
- **FR-009**: The system MUST take payment by mobile money and card through a payment
  provider and issue receipts.
- **FR-010**: Landlords MUST be able to record a payment made outside the platform.
- **FR-011**: The system MUST notify users by SMS or email about viewings, applications,
  signatures and payments.
- **FR-012**: Users MUST be able to report a listing, and administrators to suspend it.
- **FR-013**: Landlords MUST have one view of rooms, occupants, payments and end dates.
- **FR-014**: Neither side's phone number or email MUST be shown to the other until rent
  has been paid through the platform. The exact address and directions are shown once a
  viewing is confirmed.
- **FR-022**: Users MUST be able to delete their account after re-entering their password.
  Personal details, properties and uploaded files are removed; past messages stay,
  shown as from a deleted user.
- **FR-023**: Landlords MUST be able to remove uploaded photos and documents, except the
  last identity or ownership document of a listing that is published or in review.
- **FR-024**: Administrators MUST be able to lift a suspension, which returns the listing
  to review, and to dismiss a report.
- **FR-025**: Users MUST be able to reset a forgotten password with a one-time code that
  expires after 15 minutes. Locally the code is written to the server log.
- **FR-020**: Landlords MAY add a property's map coordinates, by using their current
  location, placing a pin or typing latitude and longitude. A listing can be published
  without them.
- **FR-021**: Where coordinates exist, students MUST see the property on a map in the
  platform: an approximate area before a viewing is confirmed, then the exact pin with
  directions. Without coordinates the listing shows the area name and written address
  rules as before.
- **FR-015**: Students and landlords MUST be able to message each other per listing.
  Messages MUST be kept and cannot be edited or deleted by either side.
- **FR-016**: Before payment, the system MUST hide phone numbers, email addresses and
  links in messages. Administrators may read a thread only when it is reported or
  disputed, and users MUST be told this.
- **FR-017**: Each confirmed viewing MUST have a code the student gives the landlord on
  arrival, recording that the introduction happened through the platform.
- **FR-018**: After a viewing, the system MUST ask both sides whether the room was taken.
- **FR-019**: Landlord terms MUST state that the fee is owed on a letting to anyone
  introduced through the platform within 6 months of the viewing, however it is paid.
  Breaking this can suspend the landlord's listings.

### Key Entities

- **User**: a person, with role (tenant, landlord, caretaker, administrator) and verification state.
- **Property**: a hostel or house with location, rules and photos; belongs to a landlord.
- **Room**: a room within a property, with capacity, gender rule, price and letting mode
  (whole or by bed space).
- **Unit**: the thing that is let. A whole room is one unit; a room let by bed space has
  one unit per bed.
- **Viewing**: a student, a property, a time and a status.
- **Application**: a student's request for a unit for a period, with any hold.
- **Contract**: the agreed terms, signatures and locked PDF for one application.
- **Payment**: amount, method, provider reference and status against a contract.

## Success Criteria *(mandatory)*

- **SC-001**: A student finds a suitable vacant room within 3 minutes of opening the site.
- **SC-002**: A landlord publishes a first property (before review) in under 10 minutes.
- **SC-003**: No room or bed space is ever let twice for the same period.
- **SC-004**: 8 in 10 first-time users book a viewing without help.
- **SC-005**: Listings are reviewed within 2 working days.
- **SC-006**: Reserve, sign and pay takes under 15 minutes once a student has decided.

## Assumptions

These were not in the description. Correct any that are wrong.

- The first launch is in Ghana, around one university, priced in cedis per academic year.
- It is a website that works well on phones. No app store release at first.
- The platform does not keep tenants' money. The payment provider sends it to the
  landlord, less the platform fee. Proposed fees are in
  a separate note kept outside the repository and are not yet agreed.
- Electronic signatures are acceptable for these tenancies. A lawyer should confirm
  this, review the contract template and advise how rent-advance limits apply.
- Out of scope for the first release: maintenance requests, utility billing, roommate
  matching, voice or video calls and reviews.
