# System Architecture

```
┌────────────┐   fetch (JSON)    ┌──────────────────────────────┐   mysql2 (pooled,   ┌────────┐
│  Browser   │ ────────────────▶ │ Express app (backend/app.js) │ ─ parameterised) ─▶ │ MySQL  │
│ HTML/CSS/JS│ ◀──────────────── │ helmet · session · CSRF ·    │                     └────────┘
└────────────┘   HTML + assets   │ rate-limit · routes          │
                                 └──────────────────────────────┘
```

## Layers
| Layer | Folder | Responsibility |
|---|---|---|
| Routes | `backend/routes/index.js` | URL → controller, with `requireAuth` / `requireRole` |
| Controllers | `backend/controllers/` | validation, business rules, responses |
| Models | `backend/models/` | reusable SQL (donor search, request select, locations) |
| Services | `backend/services/` | eligibility SQL rules, notifications, admin activity log |
| Middleware | `backend/middleware/` | auth, CSRF, error handler |
| Config | `backend/config/` | `.env` loading, MySQL pool and transactions |
| Frontend | `frontend/` | static pages; `assets/js/api.js` (fetch + CSRF), `layout.js` (nav/sidebar/guards), `location.js` (cascading dropdowns) |

## Request lifecycle (example: donor search)
1. `search-donors.html` → `search.js` collects filters → `GET /api/donors?...`
2. Express applies Helmet, session, CSRF (GET is exempt), routes to `donorController.search`.
3. The controller validates every parameter, then `Donor.search` builds a parameterised query. Sort columns come from a whitelist.
4. The SQL `WHERE` clause contains the eligibility CASE expression, so ineligible donors are never returned.
5. `publicView()` strips phone/email and masks the name before JSON leaves the server.

## Security measures
bcrypt hashes · httpOnly + SameSite cookies (`Secure` when `COOKIE_SECURE=true`) · session regeneration on login · synchroniser-token CSRF · Helmet + strict CSP (no inline scripts) · rate limits (30 auth attempts/15 min, 600 API calls/15 min) · generic login errors with equalised timing · validated input · `<`/`>` rejected in text fields and all output escaped in the UI · suspended accounts lose access immediately because the user is re-loaded on each request.
