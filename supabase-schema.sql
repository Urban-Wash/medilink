-- MedLink Supabase Schema
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- TABLES
-- ============================================

-- Admins table (seeded manually via Supabase Auth)
CREATE TABLE admins (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Wholesalers table
CREATE TABLE wholesalers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  contact_whatsapp TEXT,
  email TEXT NOT NULL,
  pan_number TEXT NOT NULL,
  vat_number TEXT,
  registration_number TEXT NOT NULL,
  ocr_number TEXT NOT NULL,
  dda_license_number TEXT NOT NULL,
  verification_status TEXT DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  verification_notes TEXT,
  delivery_threshold_amount DECIMAL(10,2) DEFAULT 0,
  offers_delivery BOOLEAN DEFAULT false,
  offers_pickup BOOLEAN DEFAULT true,
  show_price_to_public BOOLEAN DEFAULT false,
  show_price_to_retailers BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Retailers table
CREATE TABLE retailers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  email TEXT NOT NULL,
  pan_number TEXT NOT NULL,
  vat_number TEXT,
  registration_number TEXT NOT NULL,
  ocr_number TEXT NOT NULL,
  dda_license_number TEXT NOT NULL,
  verification_status TEXT DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  verification_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Medicines (canonical, cross-wholesaler)
CREATE TABLE medicines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  item_name TEXT NOT NULL,
  generic_name TEXT NOT NULL,
  category TEXT,
  manufacturer TEXT,
  strength TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(item_name, generic_name, manufacturer)
);

-- Catalogue items (per-wholesaler)
CREATE TABLE catalogue_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  wholesaler_id UUID NOT NULL REFERENCES wholesalers(id) ON DELETE CASCADE,
  medicine_id UUID REFERENCES medicines(id),
  item_code TEXT NOT NULL,
  item_name TEXT NOT NULL,
  generic_name TEXT NOT NULL,
  category TEXT,
  manufacturer TEXT,
  unit TEXT NOT NULL,
  is_available BOOLEAN DEFAULT true,
  cost_price DECIMAL(10,2) NOT NULL,
  mrp DECIMAL(10,2),
  vat_percent DECIMAL(5,2) DEFAULT 0,
  bonus_percent DECIMAL(5,2) DEFAULT 0,
  last_updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(wholesaler_id, item_code)
);

-- Orders table
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  retailer_id UUID NOT NULL REFERENCES retailers(id) ON DELETE CASCADE,
  wholesaler_id UUID NOT NULL REFERENCES wholesalers(id) ON DELETE CASCADE,
  order_stage INTEGER DEFAULT 1 CHECK (order_stage IN (1, 2, 3)),
  delivery_method TEXT NOT NULL CHECK (delivery_method IN ('delivery', 'pickup')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('online', 'cod', 'credit')),
  total_amount DECIMAL(10,2) NOT NULL,
  vat_amount DECIMAL(10,2) DEFAULT 0,
  grand_total DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Order items table
CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  catalogue_item_id UUID NOT NULL REFERENCES catalogue_items(id),
  quantity INTEGER NOT NULL,
  unit_price_at_order_time DECIMAL(10,2) NOT NULL,
  vat_percent_at_order_time DECIMAL(5,2) DEFAULT 0,
  line_total DECIMAL(10,2) NOT NULL,
  line_total_with_vat DECIMAL(10,2) NOT NULL
);

-- Wholesaler-Retailer relationships (derived from orders)
CREATE TABLE wholesaler_retailer_relationships (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  wholesaler_id UUID NOT NULL REFERENCES wholesalers(id) ON DELETE CASCADE,
  retailer_id UUID NOT NULL REFERENCES retailers(id) ON DELETE CASCADE,
  first_order_date TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(wholesaler_id, retailer_id)
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX idx_wholesalers_verification ON wholesalers(verification_status);
CREATE INDEX idx_wholesalers_city ON wholesalers(city);
CREATE INDEX idx_retailers_verification ON retailers(verification_status);
CREATE INDEX idx_medicines_generic ON medicines(generic_name);
CREATE INDEX idx_medicines_item ON medicines(item_name);
CREATE INDEX idx_catalogue_wholesaler ON catalogue_items(wholesaler_id);
CREATE INDEX idx_catalogue_medicine ON catalogue_items(medicine_id);
CREATE INDEX idx_catalogue_available ON catalogue_items(is_available);
CREATE INDEX idx_orders_retailer ON orders(retailer_id);
CREATE INDEX idx_orders_wholesaler ON orders(wholesaler_id);
CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_relationships_wholesaler ON wholesaler_retailer_relationships(wholesaler_id);
CREATE INDEX idx_relationships_retailer ON wholesaler_retailer_relationships(retailer_id);

-- ============================================
-- FUNCTIONS
-- ============================================

-- Function to get current user's role
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS TEXT AS $$
DECLARE
  user_role TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM admins WHERE id = auth.uid()) THEN
    RETURN 'admin';
  ELSIF EXISTS (SELECT 1 FROM wholesalers WHERE user_id = auth.uid()) THEN
    RETURN 'wholesaler';
  ELSIF EXISTS (SELECT 1 FROM retailers WHERE user_id = auth.uid()) THEN
    RETURN 'retailer';
  ELSE
    RETURN 'public';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get current retailer ID
