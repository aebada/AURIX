#!/usr/bin/env python3
"""Contact Money20/20 capital / investor inboxes with IR-fitted outreach.

Uses only verified public emails from docs/money2020-partner-pipeline.json
(track=capital or Role contains Investor). Never invents addresses.

Usage:
  python3 scripts/investor-outreach.py --dry-run
  SMTP_PASS=… python3 scripts/investor-outreach.py
"""
from __future__ import annotations

import argparse
import json
import os
import smtplib
import ssl
import time
import urllib.parse
from datetime import datetime, timezone
from email.mime.text import MIMEText
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PIPELINE = ROOT / "docs" / "money2020-partner-pipeline.json"
LOG_PATH = ROOT / "docs" / "investor-outreach-log.json"
MAILTO_HTML = ROOT / "docs" / "investor-outreach-mailto.html"

INVESTORS_URL = "https://aurixapp.de/investors/"
DEMO_URL = "https://aurixapp.de/demo/?mode=full"
WHITEPAPER_URL = "https://aurixapp.de/whitepaper/"
FROM_DEFAULT = "contact@aurixapp.de"


def load_investors():
    data = json.loads(PIPELINE.read_text(encoding="utf-8"))
    seen = set()
    out = []
    for c in data["contacts"]:
        email = (c.get("email") or "").strip().lower()
        roles = c.get("roles") or ""
        track = c.get("track") or ""
        if track != "capital" and "Investor" not in roles:
            continue
        if not email or "@" not in email or email in seen:
            continue
        seen.add(email)
        out.append(c)
    return out


def compose(c: dict) -> tuple[str, str]:
    org = c["organization"]
    tone = c.get("tone") or "general"
    local = c.get("email_local") or c["email"].split("@")[0]

    if tone == "ir" or local == "ir":
        greet = f"Hello {org} Investor Relations,"
        subject = f"AURIX — early-stage IR intro ({org})"
    elif tone == "press" or local in ("press", "pr", "media"):
        greet = f"Hello {org} communications / IR desk,"
        subject = f"AURIX briefing for {org} (MENA fintech / gold-linked)"
    elif tone == "support_redirect":
        greet = f"Hello {org} team — please forward to Investor Relations / partnerships,"
        subject = f"AURIX — please route to IR ({org})"
    elif tone == "compliance":
        greet = f"Hello {org} compliance / investment office,"
        subject = f"AURIX — investment office intro ({org})"
    else:
        greet = f"Hello {org} team,"
        subject = f"AURIX — strategic capital conversation ({org})"

    body = f"""{greet}

I’m reaching out from AURIX (https://aurixapp.de) regarding an early-stage capital conversation.

AURIX is building gold-linked digital money and Gold as a Service for MENA corridors (SA / EG / KW / AE / QA): multi-wallets, practice product live today, B2B metal salary payroll, and partner pickup/redemption. We are an orchestration layer — we do not custody metal or claim live vault settlement yet; those rails stay gated until licensing and certified partners.

Why now: MENA fintech continues to attract substantial rounds (e.g. recent UAE / Egypt / KSA activity). We are speaking with funds and corporate venture teams who understand payments, RWA, and regulated rails.

Materials:
• Investor page: {INVESTORS_URL}
• Whitepaper: {WHITEPAPER_URL}
• Full practice / test environment: {DEMO_URL}

This email is an introduction only — not a solicitation of retail investment and not a signed partnership. Happy to share a short deck and schedule a call.

Best regards,
AURIX Investor Relations
{FROM_DEFAULT}
"""
    return subject, body


def send_smtp(to: str, subject: str, body: str) -> bool:
    host = os.environ.get("SMTP_HOST", "smtp.hostinger.com")
    port = int(os.environ.get("SMTP_PORT", "465"))
    user = os.environ.get("SMTP_USER", FROM_DEFAULT)
    password = os.environ.get("SMTP_PASS") or os.environ.get("SMTP_PASSWORD")
    if not password:
        return False
    msg = MIMEText(body, "plain", "utf-8")
    msg["Subject"] = subject
    msg["From"] = os.environ.get("SMTP_FROM", user)
    msg["To"] = to
    msg["Reply-To"] = FROM_DEFAULT
    ctx = ssl.create_default_context()
    with smtplib.SMTP_SSL(host, port, context=ctx) as s:
        s.login(user, password)
        s.sendmail(msg["From"], [to], msg.as_string())
    return True


