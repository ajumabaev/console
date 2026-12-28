#!/bin/bash
set -eu
docker exec starpay-backend-1 python manage.py shell -c 'from apps.core.models import ActionSnapshot, AnalyticsEvent
s = ActionSnapshot.objects.order_by("-captured_at").first()
print("kind", s.kind, "sid", s.session_id, "ip", s.client_ip, "plat", s.tg_platform)
print("raw_keys", sorted((s.raw or {}).keys())[:40])
e = AnalyticsEvent.objects.exclude(metadata={}).order_by("-created_at").first()
print("event", e.event_type, "path", e.path, "sid", e.session_id)
print("meta", sorted((e.metadata or {}).keys())[:40])
print("kinds", list(ActionSnapshot.objects.values_list("kind", flat=True).distinct()))
print("etypes", list(AnalyticsEvent.objects.values_list("event_type", flat=True).distinct()[:20]))
'
