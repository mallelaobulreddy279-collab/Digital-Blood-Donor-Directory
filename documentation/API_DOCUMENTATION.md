# API Documentation

Base URL `http://localhost:3000/api`. All bodies are JSON. Responses: `{ "success": true|false, "message"?, "data"? }`.  
**CSRF:** call `GET /auth/csrf`, then send the returned token as header `X-CSRF-Token` on every POST/PUT/DELETE (keep the session cookie).  
**Auth:** session cookie `bdd.sid` set by login. Status codes: 400 validation, 401 not logged in, 403 forbidden/CSRF, 404, 409 conflict, 429 rate limited.

## Authentication
| Method | Path | Access | Notes |
|---|---|---|---|
| GET | /auth/csrf | public | returns `csrfToken` |
| POST | /auth/register | public | `role` donor/recipient, `full_name,email,phone,password`; donors also `blood_group,sector_id,last_donation_date?` |
| POST | /auth/login | public | non-admin users |
| POST | /auth/admin-login | public | admins only |
| POST | /auth/logout | any | destroys session |
| GET | /auth/me | logged in | user + unread count |
| PUT | /auth/password | logged in | `current_password,new_password` |

## Locations (public, from MySQL)
GET /locations/states · GET /locations/districts/:state · GET /locations/cities/:district?state= · GET /locations/sectors/:cityId

## Donors
| Method | Path | Access | Notes |
|---|---|---|---|
| GET | /donors | public | filters `blood_group,state,district,city_id,sector_id,cleared_only`; `sort` (name, blood_group, last_donation, newest, verified), `order`, `page`, `limit≤50`. Returns only contactable donors, masked names, no phone/email |
| GET | /donors/:id | public | one masked donor (404 if not contactable) |
| GET/PUT | /donors/profile | donor | PUT: `full_name,phone,blood_group,sector_id,last_donation_date` |
| PUT | /donors/availability | donor | 409 if the eligibility rules forbid "available" |
| GET/POST | /donors/history | donor | POST: `donation_date,donation_location` (self-reported) |
| GET | /public/stats | public | counts for the home page |

## Contact requests (controlled release of phone numbers)
POST /contact-requests `{donor_id,message?}` (donor/recipient) · GET /contact-requests/sent · GET /contact-requests/received (donor) · PUT /contact-requests/:id `{status: approved|declined}` (donor owner)

## Recipients
GET/PUT /recipients/profile (recipient)

## Blood requests
| Method | Path | Access |
|---|---|---|
| POST | /requests | recipient — `blood_group,city_id,sector_id,units_required(1-10),hospital_name,urgency_level,additional_info?`; notifies matching donors |
| GET | /requests | recipient (own) or admin (all); filters `status,blood_group,urgency,page,limit` |
| GET | /requests/relevant | donor — open requests in the donor's city (no recipient identity) |
| POST | /requests/:id/respond | donor — volunteer; shares the donor's phone with the requester |
| GET | /requests/:id | owner or admin |
| PUT | /requests/:id/status | recipient: fulfilled/cancelled on own open request; admin: any of pending, under_review, active, fulfilled, cancelled |

## Notifications
GET /notifications?page&limit&unread=1 · PUT /notifications/:id/read · PUT /notifications/read-all

## Admin (role `admin`)
GET /admin/dashboard · GET /admin/donors · GET /admin/donors/:id/history · PUT /admin/donors/:id/eligibility `{eligibility_status}` · PUT /admin/donations/:id `{donation_status}` · GET /admin/recipients · GET /admin/requests · PUT /admin/users/:id/status `{account_status}` · PUT /admin/users/:id/verify `{is_verified}` · GET/POST /admin/cities · DELETE /admin/cities/:id · GET/POST /admin/sectors · DELETE /admin/sectors/:id · POST /admin/notifications `{audience,title,message}` · GET /admin/activity · GET /admin/reports · GET /admin/settings
