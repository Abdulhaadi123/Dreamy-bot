# Environment & Deployment Guide

This document explains how the DreamyBot backend handles multiple environments (local, staging, production) on a single EC2 server using PM2 process manager.

---

## Overview

The server runs **two instances** on the same EC2 machine:

| Environment | Port | Database | Purpose |
|-------------|------|----------|---------|
| Local dev | 8080 | Local PostgreSQL | Developer's machine |
| Staging | 8002 | `dreamy_staging` on RDS | Testing before production |
| Production | 8080 | `dreamy` on RDS | Live users |

Each environment has its own `.env` file that sets `PORT`, `DATABASE_URL`, and `AI_API_URL`. All other config (S3, SendGrid, JWT secret) is shared across environments.

---

## Environment Files

All environment files live in the `env/` folder:

```
env/
  .env.localhost       # Local development (used by `npm run dev`)
  .env.staging         # Staging environment (used by PM2 + Prisma commands)
  .env.production      # Production environment (used by PM2 + Prisma commands)
  .env.example         # Template with placeholder values (committed to git)
```

**Only `env/.env.example` is committed to git.** All other env files are in `.gitignore` because they contain secrets.

### Structure of an env file

```
PORT=8001
DATABASE_URL=postgresql://user:password@your-rds-host.amazonaws.com:5432/dreamy_staging

TOKEN_SECRET=your-jwt-secret
OTP_MASTER_CODE=000000

SEND_GRID_API_KEY=SG.your-key
AWS_REGION=us-east-1
S3_BUCKET_NAME=your-bucket
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key

AI_API_URL=http://your-ai-server:8000
```

### Values that differ per environment

| Variable | Localhost | Staging | Production |
|----------|-----------|---------|------------|
| `PORT` | 8080 | 8002 | 8080 |
| `DATABASE_URL` | Local PostgreSQL | `dreamy_staging` on RDS | `dreamy` on RDS |
| `AI_API_URL` | `http://<ai-server>:8002` | `http://<ai-server>:8002` | `http://<ai-server>:8000` |

All other values (`TOKEN_SECRET`, `OTP_MASTER_CODE`, S3 keys, SendGrid key) are the same across environments.

### How env files are loaded

Environment variables are **not** loaded inside the application code. Instead, they are injected before the process starts:

- **Local dev** (`npm run dev`) — `dotenv-cli` loads `env/.env.localhost` before starting nodemon
- **PM2** — `ecosystem.config.js` uses `dotenv-cli` to load the correct env file before starting the app
- **Prisma commands** — `dotenv-cli` loads the target env file before running Prisma

This means `src/index.ts` has no `dotenv.config()` call — it simply reads from `process.env` which is already populated.

---

## PM2 Process Manager

PM2 keeps the server running, auto-restarts on crashes, and manages logs.

### Installation

PM2 is installed **globally** on the EC2 server (not as a project dependency):

```bash
npm install -g pm2
```

### How PM2 works with our setup

The `ecosystem.config.js` file at the project root defines two PM2 apps:

```javascript
module.exports = {
  apps: [
    {
      name: "dreamybot-staging",
      script: "npx",
      args: "dotenv -e env/.env.staging -- ts-node src/index.ts",
      autorestart: true,                // Restart on crash
      max_memory_restart: "1G",         // Restart if memory exceeds 1GB
      error_file: "./logs/staging-error.log",
      out_file: "./logs/staging-out.log",
    },
    {
      name: "dreamybot-production",
      script: "npx",
      args: "dotenv -e env/.env.production -- ts-node src/index.ts",
      autorestart: true,
      max_memory_restart: "1G",
      error_file: "./logs/production-error.log",
      out_file: "./logs/production-out.log",
    },
  ],
};
```

When PM2 starts an app, it:

1. Runs `npx dotenv -e env/.env.staging -- ts-node src/index.ts`
2. `dotenv-cli` loads the env file and injects variables into the process environment
3. `ts-node src/index.ts` starts the server
4. The app reads `process.env.PORT` and `process.env.DATABASE_URL` at runtime
5. Each instance listens on its own port and connects to its own database

### PM2 Commands

```bash
# Start
npm run pm2:start:staging        # Start staging only
npm run pm2:start:prod           # Start production only
npm run pm2:start:all            # Start both

# Stop
npm run pm2:stop:staging
npm run pm2:stop:prod

# Restart (after deploying new code)
npm run pm2:restart:staging
npm run pm2:restart:prod

# Monitor
npm run pm2:status               # Table showing all processes, memory, uptime
npm run pm2:logs:staging         # Tail live logs for staging
npm run pm2:logs:prod            # Tail live logs for production
```

### PM2 persistence

To make PM2 restart your apps after a server reboot:

```bash
pm2 startup          # Generates a system startup script (run the command it outputs)
pm2 save             # Saves current process list so it restores on reboot
```

---

## Database Management