CREATE OR REPLACE FUNCTION get_current_retailer_id()
RETURNS UUID AS $$
BEGIN
  RETURN (SELECT id FROM retailers WHERE user_id = auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get current wholesaler ID
CREATE OR REPLACE FUNCTION get_current_wholesaler_id()
RETURNS UUID AS $$
BEGIN
  RETURN (SELECT id FROM wholesalers WHERE user_id = auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if retailer has ordered from wholesaler
CREATE OR REPLACE FUNCTION retailer_has_ordered_from(
  p_retailer_id UUID,
  p_wholesaler_id UUID
)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM orders
    WHERE retailer_id = p_retailer_id AND wholesaler_id = p_wholesaler_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to sync medicines table from catalogue imports
CREATE OR REPLACE FUNCTION sync_medicine_from_catalogue()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO medicines (item_name, generic_name, category, manufacturer, strength)
  VALUES (
    NEW.item_name,
    NEW.generic_name,
    NEW.category,
    NEW.manufacturer,
    NULL -- strength not in catalogue_items for MVP
  )
  ON CONFLICT (item_name, generic_name, manufacturer) DO NOTHING;
  
  -- Update medicine_id reference
  UPDATE catalogue_items
  SET medicine_id = (
    SELECT id FROM medicines
    WHERE item_name = NEW.item_name
      AND generic_name = NEW.generic_name
      AND (manufacturer IS NULL OR manufacturer = NEW.manufacturer)
    LIMIT 1
  )
  WHERE id = NEW.id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to sync medicines on catalogue insert
CREATE TRIGGER trigger_sync_medicine
AFTER INSERT ON catalogue_items
FOR EACH ROW
EXECUTE FUNCTION sync_medicine_from_catalogue();

-- Function to create/update wholesaler-retailer relationship on order
CREATE OR REPLACE FUNCTION create_retailer_relationship()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO wholesaler_retailer_relationships (wholesaler_id, retailer_id, first_order_date)
  VALUES (NEW.wholesaler_id, NEW.retailer_id, NEW.created_at)
  ON CONFLICT (wholesaler_id, retailer_id) DO NOTHING;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to create relationship on order insert
CREATE TRIGGER trigger_create_relationship
AFTER INSERT ON orders
FOR EACH ROW
EXECUTE FUNCTION create_retailer_relationship();

-- Function to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_wholesaler_timestamp
BEFORE UPDATE ON wholesalers
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_update_retailer_timestamp
BEFORE UPDATE ON retailers
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_update_order_timestamp
BEFORE UPDATE ON orders
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================

-- Enable RLS on all tables
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE wholesalers ENABLE ROW LEVEL SECURITY;
ALTER TABLE retailers ENABLE ROW LEVEL SECURITY;
ALTER TABLE medicines ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalogue_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE wholesaler_retailer_relationships ENABLE ROW LEVEL SECURITY;

-- Admins policies
CREATE POLICY "Admins can view all admins" ON admins
  FOR SELECT USING (auth.uid() IN (SELECT id FROM admins));

-- Wholesalers policies
CREATE POLICY "Public can view verified wholesalers (coarse info)" ON wholesalers
  FOR SELECT
  USING (
    verification_status = 'verified'
    AND (
      get_user_role() = 'public'
      OR get_user_role() = 'retailer'
      OR get_user_role() = 'wholesaler'
      OR get_user_role() = 'admin'
    )
  );

CREATE POLICY "Wholesalers can view own record" ON wholesalers
  FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can view all wholesalers" ON wholesalers
  FOR ALL
  USING (get_user_role() = 'admin');

CREATE POLICY "Retailers can view verified wholesalers" ON wholesalers
  FOR SELECT
  USING (
    verification_status = 'verified'
    AND get_user_role() = 'retailer'
  );

-- Retailers policies
CREATE POLICY "Public cannot view retailer details" ON retailers
  FOR SELECT
  USING (false);

CREATE POLICY "Retailers can view own record" ON retailers
  FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can view all retailers" ON retailers
  FOR ALL
  USING (get_user_role() = 'admin');

CREATE POLICY "Wholesalers can view retailer after order" ON retailers
  FOR SELECT
  USING (
    get_user_role() = 'wholesaler'
    AND EXISTS (
      SELECT 1 FROM wholesalers w
      WHERE w.user_id = auth.uid()
        AND retailer_has_ordered_from(retailers.id, w.id)
    )
  );

-- Medicines policies (public read access for discovery)
CREATE POLICY "Public can view medicines" ON medicines
  FOR SELECT
  USING (true);

-- Catalogue items policies
CREATE POLICY "Public can view catalogue if wholesaler allows" ON catalogue_items
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM wholesalers w
      WHERE w.id = catalogue_items.wholesaler_id
        AND w.verification_status = 'verified'
        AND (
          (get_user_role() = 'public' AND w.show_price_to_public = true)
          OR (get_user_role() = 'retailer' AND w.show_price_to_retailers = true)
          OR w.user_id = auth.uid()
          OR get_user_role() = 'admin'
        )
    )
  );

