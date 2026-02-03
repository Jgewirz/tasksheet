# TaskSheet

A spreadsheet-styled productivity checklist with completion analytics and license-code access gating. Designed to be sold as a digital product via Shopify.

## Features

- **Spreadsheet-style UI**: Clean table layout with columns for tasks and status
- **Task Management**: Add, edit, delete, and reorder tasks via drag-and-drop
- **Completion Analytics**: Pie charts showing completion status and progress vs 7-day average
- **Stats Dashboard**: Total tasks, completed tasks, completion %, and streak tracking
- **Local Persistence**: All data stored in localStorage for offline use
- **Export/Import**: JSON export and import functionality
- **Access Code Gating**: License code required to unlock the app (for selling via Shopify)

## Tech Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Styling**: Tailwind CSS 4
- **Charts**: Chart.js + react-chartjs-2
- **Drag & Drop**: @dnd-kit
- **Backend**: Vercel Edge Functions (optional serverless validation)

## Quick Start

### Development

```bash
# Install dependencies
npm install

# Start dev server
npm run dev
```

The app will be available at `http://localhost:5173`

### Testing Access Codes

In development mode, any properly formatted code (TS-XXXX-XXXX-XXXX) will be accepted.

Demo codes for testing:
- `TS-DEMO-TEST-2024` (demo plan - 7 day expiry)
- `TS-TEST-CODE-1234` (lifetime plan)

### Building for Production

```bash
npm run build
npm run preview
```

## Deployment

### Deploy to Vercel

1. Push your code to GitHub
2. Import the repository in Vercel
3. Vercel will auto-detect Vite and configure the build
4. The `api/validate-code.ts` function will be deployed automatically

### Deploy to Netlify

1. Create a `netlify.toml` file:
```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/api/*"
  to = "/.netlify/functions/:splat"
  status = 200
```

2. Move `api/validate-code.ts` to `netlify/functions/validate-code.ts`

## Shopify Integration Setup

### How It Works

1. Customer purchases the product on your Shopify store
2. Shopify generates a unique access code and sends it via email
3. Customer enters the code in TaskSheet to unlock the app

### Setting Up Code Delivery

#### Option 1: Using Shopify Flow (Recommended)

1. Create a Shopify Flow workflow triggered on "Order paid"
2. Add a "Code" action to generate a unique code:
   ```
   TS-{{ order.id | slice: 0, 4 | upcase }}-{{ "now" | date: "%H%M" }}-{{ order.order_number | slice: -4 }}
   ```
3. Store the code in order metafield or customer metafield
4. Send email with the code to the customer

#### Option 2: Using Digital Downloads Apps

Compatible apps that can deliver codes:
- **Digital Downloads** (free, by Shopify)
- **SendOwl**
- **Sky Pilot**
- **DPD (Digital Product Delivery)**

Configure the app to send an email with a unique code file or inline code.

### Code Format Specification

- Format: `TS-XXXX-XXXX-XXXX`
- Characters: Uppercase letters (A-Z) and digits (2-9)
- Excluded: O, 0, I, 1, L (to avoid confusion)
- Example: `TS-KH7X-P2MN-Q4WR`

### Code Generation Script

```javascript
// Generate a TaskSheet access code
function generateAccessCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const segment = () => Array.from({ length: 4 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join('');
  return `TS-${segment()}-${segment()}-${segment()}`;
}
```

## Serverless Validation (Option A)

The `api/validate-code.ts` file contains a serverless function for secure code validation.

### Configuration

1. **Storage**: Replace the in-memory `VALID_CODES` object with your database:
   - Vercel KV
   - Redis
   - PostgreSQL
   - Supabase

2. **Rate Limiting**: The function includes basic rate limiting (5 requests/minute per IP)

3. **Single-use Codes**: Uncomment the "Mark as used" section to prevent code sharing

### Example: Using Vercel KV

```typescript
import { kv } from '@vercel/kv';

// Store a code
await kv.set(`code:${code}`, { plan: 'lifetime', used: false });

// Validate a code
const data = await kv.get(`code:${code}`);
if (data && !data.used) {
  await kv.set(`code:${code}`, { ...data, used: true });
  return { valid: true, plan: data.plan };
}
```

## Local Validation (Option B)

If you prefer client-side validation (less secure but simpler):

1. Edit `src/utils/codeValidation.ts`
2. Add hashed codes to `DEMO_CODES_HASHES` array
3. Generate hashes using:
   ```javascript
   const hash = await crypto.subtle.digest('SHA-256',
     new TextEncoder().encode('TS-YOUR-CODE-HERE')
   );
   ```

**Warning**: Client-side validation can be bypassed by determined users.

## Email Template for Customers

```
Subject: Your TaskSheet Access Code

Hi {{ customer.first_name }},

Thank you for purchasing TaskSheet!

Your access code is: {{ code }}

To get started:
1. Go to [YOUR_APP_URL]
2. Enter your access code
3. Start being productive!

Your code format: TS-XXXX-XXXX-XXXX

If you have any issues, reply to this email.

Cheers,
[Your Store Name]
```

## File Structure

```
tasksheet/
├── api/
│   └── validate-code.ts      # Serverless validation function
├── src/
│   ├── components/
│   │   ├── Charts.tsx        # Pie/donut charts
│   │   ├── ExportImport.tsx  # Data management
│   │   ├── StatsCards.tsx    # Metrics display
│   │   ├── TaskRow.tsx       # Individual task row
│   │   ├── TaskTable.tsx     # Main spreadsheet table
│   │   └── UnlockScreen.tsx  # Access code entry
│   ├── hooks/
│   │   ├── useLicense.ts     # License state management
│   │   └── useTasks.ts       # Task state management
│   ├── types/
│   │   └── index.ts          # TypeScript interfaces
│   ├── utils/
│   │   ├── codeValidation.ts # Code validation logic
│   │   └── storage.ts        # localStorage utilities
│   ├── App.tsx               # Main application
│   ├── index.css             # Tailwind + custom styles
│   └── main.tsx              # React entry point
├── .env.example              # Environment variables template
├── package.json
├── README.md
├── tsconfig.json
└── vite.config.ts
```

## Configuration Secrets

Create a `.env` file based on `.env.example`:

```env
# Required for serverless validation
VITE_VALIDATION_API_URL=https://your-domain.vercel.app/api/validate-code

# Optional: Shopify API (if validating against orders)
SHOPIFY_STORE_URL=https://your-store.myshopify.com
SHOPIFY_API_KEY=your_api_key
SHOPIFY_API_SECRET=your_api_secret
```

## License Expiration

The app supports different license plans:
- `demo`: 7-day expiration
- `standard`: 1-year expiration
- `lifetime`: No expiration

Configure in `src/utils/codeValidation.ts` → `createLicenseData()`

## Customization

### Branding

1. Update the logo in `src/App.tsx` and `src/components/UnlockScreen.tsx`
2. Change colors in Tailwind classes (blue-600 → your brand color)
3. Update the app name "TaskSheet" throughout

### Streak Threshold

Default: 70% completion required for streak
Change in `src/utils/storage.ts` → `calculateStreak()` → `threshold` parameter

## Testing

```bash
# Run TypeScript check
npm run tsc

# Build and preview
npm run build && npm run preview
```

## Support

For issues or questions, please open an issue on GitHub.

## License

MIT License - Free to use and modify for your own products.
