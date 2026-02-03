// Access code validation utilities

import type { ValidationResponse, LicenseData } from '../types';

// API endpoint for serverless validation (Option A)
// Configure this to your deployed endpoint
const VALIDATION_API_URL = import.meta.env.VITE_VALIDATION_API_URL || '/api/validate-code';

// Code format: TS-XXXX-XXXX-XXXX (uppercase letters + digits, no ambiguous chars)
const CODE_PATTERN = /^TS-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;

// Characters for code generation (excluding ambiguous: 0, O, 1, I, L)
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// Validate code format
export function isValidCodeFormat(code: string): boolean {
  return CODE_PATTERN.test(code.toUpperCase().trim());
}

// Generate a random access code
export function generateAccessCode(): string {
  const segment = () => {
    let result = '';
    for (let i = 0; i < 4; i++) {
      result += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    return result;
  };
  return `TS-${segment()}-${segment()}-${segment()}`;
}

// Hash a code (simple hash for Option B - NOT secure, just obfuscation)
export async function hashCode(code: string): Promise<string> {
  const normalized = code.toUpperCase().trim();
  const encoder = new TextEncoder();
  const data = encoder.encode(normalized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Option A: Validate code via serverless API
export async function validateCodeRemote(code: string): Promise<ValidationResponse> {
  if (!isValidCodeFormat(code)) {
    return { valid: false, message: 'Invalid code format' };
  }

  try {
    const response = await fetch(VALIDATION_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ code: code.toUpperCase().trim() }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return { valid: false, message: 'Too many attempts. Please try again later.' };
      }
      throw new Error(`HTTP ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Validation API error:', error);
    // Fall back to local validation if API unavailable
    return validateCodeLocal(code);
  }
}

// Option B: Local validation (soft gating - NOT secure, can be bypassed)
// This is a fallback when no API is configured or API is unreachable
// WARNING: This list is visible in client code - determined users can bypass
const DEMO_CODES_HASHES: string[] = [
  // These are SHA-256 hashes of demo codes
  // Add your hashed codes here during development
  // Example: hash of 'TS-DEMO-CODE-2024'
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', // empty string hash (placeholder)
];

export async function validateCodeLocal(code: string): Promise<ValidationResponse> {
  if (!isValidCodeFormat(code)) {
    return { valid: false, message: 'Invalid code format' };
  }

  const codeHash = await hashCode(code);

  // Check against demo codes (for development/testing)
  if (DEMO_CODES_HASHES.includes(codeHash)) {
    return { valid: true, plan: 'demo' };
  }

  // For development: accept any properly formatted code
  // REMOVE THIS IN PRODUCTION
  if (import.meta.env.DEV) {
    console.warn('DEV MODE: Accepting any valid format code');
    return { valid: true, plan: 'dev' };
  }

  return { valid: false, message: 'Invalid access code' };
}

// Main validation function - tries API first, falls back to local
export async function validateCode(code: string): Promise<ValidationResponse> {
  // Always validate format first
  if (!isValidCodeFormat(code)) {
    return { valid: false, message: 'Invalid code format. Expected: TS-XXXX-XXXX-XXXX' };
  }

  // Try remote validation first (Option A)
  try {
    return await validateCodeRemote(code);
  } catch {
    // Fall back to local validation (Option B)
    return await validateCodeLocal(code);
  }
}

// Create license data from successful validation
export function createLicenseData(plan: string): LicenseData {
  const now = new Date();
  let expiresAt: string | null = null;

  // Set expiration based on plan
  if (plan === 'demo') {
    // Demo expires in 7 days
    const expires = new Date(now);
    expires.setDate(expires.getDate() + 7);
    expiresAt = expires.toISOString();
  } else if (plan !== 'lifetime') {
    // Default: 1 year expiration
    const expires = new Date(now);
    expires.setFullYear(expires.getFullYear() + 1);
    expiresAt = expires.toISOString();
  }
  // lifetime plan has no expiration (null)

  return {
    token: crypto.randomUUID(),
    validatedAt: now.toISOString(),
    plan,
    expiresAt,
  };
}
