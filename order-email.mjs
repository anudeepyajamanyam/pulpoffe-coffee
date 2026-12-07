import { createHmac } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import nodemailer from 'nodemailer';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

export function renderOrderConfirmation({ order, items, trackingUrl }) {
  const money = (paise) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(paise / 100);
  const name = order.customer_name || 'there';
  const itemText = items.map((item) => `${item.product_name}${item.pack_size ? ` (${item.pack_size})` : ''} × ${item.qty} — ${money(item.line_total_paise)}`).join('\n');
  const rows = items.map((item) => `<tr><td style="padding:12px 0;border-bottom:1px solid #eee8de;color:#30251c;font-size:14px;line-height:1.5"><strong>${escapeHtml(item.product_name)}</strong><br><span style="color:#776b5d">${escapeHtml(item.pack_size)} · Qty ${escapeHtml(item.qty)}</span></td><td align="right" style="padding:12px 0;border-bottom:1px solid #eee8de;color:#30251c;font-size:14px;white-space:nowrap">${escapeHtml(money(item.line_total_paise))}</td></tr>`).join('');
  const text = `Hi ${name},\n\nYour order is confirmed. Thank you for choosing Pulpoffe Coffee.\n\nOrder: ${order.id}\n${itemText ? `\n${itemText}\n` : ''}\nTotal paid: ${money(order.total_paise)}\n\nTrack your order:\n${trackingUrl}\n\nKeep this link private: anyone with it can view your order status.\n\nPulpoffe Coffee`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Order confirmed</title></head><body style="margin:0;padding:0;background:#f5f2ed;font-family:Arial,Helvetica,sans-serif;color:#30251c"><div style="display:none;font-size:1px;color:#f5f2ed;max-height:0;overflow:hidden">Your Pulpoffe order is confirmed. Track its journey here.</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f2ed"><tr><td align="center" style="padding:28px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e8e1d8;border-radius:14px;overflow:hidden"><tr><td style="padding:24px 28px;background:#302016;color:#ffffff"><div style="font-size:22px;font-weight:bold;letter-spacing:3px">PULPOFFE</div><div style="font-size:10px;letter-spacing:2px;color:#d8b77c;margin-top:6px">SINGLE ESTATE COFFEE</div></td></tr><tr><td style="padding:28px;background:#0b4008;color:#ffffff"><div style="font-size:11px;letter-spacing:2px;color:#e4c791;font-weight:bold">ORDER CONFIRMED</div><h1 style="font-family:Georgia,serif;font-size:30px;line-height:1.2;margin:12px 0;color:#ffffff">Your coffee journey begins.</h1><p style="margin:0;color:#e3eee0;font-size:15px;line-height:1.6">Hi ${escapeHtml(name)}, thank you for choosing Pulpoffe. We’ve received your payment and your order is confirmed.</p></td></tr><tr><td style="padding:28px"><p style="margin:0 0 8px;color:#776b5d;font-size:12px;text-transform:uppercase;letter-spacing:1px">Order number</p><p style="margin:0 0 24px;font-size:16px;font-weight:bold;word-break:break-all">${escapeHtml(order.id)}</p><h2 style="font-family:Georgia,serif;font-size:21px;margin:0 0 8px">Your order</h2><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${rows}<tr><td style="padding:18px 0;font-weight:bold;font-size:15px">Total paid</td><td align="right" style="padding:18px 0;font-weight:bold;color:#805b24;font-size:17px">${escapeHtml(money(order.total_paise))}</td></tr></table><p style="margin:8px 0 22px;color:#66594c;font-size:14px;line-height:1.6">Follow your order’s progress and find the latest updates on your tracking page.</p><table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#d8b77c" style="border-radius:8px"><a href="${escapeHtml(trackingUrl)}" style="display:inline-block;padding:14px 24px;color:#1a110b;text-decoration:none;font-weight:bold;font-size:14px">Track your order &rarr;</a></td></tr></table><p style="margin:22px 0 0;color:#776b5d;font-size:12px;line-height:1.6">Keep your tracking link private. Anyone with the link can view your order status.</p></td></tr><tr><td style="padding:20px 28px;background:#faf8f4;color:#776b5d;font-size:12px;line-height:1.6">Thank you for supporting Pulpoffe Coffee.<br>From our estate to your cup.</td></tr></table></td></tr></table></body></html>`;
  return { text, html };
}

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
  const findOrder = db.prepare('SELECT id, customer_name, customer_email, total_paise FROM orders WHERE id = ?');
  const findItems = db.prepare('SELECT product_name, pack_size, qty, line_total_paise FROM order_items WHERE order_id = ? ORDER BY rowid');
  const retry = db.prepare('UPDATE order_confirmation_email SET next_attempt_at = ? WHERE order_id = ?');
  const markSent = db.prepare('UPDATE order_confirmation_email SET sent_at = ? WHERE order_id = ?');
  const claimNotification = db.prepare(`UPDATE order_notification_email SET attempts = attempts + 1, next_attempt_at = ?
    WHERE id = (SELECT e.id FROM order_notification_email e JOIN orders o ON o.id = e.order_id
      WHERE e.sent_at IS NULL AND e.next_attempt_at <= ? AND e.attempts < 8 AND o.status = 'paid'
      AND (? = 1 OR o.rzp_order_id NOT LIKE 'order_demo_%') ORDER BY e.rowid LIMIT 1)
    RETURNING id, order_id, kind, fulfillment_status, attempts`);
  const retryNotification = db.prepare('UPDATE order_notification_email SET next_attempt_at = ? WHERE id = ?');
  const sentNotification = db.prepare('UPDATE order_notification_email SET sent_at = ? WHERE id = ?');

  return async function deliver() {
    const now = Date.now();
    const job = claim.get(now + 120_000, now, Number(preview)) || claimNotification.get(now + 120_000, now, Number(preview));
    if (!job) return null;

    try {
      const order = findOrder.get(job.order_id);
      const token = createHmac('sha256', secret).update(`pulpoffe/order/tracking/${job.order_id}`).digest('hex');
      const trackingUrl = new URL(trackingPage);
      trackingUrl.searchParams.set('orderId', job.order_id);
      trackingUrl.hash = token;
      const content = renderOrderConfirmation({ order, items: findItems.all(job.order_id), trackingUrl: trackingUrl.href });
      if (job.kind === 'status') {
        const labels = { pending: 'being prepared', packed: 'packed', shipped: 'shipped', delivered: 'delivered', cancelled: 'cancelled' };
        const label = labels[job.fulfillment_status] || 'updated';
        content.text = `Hi ${order.customer_name || 'there'},\n\nYour order ${order.id} is ${label}.\n\nTrack your order:\n${trackingUrl.href}\n\nKeep this link private.\n\nPulpoffe Coffee`;
        content.html = content.html.replace('ORDER CONFIRMED', 'ORDER UPDATE').replace('Your coffee journey begins.', `Your order is ${label}.`).replace('thank you for choosing Pulpoffe. We’ve received your payment and your order is confirmed.', `your order status has changed to ${label}.`);
      }
      const message = {
        from: smtp ? { name: 'Pulpoffe Coffee', address: smtpUser } : from || 'Pulpoffe Coffee <orders@example.test>',
        to: [order.customer_email],
        subject: job.kind === 'status' ? `Pulpoffe order ${job.order_id}: ${job.fulfillment_status}` : `Pulpoffe order ${job.order_id} confirmed`,
        ...content
      };

      if (preview) {
        const directory = join(dataDir, 'order-email-previews');
        mkdirSync(directory, { recursive: true });
        writeFileSync(join(directory, `${job.id || job.order_id}.json`), JSON.stringify(message, null, 2), { mode: 0o600 });
      } else if (smtp) {
        await smtp.sendMail({
          ...message,
          to: { address: order.customer_email },
          messageId: `<order-${job.id || job.order_id}@${smtpUser.split('@').at(-1)}>`
        });
      } else {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': `order-email/${job.id || job.order_id}`
          },
          body: JSON.stringify(message),
          signal: AbortSignal.timeout(15_000)
        });
        if (!response.ok) throw new Error(`Email provider returned HTTP ${response.status}`);
      }
      if (job.id) sentNotification.run(new Date().toISOString(), job.id);
      else markSent.run(new Date().toISOString(), job.order_id);
      return 'delivered';
    } catch (error) {
      const nextAttempt = Date.now() + Math.min(30_000 * 2 ** (job.attempts - 1), 1_800_000);
      if (job.id) retryNotification.run(nextAttempt, job.id); else retry.run(nextAttempt, job.order_id);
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
