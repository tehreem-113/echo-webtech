# ECHO — Tour Management Company

ECHO is a full-stack music tour management platform that connects fans with Pakistani and international artists. Fans can explore artists and concerts, book tickets, purchase official merchandise, and share reviews. Administrators can manage the catalog, tours, orders, and analytics.

Developed by **PowerPuff Girls** as a fifth-semester Web Technologies project at the Institute of Space Technology (IST).

## Features

- Artist profiles, tour discovery and concert information
- Ticket booking with VIP, Standing and Seated categories
- Merchandise store, shopping cart and simulated checkout
- Fan reviews, ratings and AI-powered review summaries
- User account, ticket and order history
- Manager control panel, merchandise management and analytics
- Gemini-powered AI concierge and catalog drafting
- JWT authentication and role-based access control

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Tailwind CSS, Axios, Lucide React |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JSON Web Tokens (JWT), bcryptjs |
| AI | Google Gemini API (`@google/genai`) |

## Prerequisites

- Node.js 22 LTS or a compatible newer LTS release, with npm
- Git
- A MongoDB Atlas cluster and database user
- A Google AI Studio API key for Gemini-powered features

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/tehreem-113/echo-webtech.git
cd echo-webtech
```

### 2. Install backend dependencies

```bash
cd backend
npm install
```

### 3. Configure environment variables

Create a file named `.env` inside the `backend` directory. You can copy the existing `.env.example` file using PowerShell:

```powershell
Copy-Item .env.example .env
```

On macOS or Linux, use `cp .env.example .env` instead.

Open `backend/.env` and replace the placeholders with your own values:

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-host>/<database-name>?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_secret
GEMINI_API_KEY=your_google_ai_studio_api_key
GEMINI_MODEL=your_supported_gemini_model_id
```

Generate a random JWT secret if needed:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**MongoDB Atlas:**

1. Sign in at [MongoDB Atlas](https://cloud.mongodb.com/).
2. Create a cluster and a database user with appropriate permissions.
3. Under Network Access, allow your current IP address.
4. Select Connect → Drivers and copy the connection string.
5. Replace the username, password and database name, and paste the URI into `.env`. URL-encode special characters in the password if necessary.

Use the team's authorized connection string if you need to access the existing shared project data. Do not create or reset that database without coordinating with the team.

**Gemini API:** Obtain an API key from [Google AI Studio](https://aistudio.google.com/apikey) and specify a model ID available to that key. The AI service includes fallback behavior for some features, but live AI functionality requires valid configuration.

> Never commit `.env`, database credentials, API keys or JWT secrets to GitHub.

### 4. Seed demo data (optional)

Skip this step if using the existing shared database or any database containing data you want to preserve.

For a new, disposable development database only, run from `backend`:

```bash
npm run seed
```

**Warning:** The seed script deletes existing users, artists, tours and venues before inserting demo records. It is not a safe migration or update command. Other collections may retain old references. Do not run it against a shared or production database.

### 5. Start the backend

From the `backend` directory:

```bash
npm start
```

The backend runs at `http://localhost:5000`.

Check [API health](http://localhost:5000/api/health) and confirm that `dbState` is `connected`.

Keep this terminal running.

### 6. Install frontend dependencies

Open a second terminal in the repository root:

```bash
cd frontend
npm install
```

### 7. Start the frontend

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Keep both servers running while using ECHO.

The frontend uses the local backend on port 5000. Keep the frontend on port 3000 because the backend CORS configuration allows that origin.

## Demo Accounts

After running the seed script on a fresh demo database, use the following manager account:

| Role | Email | Password |
| --- | --- | --- |
| Manager (Admin) | `admin@echo.com` | `echo123` |

Fans can create an account using the Sign Up page. Registration creates a customer account, not a manager account.

These credentials are for local demonstration only. Existing shared databases may use different credentials. Change default passwords before exposing the application publicly.

## Project Structure

```text
echo-webtech/
├── backend/
│   ├── middleware/       # Authentication and authorization
│   ├── models/           # Mongoose schemas
│   ├── routes/           # Express API endpoints
│   ├── services/         # AI service logic
│   ├── .env.example      # Environment variable template
│   ├── seed.js           # Demo database seed script
│   ├── server.js         # Backend entry point
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/   # Shared UI components
│   │   ├── modules/      # Feature-specific components
│   │   ├── App.js
│   │   └── index.css
│   └── package.json
├── echo-documentation/   # API and database documentation
└── README.md
```

## Troubleshooting

| Issue | Solution |
| --- | --- |
| MongoDB connection fails | Verify `MONGO_URI`, database credentials and Atlas IP access. |
| Frontend cannot load data | Confirm the backend is running on port 5000 and the health endpoint reports a connected database. |
| Admin access denied | Sign in with a manager account. Log out and back in if the session has expired. |
| AI features fail or return fallback responses | Check the Gemini API key, model ID and API quota. Restart the backend after editing `.env`. |
| Port already in use | Stop the other process using port 3000 or 5000 before starting ECHO. |
| Empty catalog | Check the database connection and whether the database contains artists and tours. Do not reseed shared data. |

## Team

**PowerPuff Girls — CS 05 A**

- Tehreem Masood — 240201015 (Team Lead)
- Simra Tanveer — 240201013
- Nabira Salman — 240201057

**Instructor:** Mr. Mian Muhammad Talha  
**Department of Computing, Institute of Space Technology**

## Project Notes

ECHO is an academic demonstration project. Merchandise checkout uses simulated payments; it does not process real financial transactions. Demo concert and ticket data should not be treated as official event listings.
