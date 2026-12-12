# Security Policy

## Supported versions

Security fixes are provided for the latest version on the `main` branch. This project is a prototype and is not intended to store or process real patient information.

## Reporting a vulnerability

Please do not disclose vulnerabilities in public issues or discussions. Contact the repository maintainer privately through GitHub to coordinate a responsible disclosure. Include the affected component, impact, and reproducible steps where possible. Avoid including secrets, credentials, or personal data in the report.

## Sensitive data

- Never submit real patient records, identifiers, or health information to the public demo.
- Never commit API keys, database URLs, JWT secrets, or other credentials.
- Use synthetic data in tests, screenshots, issue reports, and pull requests.
- Keep model-provider credentials on the server and out of frontend code.

## Scope and limitations

ClerkifyDx is an educational and demonstration project, not a clinically validated medical device or production clinical-record system. Report security issues even when they occur in prototype functionality; do not test against real patients or systems without authorization.
