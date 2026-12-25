# Sideout Analytics web

The public site: Vite, React, TypeScript. See [docs/PRODUCT.md](../docs/PRODUCT.md) for what it is and who it's for.

Run it with `npm install`, then `npm run dev` (http://localhost:5173). `npm run build` type-checks and builds to `dist/`.

CI also runs `npm run lint`, `npm run format:check` (fix with `npm run format`) and `npm test`. The unit tests cover the helpers in `src/lib` and sit next to them. CI fails if `src/api/schema.gen.ts` is out of date.

The Schedule page reads the API, so run that too, from the repo root: `uv run fastapi dev` (http://localhost:8000). The dev server proxies `/api/*` to it.

`src/api/schema.gen.ts` is generated from the API's OpenAPI schema. After changing a response model, run `npm run api:types`. It uses its own TypeScript 5, because openapi-typescript doesn't support 7 yet.
