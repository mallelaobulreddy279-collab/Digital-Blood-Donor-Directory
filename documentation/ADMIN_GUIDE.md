# Administrator Guide

Log in at `/admin/login.html` (demo: `admin@demo.example` / `Admin@12345` — change it immediately in **Settings**).

| Page | What you can do |
|---|---|
| Dashboard | totals, donors by blood group / city / sector, 30-day activity, recent registrations, requests and admin activity — all from MySQL |
| Manage Donors | filter by name, blood group, contact status, review status; **Review** opens the donor (record eligibility outcome, verify/reject donation entries); suspend/activate |
| Manage Recipients | verify, suspend/activate |
| Blood Requests | filter and change status (pending → under review → active → fulfilled / cancelled); the recipient is notified |
| Cities / Sectors | add or delete locations; dropdowns across the site update immediately. Deleting a location that donors or requests use is refused |
| Notifications | broadcast an in-app announcement to all / donors / recipients; read your own notifications |
| Reports | six charts, sector-wise table, CSV download |
| Settings | system info (waiting period is set in `.env`) and password change |

## Eligibility review — important
Choosing **Medically cleared** only *records* that an authorised medical professional screened the donor. The software never decides medical fitness. The 90-day rule is an administrative search filter only.

## Safety rules
Admin accounts cannot be suspended from the UI; every admin action is logged in `admin_activity_logs`.
