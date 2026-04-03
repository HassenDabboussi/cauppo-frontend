#!/usr/bin/env bash
set -uo pipefail

API_BASE="${API_BASE:-http://127.0.0.1:3001}"
MAILPIT_BASE="${MAILPIT_BASE:-http://127.0.0.1:8025}"
MAILPIT_AUTH="${MAILPIT_AUTH:-mailpit:cauppo-mailpit}"
ORIGINAL_PASSWORD="${ORIGINAL_PASSWORD:-TestPass123!}"
NEW_PASSWORD="${NEW_PASSWORD:-NewPass456!}"
RUN_ID="$(date +%s)"
TEST_NAME="Sprint 9 API Test ${RUN_ID}"
TEST_EMAIL="e2etest_${RUN_ID}@test.local"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPORT_PATH="${SCRIPT_DIR}/auth-matrix-sprint9-api-report.json"
TMP_DIR="$(mktemp -d)"
JSONL_PATH="${TMP_DIR}/flows.jsonl"
REQUEST_BODY="${TMP_DIR}/request-body.txt"
REQUEST_HEADERS="${TMP_DIR}/request-headers.txt"
REQUEST_STDERR="${TMP_DIR}/request-stderr.txt"
MAILPIT_LIST="${TMP_DIR}/mailpit-list.json"
MAILPIT_MESSAGE="${TMP_DIR}/mailpit-message.json"

trap 'rm -rf "${TMP_DIR}"' EXIT

if command -v python3 >/dev/null 2>&1; then
  PYTHON_CMD=(python3)
elif command -v python.exe >/dev/null 2>&1; then
  PYTHON_CMD=(python.exe)
elif command -v python >/dev/null 2>&1; then
  PYTHON_CMD=(python)
elif command -v py.exe >/dev/null 2>&1; then
  PYTHON_CMD=(py.exe -3)
elif command -v py >/dev/null 2>&1; then
  PYTHON_CMD=(py -3)
else
  echo 'Python runtime not found for auth matrix script.' >&2
  exit 1
fi

RESPONSE_STATUS=""
RESPONSE_BODY=""
RESPONSE_HEADERS=""
RESPONSE_COMPACT=""
RESPONSE_ERROR=""

compact_file() {
  "${PYTHON_CMD[@]}" - "$1" <<'PY'
import json
import pathlib
import sys

path = pathlib.Path(sys.argv[1])
text = path.read_text(encoding='utf-8') if path.exists() else ''
try:
    payload = json.loads(text)
    output = json.dumps(payload, separators=(',', ':'))
except Exception:
    output = ' '.join(text.split())
print(output[:600])
PY
}

json_get_path() {
  "${PYTHON_CMD[@]}" - "$1" "$2" <<'PY'
import json
import pathlib
import sys

path = pathlib.Path(sys.argv[1])
keys = [part for part in sys.argv[2].split('.') if part]
payload = json.loads(path.read_text(encoding='utf-8'))
current = payload
for key in keys:
    if key.isdigit():
        current = current[int(key)]
    else:
        current = current[key]
if isinstance(current, bool):
    print('true' if current else 'false')
elif current is None:
    print('null')
elif isinstance(current, (dict, list)):
    print(json.dumps(current, separators=(',', ':')))
else:
    print(current)
PY
}

record_flow() {
  local flow_id="$1"
  local result="$2"
  local http_status="$3"
  local expected="$4"
  local actual="$5"
  local notes="$6"

  "${PYTHON_CMD[@]}" - "$JSONL_PATH" "$flow_id" "$result" "$http_status" "$expected" "$actual" "$notes" <<'PY'
import json
import pathlib
import sys

path = pathlib.Path(sys.argv[1])
entry = {
    'flow': sys.argv[2],
    'result': sys.argv[3],
    'httpStatus': sys.argv[4],
    'expected': sys.argv[5],
    'actual': sys.argv[6],
    'notes': sys.argv[7],
}
with path.open('a', encoding='utf-8') as handle:
    handle.write(json.dumps(entry) + '\n')
PY

  printf '%s: %s (HTTP %s)\n' "$flow_id" "$result" "$http_status"
  printf '  actual: %s\n' "$actual"
  if [[ -n "$notes" ]]; then
    printf '  notes: %s\n' "$notes"
  fi
}

