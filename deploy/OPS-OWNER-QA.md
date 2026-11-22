# Test merchant owner (+998974888148) — ops checklist

Run **after** deploying scripts/workflow from the isolation hardening change.

## 1. Create account (GitHub)

1. Actions → **VPS ops**
2. Leave platform admin fields **empty**
3. Set:
   - `store_owner_phone`: `+998974888148` (or `998974888148`)
   - `store_owner_password`: (masked input — **rotate after login**)
   - `store_owner_name`: `Demo Store`
4. Run workflow → log line: `store_owner_ok ... is_platform_admin=False`

Do **not** set `platform_admin_phone` to this number.

## 2. QA on https://storebox.com.uz

- [ ] Login with phone + password
- [ ] Dashboard is **merchant** nav (no «Магазины» / «Телеграм-боты» platform list)
- [ ] `GET /api/me` → `"is_platform_admin": false`
- [ ] Browser devtools: `GET /api/platform/overview` → 403 (if called manually with session)
- [ ] Store name **Demo Store**, orders/products load without `STORE_REQUIRED`
- [ ] Change password in Settings → Account

## 3. Regression

- [ ] Platform admin phone (separate account) still has platform nav and `/api/platform/*` → 200