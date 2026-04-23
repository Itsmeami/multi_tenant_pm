#  ProjectFlow — Multi-Tenant Project Management System

A full-stack multi-tenant project management system with role-based access control (RBAC), Kanban task boards, daily progress tracking, and analytics dashboards.

##  Tech Stack

| Layer      | Technology                          |
|------------|-------------------------------------|
| Frontend   | React 18, Redux Toolkit, React Router v6, Recharts |
| Backend    | Node.js, Express.js                 |
| Database   | PostgreSQL                          |
| Auth       | JWT (Access + Refresh tokens)       |
| Styling    | Custom CSS (no framework needed)    |

---

##  Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL running locally
- Database named `multi_tenant_db` already created

### Step 1 — Create the database

```sql
-- In psql or pgAdmin:
CREATE DATABASE multi_tenant_db;
```

### Step 2 — Configure backend environment

Edit `backend/.env`:
```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=multi_tenant_db
DB_USER=postgres
DB_PASSWORD=postgres       # ← change to your password
JWT_SECRET=change-this-secret
JWT_REFRESH_SECRET=change-this-refresh-secret
```

### Step 3 — Install & migrate backend

```bash
cd backend
npm install
npm run migrate       # Creates all tables + seeds default roles
```

### Step 4 — Start backend

```bash
npm run dev           # Runs on http://localhost:5000
```

### Step 5 — Install & start frontend

```bash
cd ../frontend
npm install
npm run dev           # Runs on http://localhost:5173
```

### Step 6 — Open the app

Visit **http://localhost:5173** → Click **"Create Organization"** → Sign up as admin.

---

##  Roles & Permissions

| Feature                  | Admin | Manager | Employee |
|--------------------------|-------|---------|----------|
| Create/delete users      | ✅    | ❌      | ❌       |
| Create/delete projects   | ✅    | ✅      | ❌       |
| Assign tasks             | ✅    | ✅      | ❌       |
| Update own tasks         | ✅    | ✅      | ✅       |
| Log daily progress       | ✅    | ✅      | ✅       |
| View team reports        | ✅    | ✅      | ❌       |
| Manage organization      | ✅    | ❌      | ❌       |

---

## Multi-Tenant Architecture

Every database query is scoped by `organization_id`:

```
Client → JWT Middleware → Extract org_id → RBAC Check → Controller → DB (WHERE org_id = ?)
```

- Each organization is completely isolated
- Users sign up with an organization — they get an auto-generated **slug**
- Login with email + optional org slug (if email is unique across orgs, slug is optional)

---

##  Task Workflow

```
TODO → IN_PROGRESS → IN_REVIEW → DONE
```

Employees can:
- See tasks assigned to them
- Update task status
- Log hours worked per day
- Add daily comments/updates

---

## API Endpoints

```
POST   /api/auth/signup
POST   /api/auth/login
POST   /api/auth/refresh-token
GET    /api/auth/me

GET    /api/users
POST   /api/users
PUT    /api/users/:id
DELETE /api/users/:id
GET    /api/users/roles

GET    /api/projects
POST   /api/projects
GET    /api/projects/:id
PUT    /api/projects/:id
DELETE /api/projects/:id
POST   /api/projects/:id/members
DELETE /api/projects/:id/members/:userId
GET    /api/projects/:id/progress

GET    /api/tasks
POST   /api/tasks
GET    /api/tasks/:id
PUT    /api/tasks/:id
DELETE /api/tasks/:id
GET    /api/tasks/:task_id/logs

GET    /api/organizations
PUT    /api/organizations
GET    /api/organizations/dashboard
```

---

## Project Structure

```
multi-tenant-pm/
├── backend/
│   └── src/
│       ├── config/          # DB config
│       ├── controllers/     # Business logic
│       ├── routes/          # Express routes
│       ├── middlewares/     # Auth, RBAC, error handling
│       ├── migrations/      # DB schema setup
│       └── utils/           # JWT, logger
└── frontend/
    └── src/
        ├── components/      # Layout, Sidebar, Navbar
        ├── pages/           # Dashboard, Projects, Tasks, Users, Reports
        ├── services/        # Axios API client
        └── store/           # Redux state (auth)
```

---

## Optional: Docker Compose

```yaml
# docker-compose.yml (create in root if needed)
version: '3.8'
services:
  postgres:
    image: postgres:15
    environment:
      POSTGRES_DB: multi_tenant_db
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
    ports:
      - "5432:5432"

  backend:
    build: ./backend
    ports:
      - "5000:5000"
    depends_on:
      - postgres
    environment:
      DB_HOST: postgres

  frontend:
    build: ./frontend
    ports:
      - "5173:80"
    depends_on:
      - backend
```

---

## Tips

- First user to sign up for an organization becomes the **Admin**
- Admins can create **Manager** and **Employee** accounts via the Users page
- Employees only see projects they're assigned to + their own tasks
- The **Reports** page shows org-wide analytics with charts
- Task logs create an audit trail of all status changes and daily updates
