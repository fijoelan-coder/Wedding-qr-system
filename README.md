# Wedding QR + Payment System

Starter system for a digital wedding invitation with:
- Single 60,000 and Double 100,000 pricing
- Guest database
- Unique QR per paid guest
- Paid/unpaid verification
- Check-in to prevent reuse
- Payment callback endpoint ready for a provider

## Run
1. Install Node.js 20+
2. Copy `.env.example` to `.env` and edit values — set `ADMIN_USER` and `ADMIN_PASSWORD` to your own login
3. Run `npm install`
4. Run `npm start`
5. Open `http://localhost:3000`

## Admin access
`verify.html` (the check-in scanner page) and the `/api/guests` guest list are protected by a login prompt using `ADMIN_USER`/`ADMIN_PASSWORD` from your `.env`. Only people who know that password can view the guest list or check guests in. The public order/payment pages (`index.html`, `pay.html`) remain open for guests, as intended.

## Production payment integration
The demo button is intentionally only a simulator. Before going live, connect the `/api/orders` flow to your merchant payment provider and validate signed callbacks at `/api/payment/callback`. Do not put API secrets in the browser.
