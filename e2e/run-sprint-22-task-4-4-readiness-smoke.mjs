import { Buffer } from 'node:buffer'
import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const repoRoot = resolve(currentDir, '..', '..')

const outputPath = process.argv[2]
  ? resolve(process.cwd(), process.argv[2])
  : resolve(repoRoot, 'tmp-sprint22-task-4-4-mailpit-smoke.json')

const apiBase = process.env.API_BASE ?? 'http://api.cauppo.localhost'
const mailpitBase = process.env.MAILPIT_BASE ?? 'http://127.0.0.1:8025'
const mailpitAuth = process.env.MAILPIT_AUTH ?? 'mailpit:cauppo-mailpit'
const originalPassword = process.env.ORIGINAL_PASSWORD ?? 'TestPass123!'
const newPassword = process.env.NEW_PASSWORD ?? 'NewPass456!'
const runId = Date.now()
const email = `s22task44_${runId}@test.local`

const basicAuthHeader = `Basic ${Buffer.from(mailpitAuth, 'utf8').toString('base64')}`

async function requestJson(url, init = {}) {
  const response = await fetch(url, init)
  const text = await response.text()

  let json = null

  try {
    json = text.length > 0 ? JSON.parse(text) : null
  } catch {
    json = null
  }

  return {
    status: response.status,
    ok: response.ok,
    text,
    json,
    url,
  }
}

function findResetUrl(message) {
  const candidates = [message?.Text, message?.HTML, message?.Snippet]
    .filter((value) => typeof value === 'string' && value.length > 0)
    .join(' ')
  const match = candidates.match(
    /https?:\/\/[^\s"<>)]*(?:\/reset-password[^\s"<>)]*|[?&](?:token|code)=[^\s"<>)]*)/i,
  )

  return match ? match[0] : null
}

function findResetToken(resetUrl) {
  if (!resetUrl) {
    return null
  }

  const parsed = new URL(resetUrl)

  return parsed.searchParams.get('token') ?? parsed.searchParams.get('code')
}

function pushStep(steps, step) {
  steps.push(step)
  return step.ok
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function summarizeMailpitMessages(messages, recipientEmail) {
  return messages.slice(0, 10).map((message) => ({
    id: message?.ID ?? null,
    subject: message?.Subject ?? null,
    created: message?.Created ?? null,
    to: Array.isArray(message?.To) ? message.To.map((recipient) => recipient?.Address ?? null) : [],
    matchesRecipient:
      Array.isArray(message?.To) &&
      message.To.some((recipient) => recipient?.Address === recipientEmail),
  }))
}

async function main() {
  const steps = []

  const register = await requestJson(`${apiBase}/v1/auth/register`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      name: 'Sprint 22 Task 4.4',
      email,
      password: originalPassword,
    }),
  })

  pushStep(steps, {
    step: 'register',
    status: register.status,
    ok:
      [200, 201].includes(register.status) &&
      register.json?.email === email &&
      register.json?.role === 'CUSTOMER',
    response: register.json,
  })

  const forgotPassword = await requestJson(`${apiBase}/v1/auth/forgot-password`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({ email }),
  })

  pushStep(steps, {
    step: 'forgot-password',
    status: forgotPassword.status,
    ok:
      [200, 202].includes(forgotPassword.status) &&
      forgotPassword.json?.message ===
        'If an account with this email exists, a password reset link has been sent.',
    response: forgotPassword.json,
  })

  let matchedMessage = null
  let lastListingStatus = 0
  let lastListingSample = []
  const mailpitAttempts = []

  for (let attempt = 0; attempt < 10 && !matchedMessage; attempt += 1) {
    const listing = await requestJson(`${mailpitBase}/api/v1/messages`, {
      headers: {
        authorization: basicAuthHeader,
      },
    })

    lastListingStatus = listing.status

    if (listing.status !== 200 || !Array.isArray(listing.json?.messages)) {
      mailpitAttempts.push({
        attempt: attempt + 1,
        status: listing.status,
        messageCount: Array.isArray(listing.json?.messages) ? listing.json.messages.length : null,
      })

      if (attempt < 9) {
        await sleep(Math.min(1000 * (attempt + 1), 5000))
      }

      continue
    }

    lastListingSample = summarizeMailpitMessages(listing.json.messages, email)

    matchedMessage =
      listing.json.messages.find(
        (message) =>
          Array.isArray(message?.To) &&
          message.To.some((recipient) => recipient?.Address === email),
      ) ?? null

    mailpitAttempts.push({
      attempt: attempt + 1,
      status: listing.status,
      messageCount: listing.json.messages.length,
      matchedMessageId: matchedMessage?.ID ?? null,
      sample: lastListingSample,
    })

    if (!matchedMessage && attempt < 9) {
      await sleep(Math.min(1000 * (attempt + 1), 5000))
    }
  }

  let messageDetails = null
  let resetUrl = null
  let resetToken = null

  if (matchedMessage?.ID) {
    messageDetails = await requestJson(`${mailpitBase}/api/v1/message/${matchedMessage.ID}`, {
      headers: {
        authorization: basicAuthHeader,
      },
    })
    resetUrl = findResetUrl(messageDetails.json)
    resetToken = findResetToken(resetUrl)
  }

  pushStep(steps, {
    step: 'mailpit',
    status: messageDetails?.status ?? (matchedMessage ? 200 : lastListingStatus),
    ok: Boolean(matchedMessage?.ID && resetToken),
    messageId: matchedMessage?.ID ?? null,
    subject: matchedMessage?.Subject ?? null,
    resetUrl,
    resetTokenFound: Boolean(resetToken),
    attempts: mailpitAttempts,
    lastListingSample,
    messagePreview: messageDetails?.json
      ? {
          subject: messageDetails.json.Subject ?? null,
          snippet: messageDetails.json.Snippet ?? null,
          textPreview:
            typeof messageDetails.json.Text === 'string'
              ? messageDetails.json.Text.slice(0, 500)
              : null,
          htmlPreview:
            typeof messageDetails.json.HTML === 'string'
              ? messageDetails.json.HTML.slice(0, 500)
              : null,
        }
      : null,
  })

  if (resetToken) {
    const validate = await requestJson(
      `${apiBase}/v1/auth/reset-password/validate?token=${encodeURIComponent(resetToken)}`,
    )

    pushStep(steps, {
      step: 'reset-validate',
      status: validate.status,
      ok:
        validate.status === 200 &&
        validate.json?.valid === true &&
        validate.json?.provider === 'zitadel',
      response: validate.json,
    })

    const reset = await requestJson(`${apiBase}/v1/auth/reset-password`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({ token: resetToken, newPassword }),
    })

    pushStep(steps, {
      step: 'reset-password',
      status: reset.status,
      ok:
        reset.status === 200 &&
        reset.json?.message ===
          'Password has been successfully reset. Please log in with your new password.',
      response: reset.json,
    })

    const login = await requestJson(`${apiBase}/v1/auth/login`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({ email, password: newPassword }),
    })

    pushStep(steps, {
      step: 'login-new-password',
      status: login.status,
      ok: login.status === 200 && login.json?.continuation != null,
      response: login.json,
    })
  }

  const overallVerdict = steps.every((step) => step.ok) ? 'PASS' : 'FAIL'
  const report = {
    generatedAt: new Date().toISOString(),
    overallVerdict,
    apiBase,
    mailpitBase,
    testEmail: email,
    steps,
  }

  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)

  if (overallVerdict !== 'PASS') {
    process.exitCode = 1
  }
}

await main()