request() {
  local method="$1"
  local url="$2"
  local data="${3:-}"
  local auth_token="${4:-}"

  : > "$REQUEST_BODY"
  : > "$REQUEST_HEADERS"
  : > "$REQUEST_STDERR"

  local -a curl_cmd=(curl -sS -o "$REQUEST_BODY" -D "$REQUEST_HEADERS" -w '%{http_code}' -X "$method" "$url")

  if [[ "$method" != "GET" ]]; then
    curl_cmd+=(-H 'Content-Type: application/json')
  fi

  if [[ -n "$auth_token" ]]; then
    curl_cmd+=(-H "Authorization: Bearer ${auth_token}")
  fi

  if [[ -n "$data" ]]; then
    curl_cmd+=(-d "$data")
  fi

  if ! RESPONSE_STATUS="$("${curl_cmd[@]}" 2>"$REQUEST_STDERR")"; then
    RESPONSE_STATUS="000"
  fi

  RESPONSE_BODY="$(cat "$REQUEST_BODY" 2>/dev/null || true)"
  RESPONSE_HEADERS="$(tr -d '\r' < "$REQUEST_HEADERS" 2>/dev/null || true)"
  RESPONSE_COMPACT="$(compact_file "$REQUEST_BODY")"
  RESPONSE_ERROR="$(tr '\n' ' ' < "$REQUEST_STDERR" 2>/dev/null || true)"
}

fetch_mailpit_list() {
  curl -sS -u "$MAILPIT_AUTH" "${MAILPIT_BASE}/api/v1/messages" > "$MAILPIT_LIST"
}

mailpit_message_id_for_email() {
  "${PYTHON_CMD[@]}" - "$MAILPIT_LIST" "$1" <<'PY'
import json
import pathlib
import sys

payload = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'))
target = sys.argv[2].lower()
messages = payload.get('messages', [])

def is_target(message):
    if message.get('Subject') != 'Reset password':
        return False
    for recipient in message.get('To') or []:
        if recipient.get('Address', '').lower() == target:
            return True
    return False

matches = [message for message in messages if is_target(message)]
matches.sort(key=lambda item: item.get('Created', ''), reverse=True)
if matches:
    print(matches[0].get('ID', ''))
PY
}

fetch_mailpit_message() {
  curl -sS -u "$MAILPIT_AUTH" "${MAILPIT_BASE}/api/v1/message/$1" > "$MAILPIT_MESSAGE"
}

extract_reset_url() {
  "${PYTHON_CMD[@]}" - "$MAILPIT_MESSAGE" <<'PY'
import html
import json
import pathlib
import re
import sys

payload = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'))
candidates = []
for key in ('Text', 'HTML', 'Snippet'):
    value = payload.get(key)
    if isinstance(value, str):
        candidates.extend(re.findall(r'https?://[^\s"<>)]*/reset-password[^\s"<>)]*', html.unescape(value)))
if candidates:
    print(candidates[0])
PY
}

extract_reset_token() {
  "${PYTHON_CMD[@]}" - "$1" <<'PY'
import sys
import urllib.parse

parsed = urllib.parse.urlparse(sys.argv[1])
query = urllib.parse.parse_qs(parsed.query)
token = None
for key in ('token', 'code'):
    values = query.get(key)
    if values and values[0]:
        token = values[0]
        break
if token:
    print(token)
PY
}

build_report() {
  "${PYTHON_CMD[@]}" - "$JSONL_PATH" "$REPORT_PATH" "$TEST_EMAIL" <<'PY'
import json
import pathlib
import sys

jsonl_path = pathlib.Path(sys.argv[1])
report_path = pathlib.Path(sys.argv[2])
test_email = sys.argv[3]
flows = [json.loads(line) for line in jsonl_path.read_text(encoding='utf-8').splitlines() if line.strip()]
overall = 'PASS' if flows and all(flow.get('result') == 'PASS' for flow in flows) else 'FAIL'
report = {
    'generatedAt': __import__('datetime').datetime.utcnow().replace(microsecond=0).isoformat() + 'Z',
    'testEmail': test_email,
    'overallVerdict': overall,
    'flows': flows,
}
report_path.write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
print(json.dumps(report, indent=2))
PY
}

