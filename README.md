# Crowd Solutions

Angular 21 single-page venue dashboard with Chart.js, Luxon and Socket.IO.

## Run

Use Node 22.12+ or Node 24 and Python 3. Run `npm ci` followed by `npm start`. Open http://localhost:4200 and sign in using an assigned staging account. Credentials are never included in the repository. The JWT stays in memory and a reload requires a new login.

## Deploy

Run `npm run build` and serve the contents of dist over HTTPS. On Netlify or Vercel choose a static project with build command npm run build and output directory dist. The browser needs access to the Kloudspot staging origin, including WebSockets.

## Data flow

The authenticated site list supplies IDs and IANA time zones. Reports cover local midnight through the selected day's end or the current moment. Comparisons use the equivalent interval one calendar day earlier. A request generation counter prevents old results from replacing newer selections. Crowd Entries requests ten visits per page.

The occupancy graph displays hourly averages. Until a site total arrives the first card explicitly displays the most recent hourly average. Zone or floor updates are displayed separately to avoid treating partial counts as venue totals. The alerts panel retains the last twelve matching events. Gender is shown only if provided. Missing values are never inferred from visitor names.

## Verification

Check sign-in and password visibility, change date and venue, inspect both charts, open Alerts, then Crowd Entries and sign out. An empty date can return zeros and no visits. Socket events depend on staging activity. No simulation endpoints are used.
