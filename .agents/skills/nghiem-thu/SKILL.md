---
name: nghiem-thu
description: Check optional hair dye colour selection during booking and its placement on the salon calendar. Use when I review a booking change before accepting it and saving it to GitHub.
---

## Why

I want to have the customer's favourite hair dye colour ready for their appointment.

## Checks

1. Can customers choose their favourite hair dye colour when they book?
   - **How to check** — Read the form and submission in `src/client/components/booking-page.tsx` and the booking handler in `src/server/booking.ts`.
   - **Pass when** — A customer can choose a colour on /book and the booking saves that choice.

2. Can customers book with the colour left empty?
   - **How to check** — Read the field and submission in `src/client/components/booking-page.tsx`. Run `npm test` and inspect the guest booking in `src/server/booking.test.ts`. Check that the test sends what the form sends with no colour selected.
   - **Pass when** — The form allows booking without a colour and the matching test creates the appointment. If the field is missing, report whether omission works separately from an untested empty value.

3. Does the chosen colour show under the assistant’s name in the calendar?
   - **How to check** — Trace the saved colour through the calendar response in `src/server/index.ts` to the appointment in `src/client/components/calendar-view.tsx`.
   - **Pass when** — The appointment shows the chosen dye colour under the assigned assistant’s name. The assistant’s own calendar colour does not count.

## Report

| # | Check | Result (PASS / NOT YET / ASK) | What I saw |
|---|---|---|---|
| 1 | Choose a dye colour | | |
| 2 | Book without a colour | | |
| 3 | Colour under the assistant’s name | | |

End with “All 3 pass” or “Not yet: <numbers>” and the smallest next step for each outstanding check.

## Never

- Never change code while checking.
- Never mark a phone check PASS without the learner’s answer.
