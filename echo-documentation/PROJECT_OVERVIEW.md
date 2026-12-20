# ECHO – Project Overview

*Audit of `echo-webtech-main.zip`, 20 Dec 2026. Read-only audit: no source file was modified, no server was started, and no database was contacted. Everything marked **[EXISTS]** was read in the source. Everything marked **[PROPOSED]** is not in the code.*

## 1. Purpose
ECHO – World Tour Management Company is a full-stack K-pop world-tour platform linking artists and fans (CS 05 A, Web Technologies, IST; team PowerPuff Girls: Simra Tanveer, Nabira Salman, Tehreem Masood (lead)). The proposal lists 8 modules: auth, showcase, ticket booking and seat maps, merch store and cart, reviews, profile hub, admin catalogue, admin analytics. Evaluation adds a separate **AI module (20 marks)**. The proposal does not describe it, and its design is undecided.

## 2. Stack **[EXISTS]**
| Layer | Tech (from package.json) |
|---|---|
| Frontend | React 19.2, react-scripts 5.0.1 (CRA), Tailwind 3.4, Axios 1.x, lucide-react |
| Backend | Node, Express 5.2, Mongoose 9.6, cors, dotenv (CommonJS) |
| DB | MongoDB Atlas (`MONGO_URI` env var; transactions are used, so a replica set is required, and Atlas provides one) |
| **Not installed** | bcrypt, jsonwebtoken, any validation library, a chart library, React Router, nodemon, any AI SDK |

## 3. Layout **[EXISTS]**
```
backend/  server.js, seed.js, seedMore.js, .env.example
          models/ Artist, Ticket, Tour (embeds Concert), User, Venue
          routes/ tours.js (mounted /api/tours), admin.js (mounted /api/admin)
frontend/ src/App.js (1,147 lines, ALL UI), index.js, index.css (3 tailwind lines),
          App.css (unused CRA boilerplate), App.test.js (default CRA test; fails)
```
There is no component folder, router, context, or API client module. The five tabs and all helpers (Badge, Toast, Skeleton, BookingModal, LockScreen) live in `App.js`.

## 4. Architecture
- **Client:** SPA with `activeTab` state. No URLs or routes. `tours` is fetched once in `App` and passed to the tabs as props. Tabs fetch their own admin data.
- **API base:** hardcoded `http://localhost:5000`, with an Axios call in each component.
- **"Auth":** the header dropdown sets `userRole` to `customer` or `manager`. Every request sends it as the `x-user-role` header. The backend (admin routes only) trusts that header. There are no accounts, sessions or tokens.
- **Data model:** `Tour` embeds `concerts[]`. Each concert references `Venue`. `Tour` references `Artist`. `Ticket` references `User` and `Tour` and stores the concert's `concertId` (not a ref, because concerts are embedded).
- **Booking:** a MongoDB transaction decrements `availableTickets` and creates a `Ticket`. Refund does the reverse.
- **Analytics:** a `$unwind` / `$lookup` / `$group` / `$sort` pipeline over tours and tickets.

## 5. Visual identity **[EXISTS]**
- Background `#080810`; black and zinc cards with `bg-white/4`, `border-white/10` and `rounded-3xl`.
- Violet-600 primary buttons; violet-to-fuchsia-to-rose gradient text; the "ECHO" wordmark uses a `#a78bfa → #f472b6` gradient.
- Syne (headings) and DM Sans (body), loaded via a CSS `@import` inside an inline `<style>` tag in `App.js`.
- Lucide icons, toasts, skeleton loaders, and hover scale and glow effects.
- Custom classes `bg-white/3|4|6|8` and `border-white/8` are defined in that inline `<style>` because Tailwind 3.4 has no such opacity steps.

## 6. Current features, in brief (detail in PROJECT_AUDIT.md)
| Tab | What it does |
|---|---|
| Home | Hero, venue marquee, 3-stat strip (**hardcoded numbers**), first tour from the API as "Featured" |
| Ticket Office | Search by tour or artist name, concert cards with availability bar, booking modal (VIP/Standing/Seated) |
| Artist Hub | Accordion of artists derived from tours: members, description, tours, per-concert setlists |
| Manager Insights | Manager only: KPI cards, per-tour revenue table, all-tickets table, refund button |
| Control Panel | Manager only: create tour, edit status, delete tour (**edit and delete have no backend**) |

## 7. How to run **[EXISTS, from files; not executed in this audit]**
```
backend:  copy .env.example -> .env, set MONGO_URI, PORT=5000; npm install; npm start
frontend: npm install; npm start   (port 3000)
```
Do NOT run `npm run seed` against the shared Atlas cluster. It wipes Users, Artists, Tours and Venues.
