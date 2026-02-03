// API endpoint to generate code and send via email
// POST /api/send-code
// Body: { email: string, name?: string, plan?: string }

import { sendPurchaseConfirmation } from './lib/email';

// Code generation (same as codeValidation.ts)
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function generateAccessCode(): string {
  const segment = () => {
    let result = '';
    for (let i = 0; i < 4; i++) {
      result += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    return result;
  };
  return `TS-${segment()}-${segment()}-${segment()}`;
}

// In-memory code store (in production, use database)
// This syncs with validate-code.ts
const generatedCodes: Map<string, { plan: string; email: string; createdAt: number }> = new Map();

// Export for validate-code.ts to use
export function isGeneratedCode(code: string): { valid: boolean; plan?: string } {
  const data = generatedCodes.get(code);
  if (data) {
    return { valid: true, plan: data.plan };
  }
  return { valid: false };
}

// Clean up old codes (older than 30 days)
function cleanupOldCodes() {
  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  for (const [code, data] of generatedCodes.entries()) {
    if (data.createdAt < thirtyDaysAgo) {
      generatedCodes.delete(code);
    }
  }
}

interface RequestBody {
  email: string;
  name?: string;
  plan?: string;
}

interface SendCodeResponse {
  success: boolean;
  code?: string;
  messageId?: string;
  error?: string;
}

export default async function handler(request: Request): Promise<Response> {
  // Only allow POST
  if (request.method !== 'POST') {
    return new Response(
      JSON.stringify({ success: false, error: 'Method not allowed' }),
      { status: 405, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body: RequestBody = await request.json();
    const { email, name, plan = 'lifetime' } = body;

    // Validate email
    if (!email || !email.includes('@')) {
      return new Response(
        JSON.stringify({ success: false, error: 'Valid email required' } as SendCodeResponse),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Generate unique code
    let code: string;
    do {
      code = generateAccessCode();
    } while (generatedCodes.has(code));

    // Store the generated code
    generatedCodes.set(code, {
      plan,
      email,
      createdAt: Date.now()
    });

    // Cleanup old codes periodically
    if (Math.random() < 0.1) {
      cleanupOldCodes();
    }

    // Send email
    const emailResult = await sendPurchaseConfirmation({
      customerEmail: email,
      customerName: name || '',
      accessCode: code,
      plan,
    });

    if (!emailResult.success) {
      // Remove code if email failed
      generatedCodes.delete(code);
      return new Response(
        JSON.stringify({
          success: false,
          error: emailResult.error || 'Failed to send email'
        } as SendCodeResponse),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const response: SendCodeResponse = {
      success: true,
      code, // Return code for testing purposes (remove in production)
      messageId: emailResult.messageId,
    };

    console.log(`[SEND-CODE] Generated ${code} for ${email} (${plan})`);

    return new Response(
      JSON.stringify(response),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Send code error:', error);
    return new Response(
      JSON.stringify({ success: false, error: 'Server error' } as SendCodeResponse),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// Vercel Edge Function config
export const config = {
  runtime: 'edge',
};
