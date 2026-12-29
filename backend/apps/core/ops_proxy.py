"""Browser-facing ops proxy. Tokens stay on this service."""

from __future__ import annotations

import logging
from concurrent.futures import ThreadPoolExecutor
from decimal import ROUND_HALF_UP, Decimal

import httpx
from django.conf import settings

from .exceptions import ClientError
from .models import AuditLog, User

logger = logging.getLogger(__name__)

PROJECTS = ("starpay", "bitz")
ACTIONS = ("process", "complete", "freeze", "unfreeze")


def assert_project(user: User, project: str) -> None:
    if project not in PROJECTS:
        raise ClientError("PROJECT_NOT_FOUND", "Unknown project", 404)
    if project == "bitz":
        raise ClientError("PROJECT_UNAVAILABLE", "Bitz is turned off", 403)
    if user.ops_role != User.OpsRole.OWNER and user.ops_role != project:
        raise ClientError("OPS_FORBIDDEN", "Project is not allowed", 403)


def _target(project: str) -> tuple[str, str]:
    if project == "starpay":
        return settings.STARPAY_INTERNAL_URL, settings.STARPAY_OPS_TOKEN
    if project == "bitz":
        return settings.BITZ_INTERNAL_URL, settings.BITZ_OPS_TOKEN
    raise ClientError("PROJECT_NOT_FOUND", "Unknown project", 404)


def fetch_project(
    project: str,
    path: str,
    *,
    method: str = "GET",
    payload: dict | None = None,
    timeout: float = 10.0,
) -> dict:
    base, token = _target(project)
    if not token:
        raise ClientError("OPS_NOT_CONFIGURED", "Ops token is not configured", 503)
    url = f"{base}/api/internal/ops{path}"
    try:
        response = httpx.request(
            method,
            url,
            headers={"X-Internal-Token": token, "Host": "127.0.0.1"},
            json=payload,
            timeout=timeout,
        )
    except httpx.HTTPError:
        logger.exception("ops_upstream_failed project=%s path=%s", project, path)
        raise ClientError("UPSTREAM_UNAVAILABLE", "Project API is unavailable", 502) from None
    try:
        body = response.json()
    except ValueError:
        body = {}
    if response.status_code >= 400:
        detail = body.get("detail") or body.get("client_message") or "Upstream error"
        code = body.get("code") or "UPSTREAM_ERROR"
        status = response.status_code if 400 <= response.status_code < 600 else 502
        raise ClientError(str(code), str(detail), status)
    if not isinstance(body, dict):
        raise ClientError("UPSTREAM_ERROR", "Upstream payload is invalid", 502)
    return body


def fetch_project_raw(project: str, path: str, *, timeout: float = 20.0) -> httpx.Response:
    base, token = _target(project)
    if not token:
        raise ClientError("OPS_NOT_CONFIGURED", "Ops token is not configured", 503)
    url = f"{base}/api/internal/ops{path}"
    try:
        return httpx.get(
            url,
            headers={"X-Internal-Token": token, "Host": "127.0.0.1"},
            timeout=timeout,
        )
    except httpx.HTTPError:
        logger.exception("ops_upstream_failed project=%s path=%s", project, path)
        raise ClientError("UPSTREAM_UNAVAILABLE", "Project API is unavailable", 502) from None


def _money(value: str) -> Decimal:
    return Decimal(value or "0").quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def combined_stats() -> dict:
    def load(project: str) -> dict | None:
        try:
            return fetch_project(project, "/stats")
        except ClientError:
            if project == "bitz":
                logger.info("bitz stats skipped; project is off")
                return None
            raise

    with ThreadPoolExecutor(max_workers=len(PROJECTS)) as pool:
        parts = [part for part in pool.map(load, PROJECTS) if part]
    revenue = sum((_money(part["revenue_today"]) for part in parts), Decimal("0"))
    return {
        "orders_today": sum(int(part["orders_today"]) for part in parts),
        "revenue_today": format(revenue, "f"),
        "revenue_currency": "UZS",
        "in_progress": sum(int(part["in_progress"]) for part in parts),
        "completed_today": sum(int(part["completed_today"]) for part in parts),
        "customers_today": sum(int(part.get("customers_today") or 0) for part in parts),
        "visitors_today": sum(int(part.get("visitors_today") or 0) for part in parts),
    }


def record_audit(*, actor: User, project: str, action: str, order_id: str) -> None:
    AuditLog.objects.create(
        actor=actor,
        project=project,
        action=action,
        order_id=order_id,
    )
