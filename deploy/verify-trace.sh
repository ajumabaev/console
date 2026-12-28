#!/bin/bash
set -eu
sleep 4
docker exec starpay-backend-1 python manage.py shell -c 'from apps.core.models import User
from apps.core.ops_internal import get_customer
u = User.objects.filter(analytics_events__event_type="session_start").distinct().order_by("-id").first()
d = get_customer(u.id)
row = d["sessions"][0]
print(len(d["sessions"]), row["device_label"], row["ip_address"], row["started_at"][:19])'
docker inspect -f "{{.Name}} {{.State.Status}}" starpay-bot-1 bitz-bot-1 starpay-humo_monitor-1 bitz-humo_monitor-1
