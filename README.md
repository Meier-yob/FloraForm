# Floraform

Foundation for a responsive 3D flower bouquet simulator built with React, TypeScript, Vite, Tailwind CSS, React Three Fiber, Drei, Zustand, and Firebase.

## Local setup

```bash
npm install
copy .env.example .env.local
npm run dev
```

Copy your Firebase web app config from **Project settings → Your apps** into `.env.local`. The API key, auth domain, project ID, and app ID are required. In **Authentication → Sign-in method**, enable the Google provider. Add your development and production hostnames to **Authentication → Settings → Authorized domains**. For local development, add the hostname you use to open Vite, such as `localhost`.

Visit `/login` and select **Continue with Google**. The app opens `/dashboard` after sign-in and restores the session on reload. Use **Sign out** in the dashboard header to clear the session. When deploying the app, configure your host to serve `index.html` for client routes such as `/login` and `/dashboard`.

From the dashboard, select **Create Bouquet** to open the editor. Save a named arrangement to see it in **My Bouquets** and **Recent creations**. Saved arrangements are stored in the current browser for the signed-in account.

## Structure

- `src/components` — reusable layout, simulator, and UI pieces
- `src/pages` — route-level screens
- `src/hooks` — reusable React behavior
- `src/stores` — Zustand application state
- `src/services` — external service configuration
- `src/types` — shared TypeScript models
- `src/assets` — project-owned media and 3D assets

## Commands

- `npm run dev` starts Vite in development mode.
- `npm run build` type-checks and creates a production bundle.
- `npm run preview` serves the production bundle locally.
