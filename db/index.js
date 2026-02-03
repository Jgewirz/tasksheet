// Database module for TaskSheet
// Uses Neon PostgreSQL

import pg from 'pg';
import { config } from 'dotenv';

config();

const { Pool } = pg;

// Create connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

// Test connection
export async function testConnection() {
  try {
    const client = await pool.connect();
    const result = await client.query('SELECT NOW()');
    client.release();
    console.log('Database connected:', result.rows[0].now);
    return true;
  } catch (error) {
    console.error('Database connection error:', error.message);
    return false;
  }
}

// Initialize database schema
export async function initializeSchema() {
  const client = await pool.connect();
  try {
    await client.query(`
      -- Access codes table
      CREATE TABLE IF NOT EXISTS access_codes (
        id SERIAL PRIMARY KEY,
        code VARCHAR(20) UNIQUE NOT NULL,
        plan VARCHAR(50) NOT NULL DEFAULT 'lifetime',
        email VARCHAR(255),
        customer_name VARCHAR(255),
        shopify_order_id VARCHAR(100),
        shopify_customer_id VARCHAR(100),
        used BOOLEAN DEFAULT FALSE,
        used_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        expires_at TIMESTAMP,
        metadata JSONB DEFAULT '{}'
      );

      -- Index for fast code lookups
      CREATE INDEX IF NOT EXISTS idx_access_codes_code ON access_codes(code);
      CREATE INDEX IF NOT EXISTS idx_access_codes_email ON access_codes(email);
      CREATE INDEX IF NOT EXISTS idx_access_codes_shopify_order ON access_codes(shopify_order_id);

      -- Email logs table
      CREATE TABLE IF NOT EXISTS email_logs (
        id SERIAL PRIMARY KEY,
        code_id INTEGER REFERENCES access_codes(id),
        email VARCHAR(255) NOT NULL,
        subject VARCHAR(500),
        status VARCHAR(50) NOT NULL,
        message_id VARCHAR(255),
        error TEXT,
        sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Shopify webhooks table (for idempotency)
      CREATE TABLE IF NOT EXISTS shopify_webhooks (
        id SERIAL PRIMARY KEY,
        webhook_id VARCHAR(100) UNIQUE NOT NULL,
        topic VARCHAR(100) NOT NULL,
        shop VARCHAR(255) NOT NULL,
        processed BOOLEAN DEFAULT FALSE,
        payload JSONB,
        processed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_shopify_webhooks_id ON shopify_webhooks(webhook_id);
    `);
    console.log('Database schema initialized');
    return true;
  } catch (error) {
    console.error('Schema initialization error:', error.message);
    throw error;
  } finally {
    client.release();
  }
}

// ===== ACCESS CODES =====

// Generate a unique code
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function generateCode() {
  const segment = () => {
    let result = '';
    for (let i = 0; i < 4; i++) {
      result += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    return result;
  };
  return `TS-${segment()}-${segment()}-${segment()}`;
}

// Create a new access code
export async function createAccessCode(data) {
  const { email, customerName, plan = 'lifetime', shopifyOrderId, shopifyCustomerId, expiresAt } = data;

  // Generate unique code
  let code;
  let attempts = 0;
  while (attempts < 10) {
    code = generateCode();
    try {
      const result = await pool.query(
        `INSERT INTO access_codes (code, plan, email, customer_name, shopify_order_id, shopify_customer_id, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [code, plan, email, customerName, shopifyOrderId, shopifyCustomerId, expiresAt]
      );
      return result.rows[0];
    } catch (error) {
      if (error.code === '23505') { // Unique violation
        attempts++;
        continue;
      }
      throw error;
    }
  }
  throw new Error('Failed to generate unique code after 10 attempts');
}

// Validate an access code
export async function validateAccessCode(code) {
  const normalizedCode = code.toUpperCase().trim();

  const result = await pool.query(
    `SELECT * FROM access_codes WHERE code = $1`,
    [normalizedCode]
  );

  if (result.rows.length === 0) {
    return { valid: false, message: 'Invalid access code' };
  }

  const codeData = result.rows[0];

  // Check if already used (for single-use codes)
  // Uncomment if you want single-use codes:
  // if (codeData.used) {
  //   return { valid: false, message: 'This code has already been used' };
  // }

  // Check expiration
  if (codeData.expires_at && new Date(codeData.expires_at) < new Date()) {
    return { valid: false, message: 'This code has expired' };
  }

  return {
    valid: true,
    plan: codeData.plan,
    email: codeData.email,
    customerName: codeData.customer_name
  };
}

// Mark code as used
export async function markCodeUsed(code) {
  const normalizedCode = code.toUpperCase().trim();
  await pool.query(
    `UPDATE access_codes SET used = TRUE, used_at = CURRENT_TIMESTAMP WHERE code = $1`,
    [normalizedCode]
  );
}

// Get code by email
export async function getCodeByEmail(email) {
  const result = await pool.query(
    `SELECT * FROM access_codes WHERE email = $1 ORDER BY created_at DESC LIMIT 1`,
    [email]
  );
  return result.rows[0] || null;
}

// Get code by Shopify order ID
export async function getCodeByShopifyOrder(orderId) {
  const result = await pool.query(
    `SELECT * FROM access_codes WHERE shopify_order_id = $1`,
    [orderId]
  );
  return result.rows[0] || null;
}

// List all codes (for admin)
export async function listCodes(limit = 100, offset = 0) {
  const result = await pool.query(
    `SELECT * FROM access_codes ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  return result.rows;
}

// ===== EMAIL LOGS =====

export async function logEmail(data) {
  const { codeId, email, subject, status, messageId, error } = data;
  await pool.query(
    `INSERT INTO email_logs (code_id, email, subject, status, message_id, error)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [codeId, email, subject, status, messageId, error]
  );
}

// ===== SHOPIFY WEBHOOKS =====

// Check if webhook already processed (idempotency)
export async function isWebhookProcessed(webhookId) {
  const result = await pool.query(
    `SELECT processed FROM shopify_webhooks WHERE webhook_id = $1`,
    [webhookId]
  );
  return result.rows.length > 0 && result.rows[0].processed;
}

// Record webhook
export async function recordWebhook(data) {
  const { webhookId, topic, shop, payload, processed = false } = data;
  await pool.query(
    `INSERT INTO shopify_webhooks (webhook_id, topic, shop, payload, processed, processed_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (webhook_id) DO UPDATE SET processed = $5, processed_at = $6`,
    [webhookId, topic, shop, JSON.stringify(payload), processed, processed ? new Date() : null]
  );
}

// Mark webhook as processed
export async function markWebhookProcessed(webhookId) {
  await pool.query(
    `UPDATE shopify_webhooks SET processed = TRUE, processed_at = CURRENT_TIMESTAMP WHERE webhook_id = $1`,
    [webhookId]
  );
}

// Close pool (for graceful shutdown)
export async function closePool() {
  await pool.end();
}

export default {
  testConnection,
  initializeSchema,
  generateCode,
  createAccessCode,
  validateAccessCode,
  markCodeUsed,
  getCodeByEmail,
  getCodeByShopifyOrder,
  listCodes,
  logEmail,
  isWebhookProcessed,
  recordWebhook,
  markWebhookProcessed,
  closePool
};