CREATE POLICY "Wholesalers can manage own catalogue" ON catalogue_items
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM wholesalers w
      WHERE w.id = catalogue_items.wholesaler_id
        AND w.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM wholesalers w
      WHERE w.id = catalogue_items.wholesaler_id
        AND w.user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can view all catalogue items" ON catalogue_items
  FOR SELECT
  USING (get_user_role() = 'admin');

-- Orders policies
CREATE POLICY "Retailers can view own orders" ON orders
  FOR SELECT
  USING (retailer_id = get_current_retailer_id());

CREATE POLICY "Wholesalers can view orders for their business" ON orders
  FOR SELECT
  USING (wholesaler_id = get_current_wholesaler_id());

CREATE POLICY "Retailers can create orders" ON orders
  FOR INSERT
  WITH CHECK (
    retailer_id = get_current_retailer_id()
    AND EXISTS (
      SELECT 1 FROM retailers r
      WHERE r.id = retailer_id AND r.verification_status = 'verified'
    )
  );

CREATE POLICY "Wholesalers can update order stage" ON orders
  FOR UPDATE
  USING (
    wholesaler_id = get_current_wholesaler_id()
    AND order_stage <= 3
  )
  WITH CHECK (
    wholesaler_id = get_current_wholesaler_id()
    AND order_stage >= 1
    AND order_stage <= 3
  );

CREATE POLICY "Admins can view all orders" ON orders
  FOR SELECT
  USING (get_user_role() = 'admin');

-- Order items policies
CREATE POLICY "View order items if can view order" ON order_items
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = order_items.order_id
        AND (
          o.retailer_id = get_current_retailer_id()
          OR o.wholesaler_id = get_current_wholesaler_id()
          OR get_user_role() = 'admin'
        )
    )
  );

CREATE POLICY "Insert order items with order" ON order_items
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = order_items.order_id
        AND o.retailer_id = get_current_retailer_id()
    )
  );

-- Wholesaler-retailer relationships policies
CREATE POLICY "Retailers can view own relationships" ON wholesaler_retailer_relationships
  FOR SELECT
  USING (retailer_id = get_current_retailer_id());

CREATE POLICY "Wholesalers can view own relationships" ON wholesaler_retailer_relationships
  FOR SELECT
  USING (wholesaler_id = get_current_wholesaler_id());

CREATE POLICY "Admins can view all relationships" ON wholesaler_retailer_relationships
  FOR SELECT
  USING (get_user_role() = 'admin');

-- ============================================
-- STORAGE BUCKETS (not used in MVP - no document upload)
-- ============================================

-- No storage buckets needed for this version as verification is text-field only
