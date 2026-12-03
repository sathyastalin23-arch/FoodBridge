# FoodBridge

FoodBridge connects restaurants with surplus food to nearby NGOs and volunteers in India. This MVP includes donor and NGO registration, donation posting and expiry details, city-based donation discovery, NGO matching, volunteer pickup assignment, donation status history, impact metrics, and an admin dashboard. Demo records use Bengaluru.

## Stack

- **React + Vite** — dashboard and registration workflows
- **Django REST Framework** — organizations, donations, volunteers, pickup tracking, and impact summary
- **FastAPI** — nearby NGO recommendations ranked by distance, collection deadline, and receiving capacity
- **MySQL 8** — production-style database; Django uses SQLite by default for local development
- **Google Maps Embed API** — optional live map in the dashboard

## Run locally without Docker (Windows PowerShell)

No Docker is required. Django uses a local SQLite database by default, so you can run the app without installing or starting a database server. Open three PowerShell terminals in the `FoodBridge` folder.

### 1. Django API

```powershell
Set-Location backend-django
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

The API is at `http://localhost:8000/api/` and Django admin is at `http://localhost:8000/admin/`. For a local admin account, run `python manage.py createsuperuser`.
If you already set up an older version of FoodBridge, run `python manage.py migrate` and `python manage.py seed_demo` again to add city fields and refresh the demo data to Bengaluru.

### 2. NGO recommendation service

```powershell
Set-Location recommendation-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn main:app --reload --port 8001
```

Health check: `http://localhost:8001/health`. Only verified NGOs are considered for recommendations; verify partners in Django admin. The dashboard location menu lists cities from posted donations.

### 3. React dashboard

```powershell
npm install
npm run dev
```

Run npm commands in the terminal already opened at the `FoodBridge` project root. Open the Vite URL (usually `http://localhost:5173`). The dashboard starts with sample preview data; once the Django API is running, it loads live records. Actions that write data require the API.

## MySQL

SQLite is the default and needs no extra setup. If you already have MySQL Server installed locally and want to use it, create a database named `foodbridge` in MySQL Workbench or the MySQL command line:

```powershell
mysql -u root -p -e "CREATE DATABASE foodbridge CHARACTER SET utf8mb4;"
```

Set the connection variables in the PowerShell terminal used to start Django:

```powershell
$env:DB_NAME = "foodbridge"
$env:DB_USER = "root"
$env:DB_PASSWORD = "your-local-mysql-password"
$env:DB_HOST = "127.0.0.1"
$env:DB_PORT = "3306"
```

Then run `python manage.py migrate` as usual. If MySQL is not installed, leave `DB_NAME` unset and keep using SQLite.

## Google Maps

Create `frontend-react/.env.local` and add a browser-restricted Google Maps Embed API key:

```dotenv
VITE_GOOGLE_MAPS_API_KEY=your-key
VITE_API_URL=http://localhost:8000/api
```

Restart Vite after changing environment variables. Without a key, the dashboard shows a lightweight neighborhood illustration with links to Google Maps.

## Push only FoodBridge to GitHub

The Git repository must be initialized **inside the FoodBridge folder**, not in its parent `MY_Project` folder. This keeps the other projects out of the repository.

1. Create a new, empty repository on GitHub named `FoodBridge` (do not add a README or other files).
2. In PowerShell, run:

```powershell
Set-Location "C:\Users\sathy\OneDrive\Desktop\MY_Project\FoodBridge"
git init
git add .
git status --short
```

Check that the listed files are from FoodBridge and that `.env`, databases, `node_modules`, and build output are not listed. Then commit and push:

```powershell
git commit -m "Initial FoodBridge project"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/FoodBridge.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub username. GitHub may ask you to authenticate. The project `.gitignore` excludes local environment files, SQLite databases, dependencies, and build outputs. Keep passwords and API keys out of GitHub.

## Deploy to Vercel

The root `vercel.json` configures three Vercel services: the Vite app is public at `/`, Django is public under `/api/*`, and the FastAPI recommendation service stays internal. Django calls the recommender through the `RECOMMENDATION_SERVICE_URL` service binding.

1. Push the FoodBridge repository to GitHub and import it in Vercel using **Add New → Project**. Keep the Root Directory as `./`.
2. In Vercel project settings → **Environment Variables**, configure the Django service with:

   - `DJANGO_SECRET_KEY` = a newly generated secret; create one locally with `python -c "import secrets; print(secrets.token_urlsafe(50))"` and enter it only in Vercel
   - `DJANGO_DEBUG` = `0`
   - `DJANGO_ALLOWED_HOSTS` = any custom domains, without `https://`. Vercel deployment hostnames are also read from `VERCEL_URL` and `VERCEL_PROJECT_PRODUCTION_URL`.
   - `CSRF_TRUSTED_ORIGINS` = your Vercel HTTPS origin
   - `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` = credentials from a managed MySQL database

   Do not set `RECOMMENDATION_SERVICE_URL` manually in Vercel; the internal service binding provides it to Django. The frontend uses `/api` by default in production. Add `VITE_GOOGLE_MAPS_API_KEY` only if you want the optional map.
3. Use a persistent managed MySQL database for production; SQLite is not durable across serverless deployments. Run `python manage.py migrate` against that database before using the app. Optionally run `python manage.py seed_demo` for the Bengaluru sample records.
4. Deploy from Vercel. The Vercel deployment does not create an admin user; create one using `python manage.py createsuperuser` from an environment connected to the same database.

The app is still an MVP: add authentication and role-based permissions before using it with real donors or volunteers. Never put production secrets in `vercel.json`, `.env.example`, or committed source files.

## API overview

- `GET/POST /api/organizations/` — register and list donors/NGOs (`?role=ngo` filters)
- `GET/POST /api/volunteers/` — volunteer roster
- `GET/POST /api/donations/` — list and post donations
- `POST /api/donations/{id}/assign/` — assign a volunteer and optional NGO
- `POST /api/donations/{id}/update_status/` — advance a pickup through picked-up and delivered
- `GET /api/summary/` — donation, meals, food, partner, and volunteer metrics
- `POST /api/recommendations/` — request nearby, capacity- and deadline-aware NGO matches

This is a development MVP, not a production deployment: add authentication/role permissions, verification workflows, database backups, rate limiting, and deployment secrets before exposing it publicly.

## Checks

```powershell
npm run lint
npm run build
Set-Location recommendation-service
python -m unittest
Set-Location ..\backend-django
python manage.py check
```
