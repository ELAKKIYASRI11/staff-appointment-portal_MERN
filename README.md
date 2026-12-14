# Staff Appointment Booking Portal (MERN)

Students book time slots with faculty. Faculty manage availability and respond. Admins monitor the system, and any request left **Pending for more than 48 hours** is flagged automatically.

**Stack:** MongoDB + Mongoose, Express, React (Vite), Node.js, JWT auth, node-cron.

## Run it

Prerequisite: Node 18+ and MongoDB running locally (or a MongoDB Atlas URI).

```bash
# 1. Backend
cd backend
npm install
cp .env.example .env      # then edit JWT_SECRET (and MONGO_URI if needed)
npm run seed              # demo data: 1 admin, 5 faculty, 10 students
npm run dev               # http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev               # http://localhost:5173
```

Demo logins (after seeding):

| Role | Email | Password |
|---|---|---|
| Admin (use /admin-login) | admin@college.edu | admin123 |
| Faculty | faculty1@college.edu ... faculty5@college.edu | faculty123 |
| Student | student1@college.edu ... student10@college.edu | student123 |

## Folder map

```
backend/
  server.js            app setup, routes, central error handler
  config/db.js         MongoDB connection
  models/              User, Availability (slots), Appointment
  middleware/auth.js   protect (JWT) + allow(role)
  routes/              auth, faculty (search/slots), appointments, admin
  jobs/escalation.js   hourly 48h check (node-cron)
  seed.js              demo data
frontend/src/
  AuthContext.jsx      login state, token storage
  api.js               axios instance that adds the JWT
  pages/               Login, Register, Student/Faculty/Admin dashboards
```

## Why it is built this way

- **JWT + role middleware.** The server never trusts the React app to hide pages. Every route checks the token (`protect`) and the role (`allow`). The frontend `Guard` is only for user experience.
- **Admin is not self-registered.** Public registration only allows student and faculty. The admin is created by the seed script and signs in on a separate endpoint, so nobody can sign up as an admin.
- **Slots are separate documents.** One `Availability` document per slot makes "is this slot free?" a single boolean, and lets a rejection simply flip it back to free.
- **No double booking.** Booking uses `findOneAndUpdate({ _id, isBooked:false }, { isBooked:true })`. MongoDB applies this atomically, so if two students click at the same moment, only one update matches; the other gets a 409.
- **Rejecting releases the slot.** `respond` with `reject` sets `isBooked` back to false, as the spec requires.
- **Ratings come from data.** Nothing stores an "average" field that could go stale. Averages are calculated with aggregation from the ratings that exist, so they are always correct.
- **48-hour escalation.** `node-cron` runs `0 * * * *` (every hour), the same role Spring's `@Scheduled` plays. It runs one `updateMany` on appointments that are `Pending`, not yet flagged, and older than 48h (`createdAt`). The admin "Check Now" button calls the very same function. Change the threshold with `ESCALATION_HOURS` in `.env`.
- **Flag, don't punish.** Escalation only surfaces the request for admin review; it never auto-rejects or penalises faculty. Responding to a flagged request marks it resolved.

## API summary

| Method | Path | Who |
|---|---|---|
| POST | /api/auth/register, /login, /admin-login | public |
| GET | /api/faculty?search= | logged in |
| GET | /api/faculty/:id/slots | logged in |
| GET/POST/DELETE | /api/faculty/me/slots | faculty |
| GET | /api/faculty/me/summary | faculty |
| POST | /api/appointments | student |
| GET | /api/appointments/mine | student, faculty |
| PATCH | /api/appointments/:id/respond  `{action:"accept"|"reject"}` | faculty |
| PATCH | /api/appointments/:id/complete  `{remarks}` | faculty |
| POST | /api/appointments/:id/rate  `{rating:1-5}` | student |
| GET | /api/admin/stats, /escalations | admin |
| POST | /api/admin/check-now | admin |
| PATCH | /api/admin/escalations/:id/resolve | admin |

## Testing the escalation quickly

Set `ESCALATION_HOURS=0` in `.env`, restart the backend, create a booking as a student, then press **Check Now** on the admin dashboard. The request appears under escalations. Set the value back to 48 afterwards.

## Ideas to extend

Email/SMS notifications, a reschedule status, department management, pagination, and deploying the API on Render and the client on Vercel (set `VITE_API_URL` and `CLIENT_URL`).
