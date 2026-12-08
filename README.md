# FixMyCity

FixMyCity is a React and Express application for reporting civic issues, browsing reports, tagging responsible authorities, and allowing users to upvote issues. An administrator can review reports and update issue status or remove reports.

## Features

- User signup and login
- Administrator login
- Civic issue reporting with category, description, location, and optional image
- Google Maps location search and map selection
- Authority tags
- Issue browsing and detail views
- Upvotes
- Administrator status updates and issue deletion

## Technology Stack

- React 19
- TypeScript
- Vite
- Tailwind CSS
- Motion
- Axios
- Google Maps React API
- Express
- Better SQLite 3
- JSON Web Tokens
- bcrypt
- Multer

## Project Structure

```text
src/          React interface and application components
server/       Express API and SQLite database setup
uploads/      Runtime issue images (not committed)
scratch/      Local database maintenance scripts
public/       Optional static files (if added)
```

## Prerequisites

- Node.js 20 or newer
- npm
- A Google Maps JavaScript API key for map features

## Installation

```powershell
npm install
Copy-Item .env.example .env
```

Edit `.env` and replace the example values. Never commit `.env`.

## Environment Variables

| Variable | Scope | Description |
|---|---|---|
| `VITE_API_URL` | Browser | Express API base URL, for example `http://localhost:3001/api` |
| `VITE_API_HOST` | Browser | Express host used for uploaded images |
| `VITE_GOOGLE_MAPS_API_KEY` | Browser | Google Maps JavaScript API key with appropriate restrictions |
| `JWT_SECRET` | Server | Long random secret used to sign login tokens |
| `DATABASE_PATH` | Server | SQLite database path; defaults to `fixmycity.db` |
| `CORS_ORIGIN` | Server | Allowed browser origin; defaults to `http://localhost:3000` |
| `PORT` | Server | Express port; defaults to `3001` |
| `ADMIN_EMAIL` | Server | Optional initial administrator email |
| `ADMIN_PASSWORD` | Server | Optional initial administrator password |

Generate a strong JWT secret with a local command such as:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Administrator credentials are only created automatically when both `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set. Do not use a shared or default password.

## Local Development

Start the client and server together:

```powershell
npm run dev
```

The web application runs at `http://localhost:3000` and the API at `http://localhost:3001`.

You can also start them separately:

```powershell
npm run dev:client
npm run dev:server
```

## Type Checking and Build

```powershell
npm run lint
npm run build
npm run preview
```

There is no automated test suite configured yet.

## Database and Uploads

SQLite creates the required tables on server startup. `fixmycity.db` and `uploads/` are runtime data and are ignored by Git. Do not push real user reports or uploaded images unless you have authorization and a compliant backup/storage process.

The scripts in `scratch/` are local migrations or schema checks. Review their contents before running them.

## Deployment

Deploy the Vite frontend and Express server to environments that support Node.js and persistent storage. Set all server and browser environment variables in the hosting provider, configure `CORS_ORIGIN` to the public frontend URL, restrict the Google Maps key, and use a production database or managed replacement if SQLite limits become unsuitable.

Serve the frontend and API over HTTPS. Protect uploaded data and provide an appropriate backup and retention policy.

## Screenshots

Add screenshots to this section after capturing representative screens. Do not add screenshots containing personal or private report data.

## License

No license has been specified. Add a license file before publishing the project if it will be distributed.

## Contributing

Contributions are welcome. Before submitting changes:

1. Create a focused branch.
2. Run `npm run lint`.
3. Run `npm run build`.
4. Keep secrets, runtime databases, uploads, and generated output out of commits.
