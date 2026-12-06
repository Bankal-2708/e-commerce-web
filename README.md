# Oryanta

Oryanta is a fashion commerce application with customer and seller accounts. The repository contains a React/Vite frontend and an Express/MongoDB API.

## Current functionality

- Customer and seller registration, login, logout, and current-user lookup. Passwords are hashed, and protected API routes accept the HTTP-only JWT cookie or a Bearer token.
- Product browsing, details, category/name filtering, and sorting.
- Seller product create, read, update, activate/deactivate, and delete operations with local product image uploads.
- Browser-local shopping cart with stock-limited quantity controls. No order, payment, or checkout API is implemented.
- Virtual Try-On UI and a customer-only Gemini provider integration scaffold. Gemini image generation is paid-tier only, so generation is disabled by default and the UI shows the backend's billing-required error instead of a fake result.
- Wardrobe, try-on-adjacent styling tools, planner, and fashion profile pages are not all complete. The `/wardrobe`, `/planner`, and `/fashionProfile` screens remain placeholders. AI Stylist, wishlist, and FashBot routes are not registered.

## Technology

- Frontend: React 19, Vite 6, React Router 7, Tailwind CSS 4, Framer Motion, Lucide React.
- Backend: Node.js ES modules, Express 5, MongoDB/Mongoose, JWT, bcryptjs, Multer, local filesystem image storage, and Google's official `@google/genai` SDK.

## Repository layout

```text
.
├── README.md
├── project.md
├── Frontend/
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx                          # Frontend route declarations
│       ├── main.jsx                         # React startup and providers
│       └── components/
│           ├── auth/                        # Sign in and registration
│           ├── ContextAPI/                  # Auth and local cart state
│           └── Home/
│               ├── Home.jsx                 # Customer/seller dashboard
│               └── Pages/                   # Shop, product, seller, and try-on screens
└── oryanta-backend/
    ├── .env.example
    ├── .gitignore                            # Ignores local uploads and environment files
    ├── package.json
    ├── server.js                             # Express app, static uploads, API mounts
    ├── uploads/products/                     # Local product images (Git ignored)
    └── src/
        ├── config/
        │   ├── db.js
        │   ├── uploads.js                    # Product image validation and local file helpers
        │   ├── virtualTryOnUpload.js         # Temporary customer photo validation
        │   └── gemini.js                     # Gemini config and paid-generation guard
        ├── middleware/
        │   ├── auth.js
        │   └── seller.js
        ├── models/
        │   ├── User.js
        │   └── Product.js
        ├── routes/
        │   ├── auth.js                       # Auth endpoints and handlers
        │   ├── product.js                    # Product endpoints and handlers
        │   └── virtualTryOn.js               # Customer-only generation endpoint
        └── services/virtualTryOn/
            ├── virtualTryOnService.js        # Provider-independent orchestration
            └── geminiProvider.js             # Gemini-specific request/response adapter
```

## Setup

Requirements: Node.js, npm, and a reachable MongoDB instance. Open two terminals from the repository root.

### Backend

```powershell
cd oryanta-backend
Copy-Item .env.example .env
npm install
npm run dev
```

Configure `oryanta-backend/.env`:

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No | API port; defaults to `5000` |
| `MONGO_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Private signing secret for authentication tokens |
| `CLIENT_URL` | No | Allowed frontend origin; defaults to `http://localhost:5173` |
| `SERVER_URL` | No | Public API base URL used for stored product image URLs |
| `NODE_ENV` | No | Use `production` for production cookie settings |
| `AI_PROVIDER` | No | Provider adapter; currently `gemini` |
| `GEMINI_API_KEY` | Only for paid generation | Backend-only key created in [Google AI Studio](https://aistudio.google.com/apikey) |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.1-flash-image` |
| `GEMINI_ALLOW_PAID_IMAGE_GENERATION` | No | Defaults to `false`; must be explicitly set to `true` before the backend will make a paid image request |

Do not put the Gemini key in frontend variables or commit it. The actual `.env` file is ignored by Git.

### Frontend

```powershell
cd Frontend
npm install
npm run dev
```

Vite normally serves the frontend at `http://localhost:5173` and proxies `/api` to `http://localhost:5000`. Set `VITE_API_PROXY` in the frontend environment if the backend uses another address. Other scripts are `npm run build`, `npm run preview`, and `npm run lint`.

## Product image uploads

Seller product images are written to `oryanta-backend/uploads/products/`, limited to six files per request and 5 MB per file, with JPG/JPEG/PNG/WEBP extension, MIME, and content-signature validation. Express serves them under `/uploads/products/<filename>`. Product documents store absolute image URLs built from `SERVER_URL`.

## Backend API

All endpoints return JSON. Protected endpoints accept the `token` cookie or `Authorization: Bearer <token>`.

### Authentication — `/api/auth`

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/register` | Public | Register a customer or seller |
| `POST` | `/signup` | Public | Registration alias |
| `POST` | `/login` | Public | Log in |
| `POST` | `/logout` | Public | Clear auth cookie |
| `GET` | `/me` | Authenticated | Get current user |

### Products — `/api/products`

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/` | Public | List active products |
| `GET` | `/:id` | Public | Get an active product |
| `POST` | `/` | Seller | Create product; multipart image field is `images` |
| `GET` | `/seller/me` | Seller | List own products |
| `PUT` | `/:id` | Seller, owner | Update product and optionally replace images |
| `DELETE` | `/:id` | Seller, owner | Delete product and local images |

### Virtual Try-On — `/api/virtual-try-on`

| Method | Endpoint | Access | Request |
| --- | --- | --- | --- |
| `POST` | `/generate` | Authenticated customer | Multipart `personImage`, `productId`, and optional `productImageIndex` |

On success, the API returns `imageDataUrl` only after receiving and validating a real generated image. A 402 `PAID_IMAGE_GENERATION_DISABLED` response is expected by default. The paid-generation guard runs before Multer processes the uploaded photograph and before any request is sent to Google. Missing keys, unsupported models, quota/rate-limit errors, timeouts, provider failures, missing products, inactive products, and invalid images return structured error responses.

Customer photos are processed in request memory and cleared after the request; Oryanta does not persist them. When paid generation is explicitly enabled, the person photo and selected local product image are sent to Google for processing. The generated image is returned to the browser and is not stored by Oryanta.

## Gemini model and free-tier status

The implementation uses Google's supported `gemini-3.1-flash-image` model through `@google/genai`'s Interactions API. Google's official [image generation documentation](https://ai.google.dev/gemini-api/docs/image-generation) documents image inputs and generated image outputs. Google's [pricing documentation](https://ai.google.dev/gemini-api/docs/pricing) currently lists no Free Tier input or output for this image model. Standard 1K image output is listed at **$0.067 per image**, plus input tokens. Image model quotas depend on the Google API project and can change; check the project's rate limits before using a paid key.

An API key alone does not enable generation. The backend requires both `GEMINI_API_KEY` and an explicit `GEMINI_ALLOW_PAID_IMAGE_GENERATION=true` setting. This repository leaves that flag false and does not make paid API calls by default. No open-source provider or AI Stylist is included in this phase.

## Persistence notes

- MongoDB stores user and product records; password hashes are excluded from normal queries and JSON output.
- Cart state lives in the current browser's `localStorage`, not MongoDB.
- Product images are local files; personal try-on photographs and generated previews are not persisted by the backend.
- Frontend routes are declared in `Frontend/src/App.jsx`; API route modules are mounted by `oryanta-backend/server.js`.