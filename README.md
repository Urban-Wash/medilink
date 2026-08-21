# MedLink - B2B Pharmaceutical Marketplace

MedLink is a platform connecting pharmaceutical wholesalers and retail pharmacies in Nepal.

## Overview

- **Wholesalers** can upload/manage product catalogues, mark items available/out of stock, fulfill orders
- **Retailers** can search medicines across all wholesalers, place orders, track order history
- **Admins** review and verify business registrations based on submitted license numbers

## Tech Stack

- **Backend**: Supabase (PostgreSQL + Auth + RLS)
- **Frontend**: React with Vite
- **Styling**: Tailwind CSS classes
- **CSV Import**: PapaParse

## Setup Instructions

### 1. Supabase Configuration

1. Create a new Supabase project at https://supabase.com
2. Go to SQL Editor and run the contents of `supabase-schema.sql`
3. Update credentials in `src/lib/supabase.js`:
   ```javascript
   const SUPABASE_URL = 'https://YOUR_PROJECT_ID.supabase.co';
   const SUPABASE_ANON_KEY = 'YOUR_ANON_KEY';
   ```

### 2. Create Admin User

Manually create an admin user in Supabase:

```sql
-- First, create the auth user via Supabase dashboard or:
-- Then add to admins table:
INSERT INTO admins (id) VALUES ('UUID_OF_AUTH_USER');
```

### 3. Install & Run

```bash
npm install
npm start
```

## Routes

| Route | Description |
|-------|-------------|
| `/` | Public homepage with wholesaler directory and medicine search |
| `/login` | Login page |
| `/register/wholesaler` | Wholesaler registration |
| `/register/retailer` | Retailer registration |
| `/wholesaler/:id` | Public wholesaler detail page |
| `/admin` | Admin verification dashboard |
| `/retailer/dashboard` | Retailer dashboard (search, cart, orders) |
| `/wholesaler/dashboard` | Wholesaler dashboard (orders, products, customers, settings) |

## CSV Import Template

Download from wholesaler dashboard or use `public/medlink_catalogue_template.csv`.

Required columns: `item_code`, `item_name`, `generic_name`, `unit`, `cost_price`
Optional columns: `category`, `manufacturer`, `is_available`, `mrp`, `vat_percent`, `bonus_percent`

## Key Features

### Verification Flow
- Businesses register with PAN, VAT, Registration Number, OCR Number, DDA License Number
- No document upload - admin verifies by cross-checking numbers externally
- Pending accounts can browse but cannot order/receive orders

### Ordering
- Retailers can order from ANY verified wholesaler (no pre-approval needed)
- Multi-wholesaler cart splits into separate orders at checkout
- Delivery option only available if cart meets wholesaler's threshold

### Order Status (3 stages)
| Stage | Delivery Label | Pickup Label |
|-------|---------------|--------------|
| 1 | Your order is being prepared | Your order is being prepared |
| 2 | On the way | Ready for pickup |
| 3 | Delivered | Picked up |

### Access Control (RLS-enforced)
- Public: Browse verified wholesalers (coarse info), search medicines
- Verified Retailers: Full catalogue access, place orders
- Wholesalers: Manage own catalogue, see retailer details only after they order
- Admins: Full access to verification data

## Out of Scope (MVP)

- Document upload for verification
- Real-time inventory tracking
- Payment gateway integration
- Running balance/ledger for credit orders
- Automated bonus application
- Controlled substance flagging

## License

MIT
