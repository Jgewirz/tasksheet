// SendGrid Email Service for TaskSheet
import sgMail from '@sendgrid/mail';

// Initialize SendGrid with API key
const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY || '';
const FROM_EMAIL = process.env.FROM_EMAIL || 'noreply@tasksheet.app';
const FROM_NAME = process.env.FROM_NAME || 'TaskSheet';

if (SENDGRID_API_KEY) {
  sgMail.setApiKey(SENDGRID_API_KEY);
}

export interface EmailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface PurchaseEmailData {
  customerEmail: string;
  customerName: string;
  accessCode: string;
  plan: string;
  appUrl?: string;
}

// Send a generic email
export async function sendEmail(options: EmailOptions): Promise<{ success: boolean; messageId?: string; error?: string }> {
  if (!SENDGRID_API_KEY) {
    console.warn('SendGrid API key not configured - logging email instead');
    console.log('=== EMAIL (NOT SENT - NO API KEY) ===');
    console.log('To:', options.to);
    console.log('Subject:', options.subject);
    console.log('Body:', options.text);
    console.log('=====================================');
    return { success: true, messageId: 'mock-' + Date.now() };
  }

  try {
    const msg = {
      to: options.to,
      from: {
        email: FROM_EMAIL,
        name: FROM_NAME,
      },
      subject: options.subject,
      text: options.text,
      html: options.html,
    };

    const [response] = await sgMail.send(msg);
    return {
      success: true,
      messageId: response.headers['x-message-id'] as string
    };
  } catch (error: any) {
    console.error('SendGrid error:', error?.response?.body || error.message);
    return {
      success: false,
      error: error?.response?.body?.errors?.[0]?.message || error.message
    };
  }
}

// Send purchase confirmation with access code
export async function sendPurchaseConfirmation(data: PurchaseEmailData): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const appUrl = data.appUrl || process.env.APP_URL || 'http://localhost:5173';

  const subject = 'Your TaskSheet Access Code';

  const text = `
Hi ${data.customerName || 'there'},

Thank you for purchasing TaskSheet!

Your access code is: ${data.accessCode}

Plan: ${data.plan.charAt(0).toUpperCase() + data.plan.slice(1)}

To get started:
1. Go to ${appUrl}
2. Enter your access code: ${data.accessCode}
3. Start being productive!

Your code format: TS-XXXX-XXXX-XXXX

If you have any issues, reply to this email.

Cheers,
The TaskSheet Team
`.trim();

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your TaskSheet Access Code</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
    <h1 style="color: white; margin: 0; font-size: 28px;">TaskSheet</h1>
    <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0;">Your Productivity Companion</p>
  </div>

  <div style="background: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; border-top: none;">
    <h2 style="color: #111827; margin-top: 0;">Hi ${data.customerName || 'there'}!</h2>

    <p>Thank you for purchasing TaskSheet! We're excited to have you on board.</p>

    <div style="background: white; border: 2px solid #667eea; border-radius: 8px; padding: 20px; margin: 25px 0; text-align: center;">
      <p style="margin: 0 0 10px 0; color: #6b7280; font-size: 14px;">Your Access Code</p>
      <p style="margin: 0; font-size: 28px; font-weight: bold; color: #667eea; font-family: monospace; letter-spacing: 2px;">
        ${data.accessCode}
      </p>
      <p style="margin: 10px 0 0 0; color: #6b7280; font-size: 12px;">
        Plan: <strong>${data.plan.charAt(0).toUpperCase() + data.plan.slice(1)}</strong>
      </p>
    </div>

    <h3 style="color: #111827;">Getting Started</h3>
    <ol style="color: #4b5563; padding-left: 20px;">
      <li style="margin-bottom: 10px;">Go to <a href="${appUrl}" style="color: #667eea; text-decoration: none; font-weight: 500;">${appUrl}</a></li>
      <li style="margin-bottom: 10px;">Enter your access code</li>
      <li style="margin-bottom: 10px;">Start organizing your tasks!</li>
    </ol>

    <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
      <p style="color: #6b7280; font-size: 14px; margin: 0;">
        Need help? Just reply to this email and we'll get back to you.
      </p>
    </div>
  </div>

  <div style="background: #111827; padding: 20px; border-radius: 0 0 10px 10px; text-align: center;">
    <p style="color: #9ca3af; font-size: 12px; margin: 0;">
      &copy; ${new Date().getFullYear()} TaskSheet. All rights reserved.
    </p>
  </div>
</body>
</html>
`.trim();

  return sendEmail({
    to: data.customerEmail,
    subject,
    text,
    html,
  });
}
