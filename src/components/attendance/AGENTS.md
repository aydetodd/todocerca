- Attendance owns separate operational axes/slots without wallets; never insert employee cards into financial qard_sub_qr or modify driver-terminal, so default-zero limits cannot be bypassed by legacy payment paths.
- Operational writes go through company-locked attendance_command; roles live in attendance_members, snapshots hide axis numbers from RH and employee lists from guards, and clients retain no company data in persistent storage.
- Registration needs company name, Account 00 holder name, RFC and address without financial KYC. Cards show company/address beneath QaRd and each person's name as holder; the reader shows company name and the confirmed scanned holder.
- Slot checkout uses the existing Stripe integration and server-verified one-time price/quantity; only service-owned attendance_credit_slots can credit capacity, serialized per company and deduplicated by Stripe session. Legacy used slots remain reusable; empty slots hide reserved numbers and QR until employee creation, avoiding issued credentials without identity. Daily wallet limits remain zero and untouched.
- Automatic break is timestamp-derived, never a cron-persisted presence claim; remote points require fresh GPS and never imply continuous background tracking.
- Capture employee identity and assigned shift in immutable event context; reports use that context instead of current employee edits to preserve historical calculations.
- Attendance boots separately with document navigation across AppWrapper; auth-return routes perform a full navigation so guard terminals never mount passenger navigation.
- Attendance mounts its own lazy messaging boundary and crosses back to the main inbox with document links, preserving isolated guard and driver screens.
- Attendance cards reuse QardTarjeta through an operational presentation with zero balance, no financial controls and server-owned access switches; hierarchy QR links are navigation, never payment credentials.
- Attendance management also mounts lazily in the Home menu while only invited guard terminals can scan at their separate URL; supervisor snapshots expose only invited operational terminals, preserving company and wallet isolation.

- Company registration and editing share AttendanceCompanyForm; owner-only metadata travels through the existing snapshot and locked dispatcher, keeping personal profiles and fiscal verification separate.
- Terminal geofences live on the guard_terminal attendance_members row; only levels above (owner/RH/supervisor) set them via attendance_set_terminal_geofence, and a BEFORE INSERT trigger on attendance_events rejects non-remote marks when the terminal's last reported position is stale (>2 min) or outside the radius, so enforcement never depends on the browser.
- AttendanceShiftDays presents each day's work/break ranges; verification_times stay inside that day's schedule, preserving a single labor interval per day.
- Presence scans use company-locked attendance_command and immutable attendance_presence_checks, never attendance_events; server-owned rounds and geofence enforcement keep payroll, last-event state and guard privacy unchanged. Company updates wake realtime readers; no scheduled database polling is needed.
- Only unused shifts can be deleted. Shifts with employees, events or presence checks are archived in a collapsed section: retain their assignments and immutable history, exclude them from new assignments, scans, rounds, notices and absences, and allow owner/RH restoration.

- AttendanceEmployeesPanel owns presentation-only creation fields and active/off/archive views; archived rows read company-scoped inactive employees with existing RLS, while all writes remain attendance_command and paid-slot checkout stays separate.

- Attendance test discounts are validated in attendance-slot-checkout against the exact Stripe coupon, eligible product, subtotal and net total; zero-cost sessions require complete checkout and never bypass ownership or service-only slot crediting.
- Attendance visual theme lives in attendance.css under at-* hooks and page-scoped variables; presentation only, never touches logic or QaRd card internals.
