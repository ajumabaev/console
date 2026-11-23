# inPAY cabinet checklist (manual)

Do this in https://inpay.uz merchant cabinet for kassa **00876**.

## Domains / callbacks

Public origin: `https://storebox.com.uz`

Whitelist website domain:

- `storebox.com.uz`

Whitelist / set callback URLs:

- `https://storebox.com.uz/api/billing/inpay/webhook`
- `https://storebox.com.uz/api/public/payments/inpay/webhook`

## Server IP (required for create / auth)

VPS **outbound** IP (what inPAY sees from API calls): **`86.107.197.220`**

In merchant cabinet → **IP whitelist** (strict mode):

1. Add **`86.107.197.220`** exactly, **or**
2. Switch IP policy to **optional** / non-strict if the cabinet allows it.

If this is missing, logs show:

`inpay_create_failed status=403 code=IP_NOT_WHITELISTED_STRICT`

… and checkout returns `PAYMENT_UNAVAILABLE` / “Could not create inPAY payment”.

## Credentials mapping (already in server `.env`)

| Cabinet | Env |
| --- | --- |
| Merchant ID | `INPAY_MERCHANT_ID` |
| Merchant token | `INPAY_MERCHANT_TOKEN` |
| API v2 / webhook signing key (`sk_live_…`) | `INPAY_WEBHOOK_SECRET` |

Never put these in the frontend container or `NEXT_PUBLIC_*`.
