# PulseWatch – Uptime and Incident Monitor (MERN)

PulseWatch is a full-stack uptime and incident monitoring application built using the MERN stack. It monitors websites and APIs on a schedule, records every response, and automatically creates an **incident** when a service remains unavailable.

It provides live service status, response-time charts, uptime percentages, check history, and incident tracking through a single dashboard.

**Problem it solves:** Small teams may discover that their websites or APIs are unavailable only after users report the issue. PulseWatch provides a lightweight way to detect outages, track their duration, monitor response-time trends, and understand service reliability.

---

## Screenshots

\<table>   \<tr>     \<td align="center">\<b>Dashboard\</b>\</td>     \<td align="center">\<b>Monitor Details\</b>\</td>   \</tr>   \<tr>     \<td>\<img src="docs/dashboard.png" alt="PulseWatch Dashboard" width="100%">\</td>     \<td>\<img src="docs/detail.png" alt="Monitor Details" width="100%">\</td>   \</tr>   \<tr>     \<td align="center">\<b>CSV Export\</b>\</td>     \<td align="center">\<b>Error Alert\</b>\</td>   \</tr>   \<tr>     \<td>\<img src="docs/csv.png" alt="CSV Export" width="100%">\</td>     \<td>\<img src="docs/alert.png" alt="Error Alert" width="100%">\</td>   \</tr>   \<tr>     \<td align="center" colspan="2">\<b>Server Down and Incident Detection\</b>\</td>   \</tr>   \<tr>     \<td colspan="2" align="center">\<img src="docs/server_down.png" alt="Server Down" width="80%">\</td>   \</tr> \</table>

---

## Features

- **User Authentication:** Register and log in using JWT authentication and bcrypt-hashed passwords.
- **Monitor Management:** Add, edit, pause, resume, and delete website or API monitors.
- **Automatic Health Checks:** Background scheduler performs health checks automatically.
- **Manual Health Checks:** Run checks immediately using the Check Now button.
- **Failure Detection:** A monitor is marked Down only after two consecutive failures to reduce false alarms.
- **Incident Management:** Automatically create incidents when a monitor goes Down and resolve them when the service recovers.
- **Dashboard:** Display service status, 24-hour uptime, average response time, search, filters, and pagination.
- **Monitor Details:** View heartbeat history, response-time charts, and incident history.
- **CSV Export:** Download a monitor's recent health-check history as a CSV file.
- **Check History Retention:** Automatically remove check history after seven days using a MongoDB TTL index.

---

## Tech Stack

| Technology         | Purpose                             |
| ------------------ | ----------------------------------- |
| MongoDB            | Database                            |
| Mongoose           | MongoDB object modelling            |
| Express.js         | Backend REST API                    |
| React 18           | Frontend user interface             |
| Vite               | Frontend development and build tool |
| Node.js            | Backend runtime                     |
| JWT                | Authentication                      |
| bcryptjs           | Password hashing                    |
| Zod                | Request validation                  |
| Helmet             | HTTP security headers               |
| express-rate-limit | API rate limiting                   |
| Axios              | HTTP requests                       |
| React Router       | Frontend routing                    |
| Recharts           | Charts and data visualization       |
| Jest               | Backend testing                     |
| Supertest          | API testing                         |

---

## Architecture

```text
                  React (Vite)
                       |
                       | Axios API Requests
                       |
                       v
                Express REST API
                       |
                       | Mongoose
                       |
                       v
                    MongoDB
                       ^
                       |
               Scheduler (Every 5s)
                       |
                       v
                    Checker
                       |
                +------+------+ 
                |      |      |
                v      v      v
              Check  Monitor Incident
```

### Main Database Collections

- **Users:** Stores registered user account information.
- **Monitors:** Stores monitor configuration and current status.
- **Checks:** Stores health-check history with seven-day retention.
- **Incidents:** Stores service outage and recovery information.

### Important Design Decisions

