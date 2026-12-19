# Pure Desi — Official Meta WhatsApp Cloud API & 5-Step Loyalty Production Guide

This guide covers end-to-end production setup for the Pure Desi WhatsApp Cloud API integration and 5-Step Loyalty Rewards program on Hostinger and Meta Business Platform.

---

## 1. Environment Variables (`server/.env`)

Add or verify the following variables in `server/.env` (never commit `.env` or real secrets to Git):

```env
APP_URL=https://pure-desi.com
CLIENT_URL=https://pure-desi.com

# Queue & Database (Hostinger-compatible)
QUEUE_CONNECTION=database

# Meta WhatsApp Business Cloud API
WHATSAPP_ENABLED=true
WHATSAPP_ENV=production
WHATSAPP_API_VERSION=v21.0
WHATSAPP_WABA_ID=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_WEBHOOK_VERIFY_TOKEN=
WHATSAPP_APP_SECRET=
WHATSAPP_DEFAULT_LANGUAGE=en
WHATSAPP_DEFAULT_COUNTRY_CODE=91
WHATSAPP_TIMEOUT=15
WHATSAPP_QUEUE_CONNECTION=database
WHATSAPP_QUEUE_NAME=default
WHATSAPP_RATE_LIMIT_PER_MINUTE=60
```

> Note: Credentials can also be configured securely via **Admin Panel → Settings > WhatsApp** (`access_token`, `webhook_verify_token`, and `app_secret` are encrypted at rest with Laravel `Crypt` and masked in the UI).

---

## 2. Meta Developer App & WhatsApp Business Account (WABA) Setup

