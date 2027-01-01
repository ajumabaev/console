"""Browser-facing ops proxy. Tokens stay on this service."""

from __future__ import annotations

import logging

import httpx
from django.conf import settings

from .exceptions import ClientError
from .models import AuditLog, User

logger = logging.getLogger(__name__)

PROJECTS = ("starpay", "bitz")
ACTIONS = ("process", "freeze", "unfreeze")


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
    partner_id: str = "",
) -> dict:
    base, token = _target(project)
    if not token:
        raise ClientError("OPS_NOT_CONFIGURED", "Ops token is not configured", 503)
    url = f"{base}/api/internal/ops{path}"
    headers = {"X-Internal-Token": token, "Host": "127.0.0.1"}
    if partner_id:
        headers["X-Partner-Id"] = partner_id
    try:
        response = httpx.request(
            method,
            url,
            headers=headers,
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


def combined_stats(partner_id: str) -> dict:
    """Bitz is off and has no partner scope, so "all" is the partner's StarPay figures."""
    return fetch_project("starpay", "/stats", partner_id=partner_id)

def record_audit(*, actor: User, project: str, action: str, order_id: str) -> None:
    AuditLog.objects.create(
        actor=actor,
        project=project,
        action=action,
        order_id=order_id,
    )
