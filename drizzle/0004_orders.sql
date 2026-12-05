CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT,
  account_email TEXT,
  idempotency_key TEXT UNIQUE,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  shipping_pincode TEXT NOT NULL DEFAULT '',
  shipping_city TEXT NOT NULL DEFAULT '',
  shipping_state TEXT NOT NULL DEFAULT '',
  items_json TEXT NOT NULL,
  subtotal_paise INTEGER NOT NULL,
  shipping_paise INTEGER NOT NULL,
  total_paise INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'created',
  fulfillment_status TEXT NOT NULL DEFAULT 'pending',
  rzp_order_id TEXT UNIQUE,
  rzp_payment_id TEXT UNIQUE,
  rzp_signature TEXT,
  payment_method TEXT,
  paid_at TEXT,
  failure_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  pack_size TEXT NOT NULL,
  qty INTEGER NOT NULL,
  unit_price_paise INTEGER NOT NULL,
  line_total_paise INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS payment_events (
  id TEXT PRIMARY KEY NOT NULL,
  event_id TEXT UNIQUE,
  order_id TEXT,
  rzp_order_id TEXT,
  rzp_payment_id TEXT,
  event_type TEXT NOT NULL,
  source TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  processed_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(customer_email);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_orders_rzp_order_id ON orders(rzp_order_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_payment_events_order_id ON payment_events(order_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_payment_events_rzp_order_id ON payment_events(rzp_order_id);
