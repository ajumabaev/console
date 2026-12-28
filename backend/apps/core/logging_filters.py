"""Strip secrets from log lines (tokens, cookies, passwords, OTPs, phone).

Ported from NikoVella — redacts message + formatted traceback so secrets
never land in Docker/console logs.
"""

from __future__ import annotations

import logging
import re


REPLACEMENTS: tuple[tuple[re.Pattern[str], str], ...] = (
    (
        re.compile(
            r"(?i)\b(mnemonic|seed)\s*[=:]\s*[a-z]+(?:\s+[a-z]{3,8}){0,23}|\b(session_b64|api_hash|api_id|private_key)\s*[=:]\s*\S+"
        ),
        lambda match: f"{match.group(1) or match.group(2)}=[REDACTED]",
    ),
    (re.compile(r"(?i)\bbearer\s+[a-z0-9._\-+/=]+"), "Bearer [REDACTED]"),
    (
        re.compile(
            r"(?i)("
            r"token|authorization|password|secret|cookie|id[_-]?token|"
            r"api[_-]?key|merchant[_-]?token|webhook[_-]?secret|"
            r"init[_-]?data|(?<![A-Za-z_])hash|fernet[_-]?key|private[_-]?key|"
            r"internal[_-]?service[_-]?token"
            r")\s*[=:]\s*[^\s,&\"']+"
        ),
        "[REDACTED_KV]",
    ),
    (re.compile(r"(?i)x-internal-token\s*:\s*[^\s,]+"), "X-Internal-Token: [REDACTED]"),
    (
        re.compile(
            r"(?i)(storebox_access|storebox_refresh|storebox-session)=[^;\s]+"
        ),
        "[REDACTED_COOKIE]",
    ),
    (
        re.compile(r"(?i)(https?://api\.telegram\.org/(?:file/)?bot)[^\s/?#]+"),
        r"\1[REDACTED_BOT_TOKEN]",
    ),
    (
        re.compile(r"(?<![A-Za-z0-9_])\d{5,15}:[A-Za-z0-9_-]{20,}(?![A-Za-z0-9_-])"),
        "[REDACTED_BOT_TOKEN]",
    ),
    (
        re.compile(r"(?i)\b(?:postgres(?:ql)?|redis|mysql|mongodb)://[^\s\"']+"),
        "[REDACTED_DSN]",
    ),
    (re.compile(r"\bgAAAA[A-Za-z0-9_\-+/=]{20,}\b"), "[REDACTED_FERNET]"),
    (
        re.compile(r"\beyJ[A-Za-z0-9_\-+/=]+\.[A-Za-z0-9_\-+/=]+\.[A-Za-z0-9_\-+/=]+\b"),
        "[REDACTED_JWT]",
    ),
    (re.compile(r"(?i)\b(text|html|message|body)\s*=\s*.+$", re.MULTILINE), r"\1=[REDACTED_BODY]"),
    (re.compile(r"(?i)\b(to|email)\s*=\s*[^\s,]+@[^\s,]+"), r"\1=[REDACTED_EMAIL]"),
    # Any phone= value (digits, masked •••, spaces).
    (re.compile(r"(?i)\b(phone|mobile|msisdn|phone_e164|phone_masked)\s*[=:]\s*[^\s,&\"']+"), r"\1=[REDACTED_PHONE]"),
    # Standalone E.164 / UZ mobiles in free text.
    (re.compile(r"\+998[\d\u2022•*]{7,12}"), "[REDACTED_PHONE]"),
    (re.compile(r"\+\d{10,15}"), "[REDACTED_PHONE]"),
    (re.compile(r"(?i)\b[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}\b"), "[REDACTED_EMAIL]"),
    (
        re.compile(r"(?i)(\b(?:otp|code|kod|код|кодом?)\b[^0-9]{0,40})\d{4,8}\b"),
        r"\1[REDACTED_OTP]",
    ),
    (re.compile(r"(?<![\d.])\d{6}(?![\d.])"), "[REDACTED_OTP]"),
    # Redis key material that embeds E.164.
    (re.compile(r"(storebox:reg:(?:otp|pending|otp:attempts|otp:cd):)\+?\d{7,15}"), r"\1[REDACTED_PHONE]"),
    (re.compile(r"(storebox:reset:(?:otp|otp:attempts|otp:cd):)\+?\d{7,15}"), r"\1[REDACTED_PHONE]"),
    (re.compile(r"(storebox:otp:day:(?:register|reset):)\+?\d{7,15}"), r"\1[REDACTED_PHONE]"),
    # Query-string credential leaks in access logs.
    (
        re.compile(r"(?i)([?&](?:password|phone|phone_e164|token|otp|code|mnemonic)=)[^&\s]+"),
        r"\1[REDACTED]",
    ),
    (re.compile(r"(?i)x-telegram-init-data\s*:\s*[^\s,]+"), "X-Telegram-Init-Data: [REDACTED]"),
    (
        re.compile(r"(?i)(starpay_access|starpay_refresh|bitz_access|bitz_refresh)=[^;\s]+"),
        "[REDACTED_COOKIE]",
    ),
    (
        re.compile(r"https?://(?:www\.)?fragment\.com/[^\s\"']+"),
        "https://fragment.com/[redacted-path]",
    ),
    (
        re.compile(
            r'(?i)("(?:mnemonic|seed|session_b64|api_hash|api_id|private_key|password|otp|code)"\s*:\s*")(?:[^"\\]|\\.)*(")'
        ),
        r"\1[REDACTED]\2",
    ),
    (re.compile(r"(?<!\d)(?:\d{4}[ -]?){3}\d{4}(?!\d)"), "[REDACTED_CARD]"),
    (
        re.compile(r"(?<![A-Za-z])(?:[a-z]{3,8} ){11,23}[a-z]{3,8}(?![A-Za-z])"),
        "[REDACTED_MNEMONIC]",
    ),
)


def redact_text(text: str) -> str:
    if not text:
        return text
    for pattern, repl in REPLACEMENTS:
        text = pattern.sub(repl, text)
    return text


class RedactSensitiveFilter(logging.Filter):
    """Apply redaction to the log message (and any pre-rendered traceback)."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.msg = redact_text(str(record.getMessage()))
        record.args = ()
        if record.exc_text:
            record.exc_text = redact_text(record.exc_text)
        stack = getattr(record, "stack_info", None)
        if isinstance(stack, str) and stack:
            record.stack_info = redact_text(stack)
        return True


class RedactingFormatter(logging.Formatter):
    """Redact the final formatted line — catches exception text Filter misses."""

    def format(self, record: logging.LogRecord) -> str:
        return redact_text(super().format(record))
