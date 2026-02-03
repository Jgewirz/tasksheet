// TaskSheet API Server with Database & Shopify Integration
// Run with: node server.js

import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import sgMail from '@sendgrid/mail';
import { config } from 'dotenv';
import db from './db/index.js';

// Load environment variables
config();

const app = express();
const PORT = process.env.API_PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({
  verify: (req, res, buf) => {
    // Store raw body for Shopify webhook verification
    req.rawBody = buf;
  }
}));

// Initialize SendGrid
const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY || '';
const FROM_EMAIL = process.env.FROM_EMAIL || 'noreply@tasksheet.app';
const FROM_NAME = process.env.FROM_NAME || 'TaskSheet';
const APP_URL = process.env.APP_URL || 'http://localhost:5173';

if (SENDGRID_API_KEY) {
  sgMail.setApiKey(SENDGRID_API_KEY);
  console.log('SendGrid configured');
} else {
  console.log('SendGrid NOT configured - emails will be logged to console');
}

// Rate limiting (in-memory, use Redis in production)
const rateLimitMap = new Map();
function checkRateLimit(ip, limit = 5, windowMs = 60000) {
  const now = Date.now();
  const record = rateLimitMap.get(ip);
  if (!record || now > record.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (record.count >= limit) return false;
  record.count++;
  return true;
}

// ===== EMAIL FUNCTIONS =====

async function sendPurchaseEmail(data) {
  const { email, name, code, plan } = data;
  const subject = 'Your TaskSheet Access Code';

  const text = `
Hi ${name || 'there'},

Thank you for purchasing TaskSheet!

Your access code is: ${code}

Plan: ${plan.charAt(0).toUpperCase() + plan.slice(1)}

To get started:
1. Go to ${APP_URL}
2. Enter your access code: ${code}
3. Start being productive!

Cheers,
The TaskSheet Team
`.trim();

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
    <h1 style="color: white; margin: 0; font-size: 28px;">TaskSheet</h1>
    <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0;">Your Productivity Companion</p>
  </div>
  <div style="background: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; border-top: none;">
    <h2 style="color: #111827; margin-top: 0;">Hi ${name || 'there'}!</h2>
    <p>Thank you for purchasing TaskSheet!</p>
    <div style="background: white; border: 2px solid #667eea; border-radius: 8px; padding: 20px; margin: 25px 0; text-align: center;">
      <p style="margin: 0 0 10px 0; color: #6b7280; font-size: 14px;">Your Access Code</p>
      <p style="margin: 0; font-size: 28px; font-weight: bold; color: #667eea; font-family: monospace; letter-spacing: 2px;">${code}</p>
      <p style="margin: 10px 0 0 0; color: #6b7280; font-size: 12px;">Plan: <strong>${plan.charAt(0).toUpperCase() + plan.slice(1)}</strong></p>
    </div>
    <h3 style="color: #111827;">Getting Started</h3>
    <ol style="color: #4b5563; padding-left: 20px;">
      <li style="margin-bottom: 10px;">Go to <a href="${APP_URL}" style="color: #667eea;">${APP_URL}</a></li>
      <li style="margin-bottom: 10px;">Enter your access code</li>
      <li>Start organizing your tasks!</li>
    </ol>
  </div>
  <div style="background: #111827; padding: 20px; border-radius: 0 0 10px 10px; text-align: center;">
    <p style="color: #9ca3af; font-size: 12px; margin: 0;">&copy; ${new Date().getFullYear()} TaskSheet</p>
  </div>
</body>
</html>
`.trim();

  if (!SENDGRID_API_KEY) {
    console.log('\n========== EMAIL (LOGGED - NO SENDGRID KEY) ==========');
    console.log('To:', email);
    console.log('Subject:', subject);
    console.log('Code:', code);
    console.log('Plan:', plan);
    console.log('=======================================================\n');
    return { success: true, messageId: 'mock-' + Date.now() };
  }

  try {
    const [response] = await sgMail.send({
      to: email,
      from: { email: FROM_EMAIL, name: FROM_NAME },
      subject,
      text,
      html,
    });
    return { success: true, messageId: response.headers['x-message-id'] };
  } catch (error) {
    console.error('SendGrid error:', error?.response?.body || error.message);
    return { success: false, error: error?.response?.body?.errors?.[0]?.message || error.message };
  }
}

// ===== SHOPIFY WEBHOOK VERIFICATION =====

function verifyShopifyWebhook(req) {
  const hmacHeader = req.headers['x-shopify-hmac-sha256'];
  const secret = process.env.SHOPIFY_CLIENT_SECRET;

  if (!hmacHeader || !secret) return false;

  const hash = crypto
    .createHmac('sha256', secret)
    .update(req.rawBody)
    .digest('base64');

  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(hmacHeader));
}

// ===== API ROUTES =====

// Health check
app.get('/api/health', async (req, res) => {
  const dbConnected = await db.testConnection();
  res.json({
    status: 'ok',
    database: dbConnected ? 'connected' : 'disconnected',
    sendgrid: !!SENDGRID_API_KEY,
    shopify: !!process.env.SHOPIFY_CLIENT_ID,
    timestamp: new Date().toISOString()
  });
});

// Initialize database schema
app.post('/api/init-db', async (req, res) => {
  try {
    await db.initializeSchema();
    res.json({ success: true, message: 'Database schema initialized' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Send code via email (manual trigger for testing)
app.post('/api/send-code', async (req, res) => {
  const { email, name, plan = 'lifetime' } = req.body;

  if (!email || !email.includes('@')) {
    return res.status(400).json({ success: false, error: 'Valid email required' });
  }

  try {
    // Create code in database
    const codeRecord = await db.createAccessCode({
      email,
      customerName: name,
      plan
    });

    // Send email
    const emailResult = await sendPurchaseEmail({
      email,
      name,
      code: codeRecord.code,
      plan
    });

    // Log email
    await db.logEmail({
      codeId: codeRecord.id,
      email,
      subject: 'Your TaskSheet Access Code',
      status: emailResult.success ? 'sent' : 'failed',
      messageId: emailResult.messageId,
      error: emailResult.error
    });

    console.log(`[SEND-CODE] Generated ${codeRecord.code} for ${email} (${plan})`);

    res.json({
      success: true,
      code: codeRecord.code,
      messageId: emailResult.messageId
    });
  } catch (error) {
    console.error('Send code error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Validate code
app.post('/api/validate-code', async (req, res) => {
  const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';

  if (!checkRateLimit(ip)) {
    return res.status(429).json({ valid: false, message: 'Too many attempts. Please try again later.' });
  }

  const { code } = req.body;

  // Check format
  const codePattern = /^TS-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
  const normalizedCode = code?.toUpperCase().trim();

  if (!normalizedCode || !codePattern.test(normalizedCode)) {
    return res.json({ valid: false, message: 'Invalid code format' });
  }

  try {
    const result = await db.validateAccessCode(normalizedCode);
    res.json(result);
  } catch (error) {
    console.error('Validation error:', error);
    res.status(500).json({ valid: false, message: 'Server error' });
  }
});

// List codes (admin endpoint)
app.get('/api/codes', async (req, res) => {
  try {
    const codes = await db.listCodes();
    res.json({
      codes: codes.map(c => ({
        code: c.code,
        plan: c.plan,
        email: c.email,
        used: c.used,
        createdAt: c.created_at
      })),
      count: codes.length
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Resend code to email
app.post('/api/resend-code', async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ success: false, error: 'Email required' });
  }

  try {
    const codeRecord = await db.getCodeByEmail(email);
    if (!codeRecord) {
      return res.status(404).json({ success: false, error: 'No code found for this email' });
    }

    const emailResult = await sendPurchaseEmail({
      email,
      name: codeRecord.customer_name,
      code: codeRecord.code,
      plan: codeRecord.plan
    });

    await db.logEmail({
      codeId: codeRecord.id,
      email,
      subject: 'Your TaskSheet Access Code (Resent)',
      status: emailResult.success ? 'sent' : 'failed',
      messageId: emailResult.messageId,
      error: emailResult.error
    });

    res.json({ success: true, messageId: emailResult.messageId });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== SHOPIFY WEBHOOKS =====

// Shopify order paid webhook
app.post('/api/webhooks/shopify/orders/paid', async (req, res) => {
  // Verify webhook signature
  if (process.env.SHOPIFY_CLIENT_SECRET && !verifyShopifyWebhook(req)) {
    console.error('Invalid Shopify webhook signature');
    return res.status(401).json({ error: 'Invalid signature' });
  }

  const webhookId = req.headers['x-shopify-webhook-id'];
  const topic = req.headers['x-shopify-topic'];
  const shop = req.headers['x-shopify-shop-domain'];

  // Idempotency check
  if (webhookId && await db.isWebhookProcessed(webhookId)) {
    console.log(`[SHOPIFY] Webhook ${webhookId} already processed`);
    return res.json({ success: true, message: 'Already processed' });
  }

  try {
    const order = req.body;

    // Record webhook for idempotency
    if (webhookId) {
      await db.recordWebhook({
        webhookId,
        topic,
        shop,
        payload: order
      });
    }

    // Check if we already have a code for this order
    const existingCode = await db.getCodeByShopifyOrder(order.id?.toString());
    if (existingCode) {
      console.log(`[SHOPIFY] Order ${order.id} already has code ${existingCode.code}`);
      if (webhookId) await db.markWebhookProcessed(webhookId);
      return res.json({ success: true, code: existingCode.code });
    }

    // Extract customer info
    const customer = order.customer || {};
    const email = order.email || customer.email;
    const name = customer.first_name || '';

    if (!email) {
      console.error('[SHOPIFY] No email in order:', order.id);
      return res.status(400).json({ error: 'No customer email' });
    }

    // Determine plan from order (you can customize this based on product)
    let plan = 'lifetime';
    // Example: Check line items for specific products
    // if (order.line_items?.some(item => item.sku === 'DEMO')) plan = 'demo';

    // Create access code
    const codeRecord = await db.createAccessCode({
      email,
      customerName: name,
      plan,
      shopifyOrderId: order.id?.toString(),
      shopifyCustomerId: customer.id?.toString()
    });

    console.log(`[SHOPIFY] Created code ${codeRecord.code} for order ${order.id}`);

    // Send email
    const emailResult = await sendPurchaseEmail({
      email,
      name,
      code: codeRecord.code,
      plan
    });

    await db.logEmail({
      codeId: codeRecord.id,
      email,
      subject: 'Your TaskSheet Access Code',
      status: emailResult.success ? 'sent' : 'failed',
      messageId: emailResult.messageId,
      error: emailResult.error
    });

    // Mark webhook as processed
    if (webhookId) await db.markWebhookProcessed(webhookId);

    res.json({
      success: true,
      code: codeRecord.code,
      orderId: order.id
    });

  } catch (error) {
    console.error('[SHOPIFY] Webhook error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Shopify webhook verification endpoint (for registering webhooks)
app.get('/api/webhooks/shopify', (req, res) => {
  res.json({
    status: 'ready',
    endpoints: [
      'POST /api/webhooks/shopify/orders/paid'
    ]
  });
});

// ===== SERVER STARTUP =====

async function startServer() {
  // Test database connection
  const dbConnected = await db.testConnection();
  if (!dbConnected) {
    console.error('Failed to connect to database. Check your DATABASE_URL.');
    process.exit(1);
  }

  // Initialize schema
  try {
    await db.initializeSchema();
  } catch (error) {
    console.error('Failed to initialize schema:', error.message);
  }

  app.listen(PORT, () => {
    console.log(`\n========================================`);
    console.log(`TaskSheet API Server running on port ${PORT}`);
    console.log(`========================================`);
    console.log(`\nEndpoints:`);
    console.log(`  GET  http://localhost:${PORT}/api/health`);
    console.log(`  POST http://localhost:${PORT}/api/send-code`);
    console.log(`  POST http://localhost:${PORT}/api/validate-code`);
    console.log(`  POST http://localhost:${PORT}/api/resend-code`);
    console.log(`  GET  http://localhost:${PORT}/api/codes`);
    console.log(`\nShopify Webhooks:`);
    console.log(`  POST http://localhost:${PORT}/api/webhooks/shopify/orders/paid`);
    console.log(`\nDatabase: Connected`);
    console.log(`SendGrid: ${SENDGRID_API_KEY ? 'Configured' : 'NOT configured (emails logged)'}`);
    console.log(`Shopify: ${process.env.SHOPIFY_CLIENT_ID ? 'Configured' : 'NOT configured'}\n`);
  });
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down...');
  await db.closePool();
  process.exit(0);
});

startServer();