Both environments use the same RDS PostgreSQL instance but **different databases**:

- Staging: `dreamy_staging`
- Production: `dreamy`

### Creating a new database

Connect to your RDS instance:

```bash
psql -h your-rds-host.amazonaws.com -U postgres -p 5432
```

Then create the database:

```sql
CREATE DATABASE dreamy_staging;
```

Exit with `\q`.

### Running migrations

Both environments share the same `prisma/migrations/` directory. Prisma tracks which migrations have been applied in each database independently (via a `_prisma_migrations` table).

```bash
# Apply existing migrations to staging (safe, non-interactive)
npm run migrate:deploy:staging

# Apply existing migrations to production (safe, non-interactive)
npm run migrate:prod
```

### Schema change workflow

1. Edit `prisma/schema.prisma`
2. Create + apply migration on staging:
   ```bash
   npm run migrate:staging
   ```
   This creates a new migration file in `prisma/migrations/` and applies it to the staging database.
3. Test on staging
4. Promote to production:
   ```bash
   npm run migrate:prod
   ```
   This applies the existing migration to the production database (no new files created, no prompts).

### How environment-specific Prisma commands work

All Prisma commands use `dotenv-cli` to load the correct env file:

```
npm run migrate:staging
  → dotenv -e env/.env.staging -- npx prisma migrate dev
```

- `dotenv -e env/.env.staging` loads variables from `env/.env.staging` into the process
- `--` separates the dotenv command from the Prisma command
- `npx prisma migrate dev` reads `DATABASE_URL` from the environment and connects to that database

This means each command is isolated — running a staging migration has **zero effect** on the production database.

### Inspecting databases

Using Prisma Studio (visual browser UI):

```bash
npm run prisma:studio:local        # Opens local DB at http://localhost:5555
npm run prisma:studio:staging      # Opens staging DB at http://localhost:5555
npm run prisma:studio:prod         # Opens production DB at http://localhost:5555
```

Using psql:

```bash
# Connect to staging
psql -h your-rds-host.amazonaws.com -U postgres -p 5432 -d dreamy_staging

# Connect to production
psql -h your-rds-host.amazonaws.com -U postgres -p 5432 -d dreamy

# Useful psql commands:
# \l          — List all databases
# \dt         — List all tables
# \d "User"   — Describe a table (Prisma uses quoted PascalCase names)
# \q          — Exit
```

---

## Local Development

```bash
# 1. Create your local env file from the template
cp env/.env.example env/.env.localhost
# Edit env/.env.localhost with your local database credentials

# 2. Start the dev server (with hot reload)
npm run dev
```

The `dev` script uses `dotenv-cli` to load `env/.env.localhost` before starting nodemon:

```
dotenv -e env/.env.localhost -- nodemon --exec ts-node src/index.ts
```

---

## Typical Deployment Flow

### First-time setup on a new EC2 server

```bash
# 1. Clone the repo and install dependencies
git clone <repo-url>
cd server
npm install

# 2. Install PM2 globally
npm install -g pm2

# 3. Create env files from the template
cp env/.env.example env/.env.staging
cp env/.env.example env/.env.production
# Edit both files with real values (different PORT, DATABASE_URL, and AI_API_URL for each)

# 4. Create the staging database on RDS
psql -h your-rds-host.amazonaws.com -U postgres -p 5432 -c "CREATE DATABASE dreamy_staging;"

# 5. Generate Prisma client
npx prisma generate

# 6. Run migrations on both databases
npm run migrate:deploy:staging
npm run migrate:prod

# 7. Start both environments
npm run pm2:start:all

# 8. Verify
npm run pm2:status

# 9. Set up PM2 to survive server reboots
pm2 startup
pm2 save
```

### Deploying code changes

```bash
# 1. Pull latest code
git pull

# 2. Install any new dependencies
npm install

# 3. Regenerate Prisma client (if schema changed)
npx prisma generate

# 4. Run migrations if schema changed
npm run migrate:deploy:staging    # Apply to staging first
# Test staging...
npm run migrate:prod        # Then apply to production

# 5. Restart the processes
npm run pm2:restart:staging
npm run pm2:restart:prod
```

---

## Troubleshooting

### Check if processes are running
```bash
npm run pm2:status
```

### View logs
```bash
npm run pm2:logs:staging         # Live tail
pm2 logs dreamybot-staging --lines 100   # Last 100 lines
```

### Log files on disk
```
logs/staging-out.log        # Staging stdout
logs/staging-error.log      # Staging stderr
logs/production-out.log     # Production stdout
logs/production-error.log   # Production stderr
```

### Process keeps restarting
Check the error log — likely an uncaught exception or missing env variable:
```bash
pm2 logs dreamybot-staging --err --lines 50
```

### Port already in use
Check what's using the port:
```bash
lsof -i :8080
```
Kill the conflicting process or stop the PM2 app using that port.
