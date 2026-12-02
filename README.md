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

## Deploy the frontend to Vercel

Vercel deploys the React/Vite frontend. The Django API, FastAPI recommender, and MySQL database must run separately; the frontend alone is not the complete live application.

1. Push the FoodBridge repository to GitHub using the instructions above.
2. In Vercel, choose **Add New → Project**, import the `FoodBridge` repository, and keep the **Root Directory** as `./`.
3. Vercel reads `vercel.json` in the project root. It builds with `npm run build` and serves `frontend-react/dist`.
4. Deploy the Django API, FastAPI recommender, and MySQL database on services that support them (for example, two Python web services plus a managed MySQL provider). Do not use SQLite for a public deployment because its file is not durable across many hosting environments.
5. In Vercel project settings → **Environment Variables**, add:

   - `VITE_API_URL` = `https://YOUR-DJANGO-API-DOMAIN/api`
   - `VITE_GOOGLE_MAPS_API_KEY` = your restricted Maps key (optional)

   Replace the example API domain with the deployed Django API URL, then redeploy. Vite reads these variables at build time.

6. Configure the Django service environment:

   - `DJANGO_SECRET_KEY` = a newly generated secret; create one locally with `python -c "import secrets; print(secrets.token_urlsafe(50))"` and enter it only in the hosting dashboard
   - `DJANGO_DEBUG` = `0`
   - `DJANGO_ALLOWED_HOSTS` = the Django API hostname, without `https://`
   - `CORS_ALLOWED_ORIGINS` = your Vercel site origin, such as `https://foodbridge.vercel.app`
   - `CSRF_TRUSTED_ORIGINS` = the HTTPS Django API origin for Django admin
   - `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` = credentials from your managed MySQL database
   - `RECOMMENDATION_SERVICE_URL` = the deployed FastAPI service origin, without a path

   On a Python hosting service, set the Django service root to `backend-django`, install with `pip install -r requirements.txt`, collect static files with `python manage.py collectstatic --noinput`, and start with `python manage.py migrate && gunicorn foodbridge.wsgi:application --bind 0.0.0.0:$PORT`. Set the FastAPI service root to `recommendation-service`, install its `requirements.txt`, and start with `uvicorn main:app --host 0.0.0.0 --port $PORT`.

7. After the Django service starts, run `python manage.py seed_demo` once from its service shell if you want the Bengaluru sample records. Create an admin login with `python manage.py createsuperuser`.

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
