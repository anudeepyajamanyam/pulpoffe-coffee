import { createHmac } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import nodemailer from 'nodemailer';

function hasEmailConfiguration({ secret, publicOrigin, apiKey, from, preview, smtpUser, smtpPassword }) {
  const smtpSelected = Boolean(smtpUser || smtpPassword);
  return secret && publicOrigin && (preview || (smtpSelected ? smtpUser && smtpPassword : apiKey && from));
}

function createDelivery(db, { dataDir, secret, publicOrigin, apiKey, from, preview, smtpUser, smtpPassword }) {
  const trackingPage = new URL('/order-status.html', publicOrigin);
  const smtp = !preview && smtpUser && smtpPassword ? nodemailer.createTransport({
    host: 'smtp.hostinger.com',
    port: 465,
    secure: true,
    auth: { user: smtpUser, pass: smtpPassword },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    disableFileAccess: true,
    disableUrlAccess: true
  }) : null;
  const claim = db.prepare(`
    UPDATE order_confirmation_email
    SET attempts = attempts + 1, next_attempt_at = ?
    WHERE order_id = (
      SELECT e.order_id FROM order_confirmation_email e JOIN orders o ON o.id = e.order_id
      WHERE e.sent_at IS NULL AND e.next_attempt_at <= ? AND e.attempts < 8 AND o.status = 'paid'
        AND (? = 1 OR o.rzp_order_id NOT LIKE 'order_demo_%')
      ORDER BY e.next_attempt_at LIMIT 1
    )
    RETURNING order_id, attempts
  `);
  const findOrder = db.prepare('SELECT customer_email, total_paise FROM orders WHERE id = ?');
  const retry = db.prepare('UPDATE order_confirmation_email SET next_attempt_at = ? WHERE order_id = ?');
  const markSent = db.prepare('UPDATE order_confirmation_email SET sent_at = ? WHERE order_id = ?');

  return async function deliver() {
    const now = Date.now();
    const job = claim.get(now + 120_000, now, Number(preview));
    if (!job) return null;

    try {
      const order = findOrder.get(job.order_id);
      const token = createHmac('sha256', secret).update(`pulpoffe/order/tracking/${job.order_id}`).digest('hex');
      const trackingUrl = new URL(trackingPage);
      trackingUrl.searchParams.set('orderId', job.order_id);
      trackingUrl.hash = token;
      const total = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(order.total_paise / 100);
      const message = {
        from: smtp ? { name: 'Pulpoffe Coffee', address: smtpUser } : from || 'Pulpoffe Coffee <orders@example.test>',
        to: [order.customer_email],
        subject: `Pulpoffe order ${job.order_id} confirmed`,
        text: `We received your payment of ${total} for order ${job.order_id}.\n\nTrack your order\n${trackingUrl.href}`
      };

      if (preview) {
        const directory = join(dataDir, 'order-email-previews');
        mkdirSync(directory, { recursive: true });
        writeFileSync(join(directory, `${job.order_id}.json`), JSON.stringify(message, null, 2), { mode: 0o600 });
      } else if (smtp) {
        await smtp.sendMail({
          ...message,
          to: { address: order.customer_email },
          messageId: `<order-confirmation.${job.order_id}@${smtpUser.split('@').at(-1)}>`
        });
      } else {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': `order-confirmation/${job.order_id}`
          },
          body: JSON.stringify(message),
          signal: AbortSignal.timeout(15_000)
        });
        if (!response.ok) throw new Error(`Email provider returned HTTP ${response.status}`);
      }
      markSent.run(new Date().toISOString(), job.order_id);
      return 'delivered';
    } catch (error) {
      retry.run(Date.now() + Math.min(30_000 * 2 ** (job.attempts - 1), 1_800_000), job.order_id);
      console.error(`Order confirmation email attempt ${job.attempts} failed for ${job.order_id}`,
        smtp ? error.responseCode || error.code || 'SMTP error' : error.message);
      return 'failed';
    }
  };
}

export function startOrderEmailDelivery(db, config) {
  if (!hasEmailConfiguration(config)) return;

  const deliver = createDelivery(db, config);
  let running = false;
  async function deliverNext() {
    if (running) return;
    running = true;
    try {
      await deliver();
    } catch (error) {
      console.error('Order confirmation email queue failed', error.message);
    } finally {
      running = false;
    }
  }

  void deliverNext();
  setInterval(deliverNext, 2_000).unref();
}

export async function drainOrderEmailQueue(db, config) {
  if (!hasEmailConfiguration(config)) {
    throw new Error('Set PUBLIC_SITE_ORIGIN and either ORDER_SMTP_USER with ORDER_SMTP_PASSWORD, or ORDER_EMAIL_FROM with RESEND_API_KEY.');
  }

  const deliver = createDelivery(db, config);
  const summary = { delivered: 0, failed: 0 };
  for (let processed = 0; processed < 20; processed++) {
    if (processed > 0) await pause(500);
    const result = await deliver();
    if (!result) break;
    summary[result]++;
  }
  return summary;
}