1. Go to [Meta for Developers](https://developers.facebook.com/) → **My Apps → Create App** → select **Business** type.
2. Add the **WhatsApp** product to the app and link your **Meta Business Portfolio / WhatsApp Business Account (WABA)**.
3. In **WhatsApp → API Setup**:
   - Add and verify your production business phone number (OTP/voice verification).
   - Note your **Phone Number ID** (`WHATSAPP_PHONE_NUMBER_ID`) and **WhatsApp Business Account ID** (`WHATSAPP_WABA_ID`).
4. In **Business Settings → System Users**:
   - Create an **Admin System User** (never rely on temporary 24-hour user tokens in production).
   - Assign the System User to your App and your WhatsApp Business Account with `whatsapp_business_messaging` and `whatsapp_business_management` permissions.
   - Generate a **Permanent System User Access Token** (`WHATSAPP_ACCESS_TOKEN`).
5. In **App Settings → Basic**:
   - Copy **App Secret** (`WHATSAPP_APP_SECRET`) for verifying `X-Hub-Signature-256` on incoming webhook callbacks.

---

## 3. WhatsApp Webhook Configuration

1. Generate a strong random string for `WHATSAPP_WEBHOOK_VERIFY_TOKEN` (save it in `.env` or Admin Panel → Settings > WhatsApp).
2. In **Meta Developer Dashboard → WhatsApp → Configuration → Webhook**:
   - **Callback URL**: `https://pure-desi.com/api/webhooks/whatsapp`
   - **Verify Token**: the exact `WHATSAPP_WEBHOOK_VERIFY_TOKEN` value
3. Click **Verify and Save** (Meta calls `GET /api/webhooks/whatsapp?hub.mode=subscribe&...`).
4. Under **Webhook Fields**, click **Manage** and subscribe to:
   - `messages` (delivers `sent`, `delivered`, `read`, `failed` status callbacks + inbound `STOP` opt-out messages)

---

## 4. Meta Message Templates & Policy Compliance

Meta requires pre-approved templates for business-initiated messages outside the 24-hour customer service window.

> **Important Policy Note:** Meta classifies loyalty progress updates, reward coupons, and inactivity/expiry reminders as **MARKETING** templates. Do **not** submit promotional/loyalty templates as `UTILITY`, as Meta will reject or reclassify them. Only strict transactional order/shipping confirmations qualify as `UTILITY`.

Submit the following templates in **Meta WhatsApp Manager → Message Templates** (Language: `en`, Category: `MARKETING`):

| Event | Default Template Name | Category | Variables |
|---|---|---|---|
| 1st Order Delivered | `puredesi_loyalty_first_order` | `MARKETING` | `{{1}}` Customer Name, `{{2}}` My Rewards URL |
| 2nd Order Delivered | `puredesi_loyalty_second_order` | `MARKETING` | `{{1}}` Name, `{{2}}` Count (`2`), `{{3}}` My Rewards URL |
| 3rd Order Delivered | `puredesi_loyalty_third_order` | `MARKETING` | `{{1}}` Name, `{{2}}` Count (`3`), `{{3}}` My Rewards URL |
| 4th Order Delivered | `puredesi_loyalty_fourth_order` | `MARKETING` | `{{1}}` Name, `{{2}}` My Rewards URL |
| 5th Order Reward Unlocked | `puredesi_loyalty_reward_unlocked` | `MARKETING` | `{{1}}` Name, `{{2}}` Reward Code, `{{3}}` Min Order, `{{4}}` Valid Until, `{{5}}` Shop URL |
| Inactivity Reminder | `puredesi_loyalty_inactivity_reminder` | `MARKETING` | `{{1}}` Name, `{{2}}` Completed Count, `{{3}}` My Rewards URL |
| Reward Expiry Reminder | `puredesi_loyalty_expiry_reminder` | `MARKETING` | `{{1}}` Name, `{{2}}` Reward Code, `{{3}}` Valid Until, `{{4}}` Shop URL |

All template names, languages, and categories are configurable in **Admin Panel → Settings > WhatsApp** without code changes.

---

## 5. Database Migrations, Queue & Scheduler Setup (Hostinger)

### A. Run Migrations
```bash
cd server
php artisan migrate --force
```
(On Hostinger deployments without SSH, `AppServiceProvider` also runs pending migrations once automatically on web boot, and `jobs` / `failed_jobs` tables are already included in `database/migrations`.)

### B. Hostinger Shared / Cloud Hosting (Cron-based Queue & Scheduler)
Shared hosting does not keep long-running Supervisor daemons alive. Use Hostinger **hPanel → Advanced → Cron Jobs** with two cron entries running every minute (`* * * * *`):

1. **Laravel Scheduler** (runs `loyalty:expire-rewards` hourly and `loyalty:send-reminders` daily at 10:00):
```bash
* * * * * cd /home/USER/domains/pure-desi.com/public_html/server && /usr/bin/php artisan schedule:run >> /dev/null 2>&1
```

2. **Database Queue Worker** (processes queued WhatsApp jobs reliably without overlapping or hanging):
```bash
* * * * * cd /home/USER/domains/pure-desi.com/public_html/server && /usr/bin/php artisan queue:work database --stop-when-empty --max-time=50 --tries=4 >> /dev/null 2>&1
```

### C. VPS / Dedicated Server (Supervisor)
If deploying on a VPS with Supervisor:
```ini
[program:puredesi-whatsapp-worker]
process_name=%(program_name)s_%(process_num)02d
command=php /var/www/puredesi/server/artisan queue:work database --sleep=3 --tries=4 --max-time=3600
autostart=true
autorestart=true
numprocs=1
redirect_stderr=true
stdout_logfile=/var/www/puredesi/server/storage/logs/worker.log
```

---

## 6. Production Testing Checklist

1. **Admin Configuration**: Open `/admin/whatsapp` → **Settings > WhatsApp Integration**, enter Phone Number ID, WABA ID, Access Token, Verify Token, App Secret, and click **Save**.
2. **Test Connection**: Click **Test Connection** and confirm `Connected to Meta WhatsApp Cloud API` appears with your verified display phone number.
3. **Test Template Message**: Click **Send Test Message**, enter a test WhatsApp number, choose `first_order_delivered`, verify status updates from `Sent` → `Delivered` → `Read` via Meta webhook callbacks in **Message Logs**.
4. **Consent & Opt-Out**:
   - Place a checkout order **without** checking WhatsApp consent → verify `whatsapp_consents` has no marketing opt-in and no promotional WhatsApp message is sent.
   - Place a checkout order **with** WhatsApp consent checked → mark Delivered in Admin → verify `1/5` progress recorded and WhatsApp message queued/sent.
   - Reply `STOP` from the WhatsApp device → verify immediate opt-out in `whatsapp_consents` and cancellation of queued marketing logs.
5. **5-Step Completion & Coupon Redemption**:
   - Complete 5 eligible delivered orders → verify `PD159-XXXXXX` coupon generated and `reward_unlocked` template queued.
   - Scan QR code → open `/my-rewards` → verify via Order # + Email/Mobile or Email OTP → confirm 5/5 circles and coupon code appear.
   - Apply coupon on Checkout → verify ₹159 discount and cycle reset upon payment confirmation.

---

## 7. Monitoring & Troubleshooting

- **Failed Jobs**: Run `php artisan queue:failed` and `php artisan queue:retry all`, or inspect **Admin Panel → Settings > WhatsApp → Message Logs** (filter by `Failed`, inspect Error Code / Payload, and click **Retry**).
- **Webhook Signature Failures (403)**: Ensure `WHATSAPP_APP_SECRET` matches Meta **App Settings → Basic → App Secret** and no reverse proxy strips `X-Hub-Signature-256`.
- **Template Errors (`132001` / `132000`)**: Confirm the template name, language code (e.g., `en` vs `en_US`), and exact variable count are approved in Meta WhatsApp Manager.
- **Token Expiration (`190`)**: Replace temporary tokens with a Permanent System User Token in Meta Business Settings.
