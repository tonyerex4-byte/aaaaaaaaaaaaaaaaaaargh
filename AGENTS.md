# R3X AI Project Context

This is a React and Vite application owned by R3X. Keep changes focused, preserve existing features, and follow the conventions in this repository.

## Key Files

- `src/`: frontend source.
- `src/api/`: API and authentication clients.
- `src/lib/`: application state, usage, uploads, and authentication context.
- `server.mjs`: local production server and backend proxy.
- `vite.config.js`: Vite configuration.
- `.env.local`: local-only environment values; never commit secrets.

## Development

- Use `npm run dev` for frontend development.
- Use `npm start` for the built Node server.
- Run `npm run build` before finishing frontend changes.
- Run `npm run lint` and `npm run typecheck` when they are available.
- Keep provider keys and payment secrets on the server side.
- Deploy `chatr3x.com` only over HTTPS.

## Architecture Notes

- Public pages live in `src/pages/` and use React Router.
- Chat, Studio, and settings need backend authorization for production data.
- Browser storage is not a security boundary; enforce limits and permissions on the server.
- Supabase credentials must never include the service-role key in browser code.
