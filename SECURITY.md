# Security Policy

## Supported Versions

Security fixes are provided for the latest release on `main`:

| Version | Supported |
| ------- | --------- |
| `1.x`   | ✅ Yes    |
| `< 1.0` | ❌ No     |

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

Instead, report them privately using GitHub's built-in **Private Vulnerability Reporting**:

👉 **[Report a vulnerability privately](https://github.com/maapteh/dichtbij/security/advisories/new)**

Please include:
- A clear description of the issue and potential impact
- Steps to reproduce (or a minimal proof-of-concept)
- Affected route, configuration, or deployment mode (e.g. Docker, Fly.io, Telegram bot, `/admin`, `/call/:id`)

### What to expect
- Acknowledgment within **72 hours**
- Coordinated fix and release before public disclosure
- Credit in the release notes / security advisory (if you'd like to be credited)

## Deployment Security Checklist

If you are self-hosting Dichtbij on the public internet, make sure you:
- Set strong, separate random values for `ADMIN_TOKEN` and `DISPLAY_TOKEN` (e.g. `openssl rand -hex 32`)
- Serve Dichtbij behind **HTTPS**
- Set `TELEGRAM_FAMILY_CHAT_ID` and/or `TELEGRAM_ALLOWED_USER_IDS` when enabling the Telegram bot
- Keep `fly.toml` (when using fly for example) and `.env` files private and never commit these
