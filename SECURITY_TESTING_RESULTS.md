# Security Testing Results

This table summarizes the 10 security tests executed for the ADVISE system.

| Test ID | Test Description | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| ST-01 | Run Django deployment hardening check using `manage.py check --deploy` (baseline) | Detect production security misconfiguration (if present) | Reported warnings for HSTS, SSL redirect, secure cookies, DEBUG, and weak/default secret style. | Fail |
| ST-02 | Verify Windows Defender cmdlet availability using `Get-Command Start-MpScan` | Defender scan cmdlet should be available | `Start-MpScan` detected successfully. | Pass |
| ST-03 | Trigger Defender custom scan on project directory | Scan should start successfully | `SCAN_TRIGGERED` returned; scan executed. | Pass |
| ST-04 | Check Defender threat detections using `Get-MpThreatDetection` | No active threats in project path | `NO_THREATS_DETECTED`. | Pass |
| ST-05 | Check Defender protection posture using `Get-MpComputerStatus` | Core protections should be enabled | `AMServiceEnabled=True`, `AntivirusEnabled=True`, `RealTimeProtectionEnabled=True` (Quick scan recent). | Pass |
| ST-06 | Run dependency vulnerability audit baseline (`python -m pip_audit --progress-spinner off`) | Identify vulnerable packages for remediation | Initial audit found known vulnerabilities in multiple packages. | Fail |
| ST-07 | Install/enable security audit tooling (`pip-audit`) | Tool installation should succeed | `pip-audit` installed successfully in project venv. | Pass |
| ST-08 | Re-run Django deployment check after hardening (`DEBUG=False`, secure flags enabled) | No Django `security.W*` warnings | `NO_DJANGO_SECURITY_WARNINGS` confirmed. | Pass |
| ST-09 | Audit backend pinned dependencies (`pip_audit -r requirements.txt`) after upgrades | No known vulnerabilities in backend requirements set | `No known vulnerabilities found`. | Pass |
| ST-10 | Re-run full venv vulnerability audit after cleanup/upgrades | No known vulnerabilities in environment scan | `No known vulnerabilities found`. | Pass |

## Fixes Applied During Security Remediation

- Hardened deployment defaults in `backend/advise_project/settings.py`:
  - safer `SECRET_KEY` fallback generation
  - production-safe default for `DEBUG`
  - configurable secure settings: `SECURE_SSL_REDIRECT`, `SECURE_HSTS_SECONDS`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`
- Updated secure deployment examples in `backend/.env.example`.
- Upgraded vulnerable dependency pins in `backend/requirements.txt`.

## Notes

- Local development behavior remains controlled by your local `.env` values (for example `DEBUG=True` locally).
- Production behavior remains controlled by Render environment variables.
- These changes were made to improve deployment security posture and package vulnerability status without intentionally changing business logic.