registration_expected='201 with id, name, email, username, role CUSTOMER, createdAt'
login_expected='200 with accessToken and refreshToken for single-role customer login'
rotation_expected='Two successful refresh calls returning rotated refresh tokens; pre-rotation token rejected afterward'
logout_expected='200 with message Successfully logged out'
revoked_expected='401 unauthorized for the revoked refresh token'
forgot_expected='200 or 202 with the generic forgot-password message'
mailpit_expected='Mailpit contains a new reset email and a reset-link token/code can be extracted'
validate_expected='200 with valid true, provider zitadel, emailHint, expiresAt'
reset_expected='200 with password reset success message'
new_login_expected='200 with new accessToken and refreshToken using the updated password'
invalid_validate_expected='200 with valid false or 401 for a fabricated reset token'

access_token=''
refresh_token=''
rotated_refresh_token=''
second_rotated_refresh_token=''
reset_message_id=''
reset_url=''
reset_token=''
refresh_one_actual=''
refresh_two_actual=''

request POST "${API_BASE}/v1/auth/register" "{\"name\":\"${TEST_NAME}\",\"email\":\"${TEST_EMAIL}\",\"password\":\"${ORIGINAL_PASSWORD}\"}"
registration_status='FAIL'
if [[ ( "$RESPONSE_STATUS" == '200' || "$RESPONSE_STATUS" == '201' ) ]] \
  && [[ "$(json_get_path "$REQUEST_BODY" 'email' 2>/dev/null || true)" == "$TEST_EMAIL" ]] \
  && [[ "$(json_get_path "$REQUEST_BODY" 'role' 2>/dev/null || true)" == 'CUSTOMER' ]]; then
  registration_status='PASS'
fi
record_flow 'Flow 1 - Registration' "$registration_status" "$RESPONSE_STATUS" "$registration_expected" "$RESPONSE_COMPACT" "$RESPONSE_ERROR"

request POST "${API_BASE}/v1/auth/login" "{\"email\":\"${TEST_EMAIL}\",\"password\":\"${ORIGINAL_PASSWORD}\"}"
if access_token_candidate="$(json_get_path "$REQUEST_BODY" 'accessToken' 2>/dev/null)"; then
  access_token="$access_token_candidate"
fi
if refresh_token_candidate="$(json_get_path "$REQUEST_BODY" 'refreshToken' 2>/dev/null)"; then
  refresh_token="$refresh_token_candidate"
fi
login_status='FAIL'
if [[ "$RESPONSE_STATUS" == '200' && -n "$access_token" && -n "$refresh_token" ]]; then
  login_status='PASS'
fi
record_flow 'Flow 2 - Login' "$login_status" "$RESPONSE_STATUS" "$login_expected" "$RESPONSE_COMPACT" "$RESPONSE_ERROR"

