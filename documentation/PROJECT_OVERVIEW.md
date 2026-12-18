# Project Overview

**Name:** The Digital Blood Donor Directory  
**Type:** B.Tech CSE mini-project (Aditya College of Engineering)  
**Innovation:** sector-based donor search (State → District → City → Sector)

## Problem
City-wide donor lists make recipients contact people who are far away or who donated recently. Phone numbers are often exposed publicly.

## Solution
- Donors register with their sector; recipients search by blood group and sector.
- Public results show masked names only; phone numbers are shared after donor approval.
- An administrative waiting-period filter (default 90 days) hides recently donated donors — enforced in SQL on the server.
- Emergency requests notify matching donors inside the platform.
- Admins monitor everything on a live dashboard.

## Roles
| Role | Can do |
|---|---|
| Donor | profile, availability, donation history, see/respond to emergency requests in own city, approve contact requests |
| Recipient | search donors, send contact requests, create/track emergency requests |
| Admin | manage users, requests, locations, eligibility review records, announcements, reports |

## Important design decisions
1. **Eligibility is not a medical diagnosis.** Two separate derived values exist: `contact_status` (may we list/contact this donor?) and `review_status` (what do we know about medical clearance?). Reaching 90 days never produces "medically cleared".
2. **A manual availability toggle cannot override an eligibility restriction** (the API returns 409).
3. **Changing blood group or last-donation date** sends a cleared profile back to "under review".
4. **Notifications are in-app only.** No SMS/WhatsApp is simulated.
5. **Extra table `contact_requests`** implements the controlled contact process required for privacy.
