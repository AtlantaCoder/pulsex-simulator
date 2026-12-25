# Security policy

PulseX is a fictional observation game. It does not process payments, store wallet keys, offer real assets or connect to a real trading venue. Only run this release in environments you administer.

## Reporting to the maintainer

If **Security → Report a vulnerability** is available in the repository, use private vulnerability reporting. Otherwise ask the maintainer for a private channel in an issue using **only a short, non-sensitive description**. Do not send passwords, session cookies, database URLs, private player data or detailed attack instructions in public. Include the affected release, expected behaviour and impact when reporting privately. No public-response time, bounty or personal contact address is asserted.

## Installation baseline

- Use the locked dependencies and the supplied environment generator. Never commit `.env`. Keep the DB on a private network and use a separate application database role.
- Put Internet-facing instances behind a TLS reverse proxy, set the exact public HTTPS `APP_ORIGIN`, and do not disable origin, cookie or validation checks. Only loopback HTTP is supported for development.
- Use one API replica unless rate limiting, connection quotas and proxy configuration have been redesigned and checked for the deployment. Never trust arbitrary forwarded IP headers.
- Public snapshots are fictional. Signed-in progress lives server-side. Local guest progress is accessible to anyone sharing the browser profile. Never use researcher notes for secrets or other people's personal data.
- Run automated checks against an **explicit disposable** database, not production. Keep backup and recovery controls appropriate for the actual host.
- Read [SECURITY_REPORT.md](SECURITY_REPORT.md) for what was and was not checked; a passing audit is not a security guarantee.