if [[ -n "$refresh_token" ]]; then
  request POST "${API_BASE}/v1/auth/refresh" "{\"refreshToken\":\"${refresh_token}\"}"
  refresh_one_actual="$RESPONSE_COMPACT"
  if rotated_refresh_candidate="$(json_get_path "$REQUEST_BODY" 'refreshToken' 2>/dev/null)"; then
    rotated_refresh_token="$rotated_refresh_candidate"
  fi
  rotated_access_ok='false'
  if [[ -n "$(json_get_path "$REQUEST_BODY" 'accessToken' 2>/dev/null || true)" ]]; then
    rotated_access_ok='true'
  fi

  if [[ -n "$rotated_refresh_token" ]]; then
    request POST "${API_BASE}/v1/auth/refresh" "{\"refreshToken\":\"${rotated_refresh_token}\"}"
    refresh_two_actual="$RESPONSE_COMPACT"
    if second_rotated_candidate="$(json_get_path "$REQUEST_BODY" 'refreshToken' 2>/dev/null)"; then
      second_rotated_refresh_token="$second_rotated_candidate"
    fi
  else
    RESPONSE_STATUS='000'
    RESPONSE_COMPACT='Second refresh skipped because the first refresh did not return a rotated refreshToken.'
    refresh_two_actual="$RESPONSE_COMPACT"
  fi

  rotation_status='FAIL'
  if [[ "$rotated_access_ok" == 'true' \
    && -n "$rotated_refresh_token" \
    && "$rotated_refresh_token" != "$refresh_token" \
    && "$RESPONSE_STATUS" == '200' \
    && -n "$second_rotated_refresh_token" \
    && "$second_rotated_refresh_token" != "$rotated_refresh_token" ]]; then
    rotation_status='PASS'
  fi
  record_flow 'Flow 3 - Refresh token rotation' "$rotation_status" "$RESPONSE_STATUS" "$rotation_expected" "first=${refresh_one_actual}; second=${refresh_two_actual}" "$RESPONSE_ERROR"
else
  record_flow 'Flow 3 - Refresh token rotation' 'FAIL' '000' "$rotation_expected" 'Blocked because login did not yield a refreshToken.' ''
fi

logout_token="$second_rotated_refresh_token"
if [[ -z "$logout_token" ]]; then
  logout_token="$rotated_refresh_token"
fi
if [[ -z "$logout_token" ]]; then
  logout_token="$refresh_token"
fi

if [[ -n "$access_token" && -n "$logout_token" ]]; then
  request POST "${API_BASE}/v1/auth/logout" "{\"refreshToken\":\"${logout_token}\"}" "$access_token"
  logout_status='FAIL'
  if [[ "$RESPONSE_STATUS" == '200' && "$(json_get_path "$REQUEST_BODY" 'message' 2>/dev/null || true)" == 'Successfully logged out' ]]; then
    logout_status='PASS'
  fi
  record_flow 'Flow 4 - Logout' "$logout_status" "$RESPONSE_STATUS" "$logout_expected" "$RESPONSE_COMPACT" "$RESPONSE_ERROR"

  request POST "${API_BASE}/v1/auth/refresh" "{\"refreshToken\":\"${logout_token}\"}"
  revoked_status='FAIL'
  if [[ "$RESPONSE_STATUS" == '401' ]]; then
    revoked_status='PASS'
  fi
  record_flow 'Flow 5 - Revoked token rejected' "$revoked_status" "$RESPONSE_STATUS" "$revoked_expected" "$RESPONSE_COMPACT" "$RESPONSE_ERROR"
else
  record_flow 'Flow 4 - Logout' 'FAIL' '000' "$logout_expected" 'Blocked because login/refresh did not yield the required access and refresh tokens.' ''
  record_flow 'Flow 5 - Revoked token rejected' 'FAIL' '000' "$revoked_expected" 'Blocked because logout could not be executed.' ''
fi

request POST "${API_BASE}/v1/auth/forgot-password" "{\"email\":\"${TEST_EMAIL}\"}"
forgot_status='FAIL'
forgot_message="$(json_get_path "$REQUEST_BODY" 'message' 2>/dev/null || true)"
if [[ ( "$RESPONSE_STATUS" == '200' || "$RESPONSE_STATUS" == '202' ) \
  && "$forgot_message" == 'If an account with this email exists, a password reset link has been sent.' ]]; then
  forgot_status='PASS'
fi
record_flow 'Flow 6 - Forgot password' "$forgot_status" "$RESPONSE_STATUS" "$forgot_expected" "$RESPONSE_COMPACT" "$RESPONSE_ERROR"

for _ in 1 2 3 4 5; do
  fetch_mailpit_list
  reset_message_id="$(mailpit_message_id_for_email "$TEST_EMAIL")"
  if [[ -n "$reset_message_id" ]]; then
    break
  fi
  sleep 2
done

