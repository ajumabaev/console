#!/bin/bash
set -eu
docker exec caddy-proxy wget -qO- --header "Host: console.jumabaev.com" http://storebox-caddy/ | grep -o "<title>[^<]*</title>"
echo
curl -skI --max-time 20 https://console.jumabaev.com | head -8
echo "---trace---"
docker exec starpay-backend-1 python manage.py shell -c 'from apps.core.models import User
from apps.core.ops_internal import get_customer
u = User.objects.filter(analytics_events__event_type="session_start").distinct().order_by("-id").first()
d = get_customer(u.id)
print("sessions", len(d["sessions"]), "activity", len(d["activity"]))
print("device", d["sessions"][0]["device_label"] if d["sessions"] else "-")'
docker inspect -f "{{.Name}} {{.State.Health.Status}}" starpay-backend-1 bitz-backend-1 storebox-backend-1
