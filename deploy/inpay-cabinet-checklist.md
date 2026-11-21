# inPAY cabinet checklist (manual)

Do this in https://inpay.uz merchant cabinet for kassa **00876**.

## Domains / callbacks

Public origin: `https://storebox.com.uz`

Whitelist website domain:

- `storebox.com.uz`

Whitelist / set callback URLs:

- `https://storebox.com.uz/api/billing/inpay/webhook`
- `https://storebox.com.uz/api/public/payments/inpay/webhook`

## Server IP

VPS egress IP: `86.107.197.220`

- Add to IP whitelist, **or**
- Set IP mode to **optional** (recommended if strict empty-list blocks all API calls)

## Credentials mapping (already in server `.env`)

| Cabinet | Env |
| --- | --- |
| Merchant ID | `INPAY_MERCHANT_ID` |
| Merchant token | `INPAY_MERCHANT_TOKEN` |
| API v2 / webhook signing key (`sk_live_…`) | `INPAY_WEBHOOK_SECRET` |

Never put these in the frontend container or `NEXT_PUBLIC_*`.