mailpit_status='FAIL'
mailpit_notes=''
if [[ -n "$reset_message_id" ]]; then
  fetch_mailpit_message "$reset_message_id"
  reset_url="$(extract_reset_url || true)"
  if [[ -n "$reset_url" ]]; then
    reset_token="$(extract_reset_token "$reset_url" || true)"
  fi
  if [[ -n "$reset_token" ]]; then
    mailpit_status='PASS'
  else
    mailpit_notes='Reset email found, but no token/code could be extracted from the link.'
  fi
else
  mailpit_notes='No reset email for the generated test address appeared in Mailpit.'
fi
mailpit_actual='No Mailpit message detail captured.'
if [[ -s "$MAILPIT_MESSAGE" ]]; then
  mailpit_actual="$(compact_file "$MAILPIT_MESSAGE")"
fi
record_flow 'Flow 7 - Check Mailpit for reset email' "$mailpit_status" "$([[ -n "$reset_message_id" ]] && printf '200' || printf '000')" "$mailpit_expected" "$mailpit_actual" "$mailpit_notes"

if [[ -n "$reset_token" ]]; then
  request GET "${API_BASE}/v1/auth/reset-password/validate?token=${reset_token}"
  validate_status='FAIL'
  if [[ "$RESPONSE_STATUS" == '200' \
    && "$(json_get_path "$REQUEST_BODY" 'valid' 2>/dev/null || true)" == 'true' \
    && "$(json_get_path "$REQUEST_BODY" 'provider' 2>/dev/null || true)" == 'zitadel' ]]; then
    validate_status='PASS'
  fi
  record_flow 'Flow 8 - Reset password validate' "$validate_status" "$RESPONSE_STATUS" "$validate_expected" "$RESPONSE_COMPACT" "resetUrl=${reset_url}"

  request POST "${API_BASE}/v1/auth/reset-password" "{\"token\":\"${reset_token}\",\"newPassword\":\"${NEW_PASSWORD}\"}"
  reset_status='FAIL'
  if [[ "$RESPONSE_STATUS" == '200' ]] \
    && [[ "$(json_get_path "$REQUEST_BODY" 'message' 2>/dev/null || true)" == 'Password has been successfully reset. Please log in with your new password.' ]]; then
    reset_status='PASS'
  fi
  record_flow 'Flow 9 - Reset password' "$reset_status" "$RESPONSE_STATUS" "$reset_expected" "$RESPONSE_COMPACT" "$RESPONSE_ERROR"
else
  record_flow 'Flow 8 - Reset password validate' 'FAIL' '000' "$validate_expected" 'Blocked because no reset token/code could be extracted from Mailpit.' "$mailpit_notes"
  record_flow 'Flow 9 - Reset password' 'FAIL' '000' "$reset_expected" 'Blocked because no reset token/code could be extracted from Mailpit.' "$mailpit_notes"
fi

request POST "${API_BASE}/v1/auth/login" "{\"email\":\"${TEST_EMAIL}\",\"password\":\"${NEW_PASSWORD}\"}"
new_login_status='FAIL'
if [[ "$RESPONSE_STATUS" == '200' \
  && -n "$(json_get_path "$REQUEST_BODY" 'accessToken' 2>/dev/null || true)" \
  && -n "$(json_get_path "$REQUEST_BODY" 'refreshToken' 2>/dev/null || true)" ]]; then
  new_login_status='PASS'
fi
record_flow 'Flow 10 - Login with new password' "$new_login_status" "$RESPONSE_STATUS" "$new_login_expected" "$RESPONSE_COMPACT" "$RESPONSE_ERROR"

request GET "${API_BASE}/v1/auth/reset-password/validate?token=totally-invalid-token"
invalid_validate_status='FAIL'
invalid_valid_value="$(json_get_path "$REQUEST_BODY" 'valid' 2>/dev/null || true)"
if [[ "$RESPONSE_STATUS" == '401' || ( "$RESPONSE_STATUS" == '200' && "$invalid_valid_value" == 'false' ) ]]; then
  invalid_validate_status='PASS'
fi
record_flow 'Flow 11 - Invalid reset token' "$invalid_validate_status" "$RESPONSE_STATUS" "$invalid_validate_expected" "$RESPONSE_COMPACT" "$RESPONSE_ERROR"

build_report