1. **Scheduler Reliability:** The scheduler atomically claims monitors before checking them to prevent overlapping checks.
2. **Failure Threshold:** A monitor becomes Down only after two consecutive failed checks.
3. **SSRF Protection:** Private and internal IP addresses are rejected by default. Private targets can only be enabled temporarily for local demonstrations.
4. **Centralized Validation:** Zod schemas and validation middleware handle incoming request validation.
5. **Ownership Protection:** Monitor queries are scoped to the authenticated user.
6. **Incident Lifecycle:** Incidents are created when a monitor goes Down and resolved when the service recovers.

---

## Project Structure

```text
pulsewatch/
│
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── context/
│   │   ├── services/
│   │   └── utils/
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   └── validators/
│   ├── tests/
│   └── package.json
│
├── docs/
│   ├── dashboard.png
│   ├── detail.png
│   ├── csv.png
│   ├── alert.png
│   └── server_down.png
│
├── .gitignore
└── README.md
```

---

## Setup and Installation

### Requirements

- Node.js 18 or later
- MongoDB local installation or MongoDB Atlas account
- npm

### 1. Clone the Repository

```bash
git clone https://github.com/Prashant3232/PulseWatch.git
cd PulseWatch
```

### 2. Backend Setup

```bash
cd server
npm install
```

Create a `.env` file using `.env.example` and configure the following variables:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_random_secret
CLIENT_URL=http://localhost:5173
ALLOW_PRIVATE_TARGETS=false
```

Start the backend:

```bash
npm run dev
```

Backend runs at:

`http://localhost:5000`

### 3. Frontend Setup

Open another terminal:

```bash
cd client
npm install
npm run dev
```

Frontend runs at:

`http://localhost:5173`

### 4. Local Outage Demonstration

To demonstrate downtime detection using a local test server:

1. Temporarily set `ALLOW_PRIVATE_TARGETS=true` in `server/.env`.
2. Start a local HTTP server on port 8080.
3. Add `http://localhost:8080` as a monitor.
4. Stop the local server to simulate an outage.
5. Wait for two consecutive failed checks.
6. Observe the Down status and automatically created incident.
7. Restart the local server and observe recovery.

After testing, restore `ALLOW_PRIVATE_TARGETS=false` and restart the backend.

---

## Testing

Run backend tests:

```bash
cd server
npm test
```

### Test Results

**22 tests passed across 3 test suites.**

The tests cover:

- User registration and login.
- Authentication and route protection.
- Monitor creation, updating, and deletion.
- Request validation and malformed IDs.
- Monitor ownership isolation.
- SSRF protection.
- Successful, failed, and timeout health checks.
- Two-consecutive-failure threshold.
- Incident creation and recovery.
- Scheduler claiming.
- CSV export functionality.

### Frontend Production Build

```bash
cd client
npm run build
```

---

## API Documentation

Protected endpoints require JWT authentication using:

```text
Authorization: Bearer <token>
```

| Method | Endpoint                   | Description                                            |
| ------ | -------------------------- | ------------------------------------------------------ |
| POST   | `/api/auth/register`       | Register a new user                                    |
| POST   | `/api/auth/login`          | Authenticate user                                      |
| GET    | `/api/auth/me`             | Get current user                                       |
| GET    | `/api/monitors`            | List monitors with search, filters, and pagination     |
| POST   | `/api/monitors`            | Create a monitor                                       |
| GET    | `/api/monitors/:id`        | Get monitor details, statistics, checks, and incidents |
| PUT    | `/api/monitors/:id`        | Update a monitor                                       |
| PATCH  | `/api/monitors/:id/pause`  | Pause or resume a monitor                              |
| POST   | `/api/monitors/:id/check`  | Run a health check immediately                         |
| GET    | `/api/monitors/:id/export` | Export the latest 100 checks as CSV                    |
| DELETE | `/api/monitors/:id`        | Delete a monitor                                       |
| GET    | `/api/dashboard/summary`   | Get dashboard statistics                               |

---

## CSV Export

PulseWatch provides a CSV export feature for downloading monitor check history.

**Endpoint:**

```http
GET /api/monitors/:id/export
```

**Features:**

- Requires JWT authentication.
- Checks monitor ownership.
- Exports the latest 100 health-check records.
- Generates a downloadable CSV file.
- Includes check timestamps, success status, HTTP status code, response time, and error information.

