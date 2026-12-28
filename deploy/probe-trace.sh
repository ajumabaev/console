#!/bin/bash
set -eu
docker exec starpay-backend-1 python manage.py shell -c 'from apps.core.models import ActionSnapshot, AnalyticsEvent, User
from apps.core.ops_internal import get_customer
print("snap_fields", "session_id" in {f.name for f in ActionSnapshot._meta.fields}, "tg_platform" in {f.name for f in ActionSnapshot._meta.fields})
print("snaps", ActionSnapshot.objects.count(), "events", AnalyticsEvent.objects.count())
u = User.objects.filter(action_snapshots__isnull=False).distinct().order_by("-id").first()
print("user", getattr(u, "id", None))
if u:
    data = get_customer(u.id)
    print("activity", len(data.get("activity") or []), "sessions", len(data.get("sessions") or []))
    act = (data.get("activity") or [])[:2]
    ses = (data.get("sessions") or [])[:1]
    print("act0", act)
    print("ses0", ses)
'
echo '---bitz---'
docker exec bitz-backend-1 python manage.py shell -c 'from apps.core.models import ActionSnapshot, AnalyticsEvent, User
from apps.core.ops_internal import get_customer
print("snaps", ActionSnapshot.objects.count(), "events", AnalyticsEvent.objects.count())
u = User.objects.filter(action_snapshots__isnull=False).distinct().order_by("-id").first()
print("user", getattr(u, "id", None))
if u:
    data = get_customer(u.id)
    print("activity", len(data.get("activity") or []), "sessions", len(data.get("sessions") or []))
'
