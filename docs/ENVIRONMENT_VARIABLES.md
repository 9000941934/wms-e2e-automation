# Environment Variables — WMS E2E Automation

This document describes the environment variable schema for WMS E2E test automation. All sensitive credentials (passwords, usernames) must be stored as environment variables, never hardcoded in TypeScript files.

## Overview

The automation suite supports 14 environments, each with different credentials for:
- **WMS Application** — Web-based warehouse management system authentication
- **Oracle Database** — Backend database for order and WMS data
- **TIBCO EMS** — Enterprise messaging system for JMS/EMS messages

Credentials are loaded at runtime from environment variables using a standardized naming convention.

## Naming Convention

Environment variables follow this pattern:
```
{SYSTEM}_{ENVIRONMENT}_{CREDENTIAL_TYPE}
```

Where:
- `{SYSTEM}` = `WMS`, `DB`, or `EMS`
- `{ENVIRONMENT}` = Environment name (e.g., `APP09_OCI`, `APP10_OCI`, `INT`, `UAT`)
- `{CREDENTIAL_TYPE}` = `USERNAME`, `PASSWORD`, or `SSL_PASSWORD`

## Required Environment Variables

### WMS Credentials

WMS credentials authenticate to the Apollo/Proteus web applications.

| Variable | Example Value | Description |
|----------|---------------|-------------|
| `WMS_APP09_OCI_USERNAME` | `BH21966` | WMS username for APP09_OCI |
| `WMS_APP09_OCI_PASSWORD` | `Gamer@1122334455` | WMS password for APP09_OCI |
| `WMS_APP10_OCI_USERNAME` | `BH21966` | WMS username for APP10_OCI |
| `WMS_APP10_OCI_PASSWORD` | `Gamer@1122334455` | WMS password for APP10_OCI |

### Database Credentials

Database passwords are base64-encoded in Java JSON config files but stored as **plaintext** in environment variables (decoding happens in the credential utility).

| Variable | Example Value | Description |
|----------|---------------|-------------|
| `DB_APP09_OCI_PASSWORD` | `MST#dev09` | Oracle DB password for APP09_OCI (plaintext) |
| `DB_APP10_OCI_PASSWORD` | `msttest#0` | Oracle DB password for APP10_OCI (plaintext) |

**Note:** DB usernames are stored in TypeScript config (non-sensitive), only passwords are in env vars.

### EMS Credentials

EMS credentials authenticate to TIBCO EMS servers for JMS message publishing.

| Variable | Example Value | Description |
|----------|---------------|-------------|
| `EMS_APP09_OCI_USERNAME` | `wmsuser` | EMS username for APP09_OCI |
| `EMS_APP09_OCI_PASSWORD` | `wmsuser` | EMS password for APP09_OCI (plaintext) |
| `EMS_APP09_OCI_SSL_PASSWORD` | `badpassword1` | SSL certificate password for APP09_OCI |
| `EMS_APP10_OCI_USERNAME` | `admd2cwms` | EMS username for APP10_OCI |
| `EMS_APP10_OCI_PASSWORD` | `admd2cwms` | EMS password for APP10_OCI (plaintext) |
| `EMS_APP10_OCI_SSL_PASSWORD` | `badpassword1` | SSL certificate password for APP10_OCI |

**Note:** EMS usernames are required because they vary per environment (unlike DB where username is in config).

## .env File Setup

Create an `e2e/.env` file (gitignored) with all required credentials:

```bash
# WMS Credentials
WMS_APP09_OCI_USERNAME=BH21966
WMS_APP09_OCI_PASSWORD=Gamer@1122334455
WMS_APP10_OCI_USERNAME=BH21966
WMS_APP10_OCI_PASSWORD=Gamer@1122334455

# Database Credentials
DB_APP09_OCI_PASSWORD=MST#dev09
DB_APP10_OCI_PASSWORD=msttest#0

# EMS Credentials
EMS_APP09_OCI_USERNAME=wmsuser
EMS_APP09_OCI_PASSWORD=wmsuser
EMS_APP09_OCI_SSL_PASSWORD=badpassword1
EMS_APP10_OCI_USERNAME=admd2cwms
EMS_APP10_OCI_PASSWORD=admd2cwms
EMS_APP10_OCI_SSL_PASSWORD=badpassword1
```

## Security Guidelines

1. **Never commit credentials** — Ensure `e2e/.env` is in `.gitignore`
2. **Use plaintext in .env** — No base64 encoding needed; credential utility handles Java JSON decoding
3. **Rotate credentials regularly** — Update .env when corporate password policies require rotation
4. **Separate environments** — Each environment has its own credentials; never reuse across environments
5. **Local testing** — LOCAL environment doesn't need credentials (hasDb=false, hasJms=false, hasWms=false)

## Loading Mechanism

Credentials are loaded by `e2e/config/credentials.ts`:

1. Reads environment variables using naming convention
2. Validates required variables exist for the selected environment
3. Decodes base64 passwords from Java JSON format (if needed for DB/EMS)
4. Returns typed credential objects

Helper functions (`getWmsConfig()`, `getDbConfig()`, `getEmsConfig()`) automatically call the credential loader.

## Troubleshooting

### Error: "Missing environment variable: WMS_APP10_OCI_USERNAME"
- **Cause:** Required env var not set
- **Fix:** Add the variable to `e2e/.env` and restart your terminal/IDE

### Error: "Environment 'LOCAL' does not support WMS operations"
- **Cause:** Trying to run WMS tests against LOCAL (which has no WMS capability)
- **Fix:** Set `TEST_ENV=APP10_OCI` or another environment with WMS support

### Tests fail with authentication errors
- **Cause:** Incorrect credentials or expired password
- **Fix:** Verify credentials in .env match corporate LDAP/Active Directory

## Expanding to Additional Environments

When adding new environments (INT, UAT, APP02, etc.):

1. Add WMS credentials: `WMS_{ENV}_USERNAME`, `WMS_{ENV}_PASSWORD`
2. Add DB password: `DB_{ENV}_PASSWORD`
3. Add EMS credentials: `EMS_{ENV}_USERNAME`, `EMS_{ENV}_PASSWORD`, `EMS_{ENV}_SSL_PASSWORD`
4. Update `e2e/.env` with real values
5. Run validation utility: `npm run validate-env -- --env={ENV}`

## References

- Credential utility: `e2e/config/credentials.ts`
- Environment config: `e2e/config/environments.ts`
- Java environment JSONs: `order-integration/src/main/resources/environments/*.json`