The exported CSV can be opened using Microsoft Excel or other spreadsheet applications.

---

## Known Limitations

- The scheduler runs inside the API process, so the application is designed to run with one API instance.
- Only HTTP and HTTPS monitoring are supported.
- Email and Slack notifications are not implemented.
- Response times are measured from the server's location.
- JWT tokens are stored in localStorage; HTTP-only cookies would be safer for a production application.
- The dashboard polls periodically instead of using WebSockets.

---

## AI Development Experience (Code0)

I used Code0 during the development of PulseWatch to understand the existing codebase, implement new features, investigate application behaviour, and improve error handling.

I reviewed the generated code and personally tested the implemented functionality to understand how the application works.

| # | Activity                                        | What I asked Code0                                                                                                                                                                | How Code0 helped                                                                                                                        | What I verified myself                                                                                                                              | Outcome                                                                                    |
| - | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 1 | Application Architecture and Code Understanding | Explain the MERN architecture, scheduler, monitor checking process, failure threshold, and incident lifecycle.                                                                    | Explained the frontend, backend, database models, scheduler flow, and monitor status transitions.                                       | Reviewed the project structure and traced the health-check and incident flow in the source code.                                                    | Understood the application architecture and how its components work together.              |
| 2 | Backend API and Frontend CSV Export             | Implement `GET /api/monitors/:id/export` to return the latest 100 checks as CSV with authentication, ownership checks, and a Jest test. Also add CSV download to monitor details. | Helped implement the authenticated backend endpoint, CSV generation, ownership validation, Jest test, and frontend CSV download button. | Tested the endpoint, downloaded the CSV from the monitor details page, and inspected the exported records.                                          | Successfully implemented and tested monitor check CSV export.                              |
| 3 | Debugging and Behaviour Investigation           | Investigate invalid monitor input, why one failed check does not immediately mark a monitor Down, incident creation and recovery, and CSV record counts.                          | Explained validation behaviour, the two-consecutive-failure threshold, incident lifecycle, and check-history retention.                 | Tested invalid input using Postman, stopped and restarted the local test server, observed status changes, and inspected exported CSV records.       | Verified and understood validation, outage detection, recovery, and CSV history behaviour. |
| 4 | Error Handling and Refactoring                  | Investigate CSV download error handling and improve how frontend errors are displayed.                                                                                            | Explained Axios blob-response error handling and helped improve the frontend error-handling flow.                                       | Reviewed the changes, tested download error behaviour, ran the frontend build, and reran backend tests.                                             | Improved frontend error handling and verified the application build and backend tests.     |
| 5 | Testing and Final Project Verification          | Review the completed functionality and help verify backend tests, frontend build, CSV export, and outage-to-recovery behaviour.                                                   | Helped investigate test results, identify expected application behaviour, and verify the completed features.                            | Ran `npm test`, confirmed all 22 backend tests passed across 3 suites, built the frontend, and tested monitor downtime, recovery, and CSV download. | Completed final functional verification of PulseWatch.                                     |

### Learning Outcomes

Through these activities, I gained practical experience in:

- Understanding an existing MERN application.
- Developing and testing REST APIs.
- Implementing authenticated features.
- Working with MongoDB and Mongoose.
- Debugging backend and frontend issues.
- Handling application errors.
- Testing APIs using Postman.
- Writing and running automated tests using Jest and Supertest.
- Understanding real-world uptime monitoring and incident management.

---

## Project Demo

**Demo Video:** [Watch PulseWatch Demo](https://drive.google.com/file/d/1EMRYxuzc82JavD6kT--HElSoXYXtV1Su/view?usp=sharing)

The demonstration covers:

1. User login and dashboard.
2. Adding and viewing a website monitor.
3. Automatic health checks.
4. Simulating server downtime.
5. Incident creation and recovery.
6. Downloading monitor check history as CSV.

---

## Author

**Name:** Prashant

**Project:** PulseWatch – Uptime and Incident Monitor

**Technology:** MERN Stack

**GitHub:** [Prashant3232](https://github.com/Prashant3232)
