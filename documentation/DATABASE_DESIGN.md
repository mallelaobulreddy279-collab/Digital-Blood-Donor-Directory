# Database Design (`blood_donor_directory`)

Engine: InnoDB, utf8mb4. Normalised to **3NF**: location data exists only in `cities`; a donor stores only `sector_id` (the city is derived through `sectors`); identity data exists only in `users`.

## Tables
| Table | Purpose | Key columns |
|---|---|---|
| `users` | every account | `user_id` PK, `email` UNIQUE, `password_hash`, `role` (donor/recipient/admin), `account_status`, `is_verified` |
| `donors` | donor profile | `donor_id` PK, `user_id` UNIQUE FK, `blood_group`, `sector_id` FK, `last_donation_date`, `availability_status`, `eligibility_status`, `profile_verified`, `screened_by` FK |
| `recipients` | recipient profile | `recipient_id` PK, `user_id` UNIQUE FK |
| `cities` | State/District/City | `city_id` PK, UNIQUE(state, district, city_name) |
| `sectors` | neighbourhoods | `sector_id` PK, `city_id` FK (CASCADE), UNIQUE(city_id, sector_name) |
| `donation_history` | donations | `donor_id` FK, `donation_date`, `donation_location`, `donation_status` (self_reported/verified/rejected) |
| `blood_requests` | emergency requests | `recipient_id` FK, `blood_group`, `city_id` FK, `sector_id` FK, `units_required`, `hospital_name`, `urgency_level`, `request_status`, `additional_info` |
| `notifications` | in-app messages | `user_id` FK, `title`, `message`, `is_read` |
| `admin_activity_logs` | audit trail | `admin_user_id` FK, `activity` |
| `contact_requests` *(extra)* | controlled contact | UNIQUE(donor_id, requester_user_id), `status` (pending/approved/declined) |

## Relationships
```
users 1─0..1 donors        users 1─0..1 recipients      cities 1─* sectors
sectors 1─* donors         donors 1─* donation_history  recipients 1─* blood_requests
donors 1─* contact_requests *─1 users                   users 1─* notifications   users(admin) 1─* admin_activity_logs
```

## Indexes (performance)
`idx_donor_search (sector_id, blood_group, availability_status, eligibility_status)` for the main search; `idx_req_match (sector_id, blood_group)`; `idx_req_status`; `idx_notif_user (user_id, is_read, created_at)`; `idx_city_district (state, district)`; plus unique keys above.

## Status model
| Stored | Values |
|---|---|
| `donors.availability_status` | `available`, `temporarily_unavailable` (donor's own choice) |
| `donors.eligibility_status` | `under_review` (default), `medically_cleared`, `not_eligible` (recorded by an admin/reviewer) |

| Derived in SQL (`backend/services/eligibility.js`) | Meaning |
|---|---|
| `contact_status = available_for_contact` | account active, not "not_eligible", availability = available, and last donation is ≥ `ELIGIBILITY_DAYS` ago (or none recorded) |
| `contact_status = temporarily_unavailable` | donor paused contact **or** last donation is within the waiting period |
| `contact_status = not_eligible_for_contact` | reviewer marked not eligible **or** account suspended |
| `review_status = medically_cleared` | reviewer cleared **and** profile verified |
| `review_status = under_eligibility_review` | everything else |
| `review_status = not_eligible` | reviewer marked not eligible |

## Seed data
`seed.sql` contains **fictional** demonstration records (names end with "(Demo)", emails use `@demo.example`, phone numbers are placeholders). Dates are relative to `CURDATE()` so the demo stays consistent whenever it is loaded.
