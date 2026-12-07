CREATE TABLE IF NOT EXISTS order_notification_email (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  kind TEXT NOT NULL,
  fulfillment_status TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at INTEGER NOT NULL DEFAULT 0,
  sent_at TEXT
);

CREATE TRIGGER IF NOT EXISTS enqueue_fulfillment_notification
AFTER UPDATE OF fulfillment_status ON orders
WHEN NEW.status = 'paid' AND NEW.fulfillment_status != OLD.fulfillment_status
BEGIN
  INSERT INTO order_notification_email (id, order_id, kind, fulfillment_status)
  VALUES (lower(hex(randomblob(16))), NEW.id, 'status', NEW.fulfillment_status);
END;
