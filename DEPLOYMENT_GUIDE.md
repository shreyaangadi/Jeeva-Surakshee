# Jeeva Surakshee — setup and deployment

## Local Windows setup

1. Install Python 3.11 or 3.12 (recommended), Node.js 20 LTS, and Git.
2. Extract this ZIP. Open CMD in the `Jeeva-Surakshee-main` folder.
3. Create the backend environment file:
   ```cmd
   copy .env.example .env
   notepad .env
   ```
4. Add your keys only to `.env` (never paste them into chat or frontend files):
   ```env
   OPENWEATHER_API_KEY=your_openweather_key
   TOMORROW_API_KEY=your_tomorrow_key
   ```
   Save the file. Keep other settings in `.env` as supplied; change `JWT_SECRET_KEY` to a long random secret before public deployment.
5. Install and start the backend:
   ```cmd
   python -m venv .venv
   .venv\Scripts\activate
   python -m pip install --upgrade pip
   pip install -r requirements.txt
   python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
   ```
6. Open a second CMD in `Jeeva-Surakshee-main\frontend`:
   ```cmd
   npm install
   npm run dev
   ```
7. Open `http://localhost:5173`. API docs: `http://127.0.0.1:8000/docs`.
8. Keep both terminals open. If the laptop restarts, repeat steps 5 and 6.

## Live monitoring

The Live Monitoring page has its own map. Search a city, district, village, or state in India and click a result. The page updates the map pin and sends the selected latitude/longitude to both weather providers. The main Landslide Risk Map remains tied to the risk-prediction workflow and is intentionally separate.

Weather API keys are optional for the app to start, but live provider values will show as not configured until valid keys are entered. New OpenWeather keys may take time to activate. Provider quota, account plan, and network availability also apply.

## Deployment outline (Render)

Deploy the backend as a Python Web Service with:
- Root directory: `.`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`
- Add environment variables from `.env.example` in the service dashboard. Do not upload `.env` or commit secrets.
- Set `CORS_ORIGINS` to the exact deployed frontend URL.

Deploy `frontend` as a Static Site with:
- Build command: `npm install && npm run build`
- Publish directory: `dist`
- Set `VITE_API_BASE_URL` to the deployed backend base URL (for example `https://your-api.onrender.com`) before building.

The included SQLite database is local-development storage. For durable multi-instance production deployment, configure a managed database and update `DATABASE_URL`. Verify authentication, uploads, CORS, API quotas, and the deployed `/api/health` endpoint before a public demonstration. Do not represent this prototype as an official emergency warning service.

## Safety and model limitations

Weather is an environmental indicator, not direct slope-motion sensing. Risk predictions and historical inventory are decision-support outputs and require field validation; they are not official warnings. Do not use the prototype as the sole basis for evacuation or emergency decisions.
