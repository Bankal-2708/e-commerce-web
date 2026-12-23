# Oryanta

Oryanta is a fashion commerce app with customer and seller accounts. The repository contains a React/Vite frontend and an Express/MongoDB API.

## Features

- Email OTP registration, login, logout, current-user lookup, and email OTP password reset.
- Product catalogue and details, plus seller product management (create, edit, activate/deactivate, and delete).
- Product image uploads through Cloudinary. Uploads accept up to six JPG, JPEG, PNG, or WEBP images, with a 5 MB limit per file.
- Browser-local cart and checkout screens. Cart data is stored in `localStorage`; there is no order or payment API yet.
- Customer wishlist with guest browser storage, account sync after login, and server persistence for signed-in customers.
- Customer AI Stylist flow that gathers preferences, generates outfit directions with Gemini text, and matches items against active catalogue products.
- Customer Virtual Try-On integration. Image generation is disabled by default because it uses a paid Gemini image model.
- Onboarding, profile, wardrobe, planner, fashion profile, and seller portal screens. Some screens are still works in progress.

## Stack

- Frontend: React 19, Vite 6, React Router, Tailwind CSS 4, Framer Motion, Lucide React.
- Backend: Node.js ES modules, Express 5, MongoDB/Mongoose, JWT, bcryptjs, Multer, Cloudinary, Nodemailer, and Google's `@google/genai` SDK.

## Project layout

```text
.
├── README.md
├── project.md
├── Frontend/
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx                 # Frontend routes
│       ├── main.jsx                # React entry point and providers
│       └── components/             # Auth, onboarding, shop, seller, and account screens
└── oryanta-backend/
    ├── package.json
    ├── server.js                   # Express app and API mounts
    └── src/
        ├── config/                 # Database, uploads, and Gemini setup
        ├── middleware/             # Authentication and seller access
        ├── models/                 # User, product, and OTP models
        ├── routes/                 # Auth, products, wishlist, AI Stylist, and Virtual Try-On
        ├── services/virtualTryOn/  # Try-On orchestration and Gemini adapter
        └── utils/                  # Email delivery
```

## Getting started

Requirements: Node.js, npm, MongoDB, and accounts/credentials for email and Cloudinary. Start the backend and frontend in separate terminals from the repository root.

### Backend

```powershell
cd oryanta-backend
Copy-Item .env.example .env
npm install
npm run dev
```

Set these values in `oryanta-backend/.env`:

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No | API port; defaults to `5000` |
| `MONGO_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Secret used to sign authentication tokens |
| `EMAIL_USER` | Yes | Email account used to send verification and reset codes |
| `EMAIL_PASS` | Yes | Email account/app password |
| `CLIENT_URL` | No | Allowed frontend origin; defaults to `http://localhost:5173` |
| `NODE_ENV` | No | Set to `production` for production cookie settings |
| `CLOUDINARY_CLOUD_NAME` | Yes for product image uploads | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Yes for product image uploads | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Yes for product image uploads | Cloudinary API secret |
| `GEMINI_API_KEY` | Yes for AI Stylist; also used for Try-On | Backend-only Google AI key |
| `GEMINI_TEXT_MODEL` | No | AI Stylist text model; defaults to `gemini-3.5-flash-lite` |
| `AI_PROVIDER` | No | Try-On provider; currently `gemini` |
| `GEMINI_MODEL` | No | Try-On image model; defaults to `gemini-3.1-flash-image` |
| `GEMINI_ALLOW_PAID_IMAGE_GENERATION` | No | Defaults to disabled; set to `true` to allow paid Try-On generation |

Keep credentials in the backend `.env` file. Do not add them to frontend variables or commit them.

### Frontend

```powershell
cd Frontend
npm install
npm run dev
```

Vite serves the frontend at `http://localhost:5173` and proxies `/api` to `http://localhost:5000`. Set `VITE_API_PROXY` in the frontend environment to change the backend target. Available scripts include `npm run build`, `npm run preview`, and `npm run lint`.

## API overview

Protected API routes accept the HTTP-only `token` cookie. The backend also supports a Bearer token through its auth middleware.

### Authentication — `/api/auth`

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/send-otp` | Public | Send registration verification code |
| `POST` | `/verify-otp` | Public | Verify code and create account |
| `POST` | `/forgot-password` | Public | Send password reset code |
| `POST` | `/reset-password` | Public | Verify code and change password |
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
| `DELETE` | `/:id` | Seller, owner | Delete product and its Cloudinary images |

### Wishlist — `/api/wishlist`

Customer-only endpoints. Wishlist items are saved in MongoDB for signed-in customers; guests keep product IDs in `localStorage` and merge them after login.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/` | Customer | Get wishlist items, including unavailable-product flags |
| `POST` | `/toggle` | Customer | Add or remove a product by `productId` |
| `POST` | `/items` | Customer | Add a product if it is not already saved |
| `DELETE` | `/items/:productId` | Customer | Remove a product |
| `POST` | `/sync` | Customer | Merge guest `productIds` into the account wishlist |

### AI Stylist — `/api/ai-stylist`

Customer-only endpoints: `POST /start`, `/answer`, `/edit`, `/style-options`, and `/select-style`. The stylist uses Gemini text generation and in-memory sessions that expire after one hour. The Gemini key is required for AI-generated style options.

### Virtual Try-On — `/api/virtual-tryon`

`POST /generate` accepts multipart fields `personImage`, `productId`, and optional `productImageIndex`. It is customer-only and returns a generated image data URL when successful. Paid image generation is disabled by default; the backend returns a billing-required response until `GEMINI_ALLOW_PAID_IMAGE_GENERATION=true` and a valid Gemini key are configured. Customer photos are processed in request memory and are not persisted by Oryanta.

## Persistence

- MongoDB stores user, product, and OTP records. Passwords are hashed.
- Cart state is kept in the browser's `localStorage`.
- Guest wishlist IDs are kept in `localStorage` under `oryanta_wishlist_guest`; signed-in customer wishlists are stored in MongoDB.
- Product images are stored by Cloudinary; deleting or replacing product images removes the old Cloudinary assets.
- AI Stylist session state is held in backend memory and expires after one hour.
- Virtual Try-On photos and generated previews are not persisted by the backend.
