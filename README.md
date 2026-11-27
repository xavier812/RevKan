# Full-Stack Kanban Board - NexKan

A high-fidelity Kanban board application (inspired by Trello) featuring Workspaces, Boards, Lists (columns), Cards, Checklists, Comments, Attachments, custom Labels, activity logs, real-time board updates (via Socket.io), and drag-and-drop column/card sorting.

## Tech Stack
- **Frontend**: React + TypeScript, Vite, Tailwind CSS, `@hello-pangea/dnd`
- **Backend**: Node.js + Express + TypeScript, Socket.io
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: JWT-based email/password + bcrypt

---

## Directory Structure
```
trello-clone/
├── docker-compose.yml     # PostgreSQL container configuration
├── README.md              # Setup instructions
├── /server                # Express backend
│   ├── prisma/            # Schema, migrations, and seed script
│   └── src/               # Express routing and controllers
└── /client                # React frontend
    ├── src/               # React components, pages, context
    └── vite.config.ts     # Vite bundler configuration (dev proxy)
```

---

## Getting Started

### 1. Prerequisites
Make sure you have [Node.js](https://nodejs.org/), [Docker Desktop](https://www.docker.com/products/docker-desktop/), and [npm](https://www.npmjs.com/) installed on your machine.

### 2. Run the Database
Spin up the dedicated PostgreSQL database in a Docker container (runs on port `5433` to avoid conflicts):
```bash
docker compose up -d
```

### 3. Setup Backend
1. Open a terminal and navigate to `/server`:
   ```bash
   cd server
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Run the Prisma database migrations to create tables:
   ```bash
   npx prisma migrate dev --name init
   ```
4. Run the seed script to populate default data:
   ```bash
   npm run prisma:seed
   ```
5. Start the backend development server (runs on port `5000`):
   ```bash
   npm run dev
   ```

### 4. Setup Frontend
1. Open a new terminal and navigate to `/client`:
   ```bash
   cd client
   ```
2. Install npm dependencies:
   ```bash
   npm install --legacy-peer-deps
   ```
3. Start the frontend Vite development server (runs on port `3000`):
   ```bash
   npm run dev
   ```

---

## Verification & Real-time Demo

1. Open your browser and navigate to `http://localhost:3000`.
2. Login with the seeded test accounts:
   - **Email**: `admin@nexkan.com`
   - **Password**: `password123`
   *(Other seeded accounts are `jane@nexkan.com` and `john@nexkan.com` with the same password)*
3. **Drag and Drop / Real-time Sync Demo**:
   - Open two side-by-side browser windows (e.g. one in normal mode, one in incognito).
   - Log into `admin@nexkan.com` in window 1, and `jane@nexkan.com` in window 2.
   - Drag columns or cards in window 1, and watch them update instantly in window 2 via WebSocket synchronization!
4. **Card Details Modal Demo**:
   - Click on any card to view detailed options.
   - Test checklist item progress bars, write comments with markdown formatting, upload files as attachments, assign labels, or add/remove board members.
