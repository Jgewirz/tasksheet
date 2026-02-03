// Serverless function for code validation (Vercel/Netlify compatible)
// Deploy this to your serverless platform

// In production, use a proper database or KV store
// This example uses an in-memory store for demonstration
// REPLACE with your actual storage solution (Vercel KV, Redis, PostgreSQL, etc.)

// Rate limiting map (in production, use Redis or similar)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

// Valid codes storage (in production, use a database)
// These codes should be generated when a Shopify order is placed
// Format: TS-XXXX-XXXX-XXXX (uppercase letters + digits, no ambiguous chars)
const VALID_CODES: Record<string, { plan: string; used: boolean }> = {
  // Demo codes for testing - REMOVE IN PRODUCTION
  'TS-DEMO-TEST-2024': { plan: 'demo', used: false },
  'TS-TEST-CODE-1234': { plan: 'lifetime', used: false },
};

// Rate limit configuration
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 5;

interface RequestBody {
  code: string;
}

interface ValidationResponse {
  valid: boolean;
  plan?: string;
  message?: string;
}

// Check rate limit
function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const limit = rateLimitMap.get(ip);

  if (!limit || now > limit.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW });
    return true;
  }

  if (limit.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }

  limit.count++;
  return true;
}

// Validate code format
function isValidFormat(code: string): boolean {
  return /^TS-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(code);
}

// Main handler - compatible with Vercel Edge Functions
export default async function handler(request: Request): Promise<Response> {
  // Only allow POST
  if (request.method !== 'POST') {
    return new Response(
      JSON.stringify({ valid: false, message: 'Method not allowed' }),
      { status: 405, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Get client IP for rate limiting
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] ||
             request.headers.get('x-real-ip') ||
             'unknown';

  // Check rate limit
  if (!checkRateLimit(ip)) {
    return new Response(
      JSON.stringify({ valid: false, message: 'Too many attempts. Please try again later.' }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body: RequestBody = await request.json();
    const code = body.code?.toUpperCase().trim();

    // Validate format
    if (!code || !isValidFormat(code)) {
      return new Response(
        JSON.stringify({ valid: false, message: 'Invalid code format' } as ValidationResponse),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Check if code exists and is valid
    const codeData = VALID_CODES[code];

    if (!codeData) {
      // Don't reveal if code doesn't exist vs already used
      return new Response(
        JSON.stringify({ valid: false, message: 'Invalid access code' } as ValidationResponse),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // For single-use codes, check if already used
    // Uncomment this for single-use codes:
    // if (codeData.used) {
    //   return new Response(
    //     JSON.stringify({ valid: false, message: 'This code has already been used' } as ValidationResponse),
    //     { status: 200, headers: { 'Content-Type': 'application/json' } }
    //   );
    // }

    // Mark as used (for single-use codes)
    // codeData.used = true;

    // Success!
    const response: ValidationResponse = {
      valid: true,
      plan: codeData.plan,
    };

    return new Response(
      JSON.stringify(response),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Validation error:', error);
    return new Response(
      JSON.stringify({ valid: false, message: 'Server error. Please try again.' } as ValidationResponse),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// Vercel Edge Function config
export const config = {
  runtime: 'edge',
};
