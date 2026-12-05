CREATE TABLE IF NOT EXISTS order_confirmation_email (
  order_id TEXT PRIMARY KEY REFERENCES orders(id),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at INTEGER NOT NULL DEFAULT 0,
  sent_at TEXT
);

CREATE TRIGGER IF NOT EXISTS enqueue_order_confirmation_email
AFTER UPDATE OF status ON orders
WHEN NEW.status = 'paid' AND OLD.paid_at IS NULL
BEGIN
  INSERT OR IGNORE INTO order_confirmation_email (order_id) VALUES (NEW.id);
END;
