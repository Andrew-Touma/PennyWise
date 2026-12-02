##PennyWIse expense workspace

PennyWise is a React JSX single-page client for the Expense Tracker Express API supplied in backend.zip. It uses Vite, Axios and React Router DOM. The page components, forms, receipt illustration, and CSS are original to this project.

## Run locally

Use Node.js 22.12 or newer. Start the supplied backend with its configured MySQL database, then run these commands from the extracted frontend folder in PowerShell.

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

Open http://localhost:3000. The example API URL is http://localhost:5000/api/v1. For another server, set VITE_API_URL in the frontend .env and restart Vite. Set the backend CLIENT_URL to the exact frontend origin so credentialed requests and emailed links work. Vite exposes VITE_ variables in the browser bundle. Keep database, SMTP and JWT credentials in the backend.

Register an account, follow the verification link and sign in. In development, the backend writes verification links to its logs. Create a category before recording your first expense. Budgets accept either a category or all categories.

## Dependencies

The included package-lock.json records the exact dependency tree used for the build. The single install command is `npm ci`. To recreate the dependency declarations in a fresh project, use:

```sh
npm install react react-dom react-router-dom axios
npm install --save-dev vite@latest @vitejs/plugin-react dotenv
```

## Project layout

- src/pages contains authentication, overview, expenses, budgets, categories, recurring expenses, reports, account and administration screens. Records.jsx shares the list workflow for the four financial record types.
- src/components contains the brand mark, loading and error states, and the record editor.
- src/config/api.js configures Axios, bearer tokens, refresh requests and file downloads. The API writes the refresh cookie. The client keeps the access token in memory.
- src/config/useQuery.js handles reads, cancellation and list refreshes.
- src/config/format.js formats integer minor units and calendar dates.
- src/App.jsx declares the routes and passes the signed-in user, categories, currencies and refresh callbacks through props. Shared application state uses ordinary React state.
- src/styles.css contains the responsive styles.
- vite.config.js loads dotenv and configures the React plugin and local port.

## Build and serve

```sh
npm run build
npm run preview
```

Stop the development server before running preview since both use port 3000. For deployment, set VITE_API_URL at build time and serve dist with a fallback to index.html for browser routes, including /verify-email and /reset-password. The production backend uses a secure, same-site refresh cookie. Serve the frontend and API over HTTPS on the same site.

## API behavior

Expenses use integer minor units in the API. Entering 12.34 submits 1234. Category and expense edits send the server's record version. The expense form supports JPEG, PNG and WebP receipts and can use the backend OCR result to suggest a description, date and amount. Review those values before saving. Currency choices and the base reporting currency come from the backend.

The dashboard and reports read server aggregates. Recurring expense generation, currency synchronization, email delivery, and receipt scanning run on the backend. Administration links depend on the signed-in user's backend roles and rights. A client can review support access requests under Account.

Category templates can be applied by ID. The supplied backend registers the generic category detail route before the client template listing route, so GET /categories/templates is treated as a category ID. Administrators can list templates through the administration screen.

## References

[React](https://react.dev/) · [React Router](https://reactrouter.com/) · [Axios](https://axios-http.com/) · [Vite](https://vite.dev/) · [dotenv](https://github.com/motdotla/dotenv)