def write_mailto_html(entries: list[dict]) -> None:
    rows = []
    for e in entries:
        href = "mailto:{to}?subject={sub}&body={body}".format(
            to=urllib.parse.quote(e["email"], safe="@.+_-"),
            sub=urllib.parse.quote(e["subject"]),
            body=urllib.parse.quote(e["body"]),
        )
        rows.append(
            f'<tr><td>{e["organization"]}</td><td><a href="{href}">{e["email"]}</a></td>'
            f'<td>{e["tone"]}</td><td><a href="{href}">Open in mail client</a></td></tr>'
        )
    html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/><title>AURIX investor outreach</title>
<style>
body{{font-family:system-ui,sans-serif;margin:2rem;background:#f7f5f0;color:#12162c}}
table{{border-collapse:collapse;width:100%;background:#fff}}
th,td{{border:1px solid #ddd;padding:.6rem;text-align:left;font-size:14px}}
th{{background:#12162c;color:#fff}}
.note{{margin-bottom:1rem;padding:1rem;background:#fff3cd;border-radius:8px}}
</style></head><body>
<h1>AURIX — contact investors</h1>
<p class="note">25 verified Money20/20 capital inboxes. Click “Open in mail client” to send from your Outlook / mail app
(from <strong>contact@aurixapp.de</strong>). Or set <code>SMTP_PASS</code> and run
<code>python3 scripts/investor-outreach.py</code>.</p>
<table><thead><tr><th>Organization</th><th>Email</th><th>Tone</th><th>Send</th></tr></thead>
<tbody>
{"".join(rows)}
</tbody></table>
</body></html>
"""
    MAILTO_HTML.write_text(html, encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--delay", type=float, default=0.5)
    args = ap.parse_args()

    investors = load_investors()
    smtp_ready = bool(os.environ.get("SMTP_PASS") or os.environ.get("SMTP_PASSWORD"))
    log = []
    mailto_entries = []

    for c in investors:
        subject, body = compose(c)
        entry = {
            "at": datetime.now(timezone.utc).isoformat(),
            "organization": c["organization"],
            "email": c["email"],
            "roles": c.get("roles"),
            "tone": c.get("tone"),
            "subject": subject,
            "body": body,
            "mail": False,
            "dry_run": args.dry_run,
            "smtp_configured": smtp_ready,
        }
        mailto_entries.append(
            {
                "organization": c["organization"],
                "email": c["email"],
                "tone": c.get("tone"),
                "subject": subject,
                "body": body,
            }
        )
        if args.dry_run:
            entry["mail"] = "skipped"
        else:
            try:
                if smtp_ready:
                    entry["mail"] = send_smtp(c["email"], subject, body)
                    time.sleep(args.delay)
                else:
                    entry["mail"] = False
                    entry["mail_error"] = "SMTP_PASS not set — use mailto pack or set Hostinger mailbox password"
            except Exception as e:
                entry["mail_error"] = str(e)
        log.append(entry)
        print(
            json.dumps(
                {
                    "organization": entry["organization"],
                    "email": entry["email"],
                    "tone": entry["tone"],
                    "mail": entry["mail"],
                    "subject": entry["subject"],
                },
                ensure_ascii=False,
            )
        )

    LOG_PATH.write_text(json.dumps(log, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    write_mailto_html(mailto_entries)
    mailed = sum(1 for e in log if e.get("mail") is True)
    print(
        f"Wrote {LOG_PATH} and {MAILTO_HTML} · {len(log)} investors · mailed={mailed} smtp={smtp_ready}"
    )


if __name__ == "__main__":
    main()
