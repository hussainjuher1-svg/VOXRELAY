// Optional transactional email dispatch via Resend.
// Returns { dispatched: true } when RESEND_API_KEY and a valid EMAIL_FROM are configured
// and the API accepts the message; safely returns { dispatched: false } otherwise.

export async function sendTransactionalEmail({ to, subject, text, html }) {
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  const from = String(process.env.EMAIL_FROM || '').trim();
  if (!apiKey || !from || /\.example(?:>|\s|$)/i.test(from)) {
    return { dispatched: false, reason: 'unconfigured' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: Array.isArray(to) ? to : [to],
        subject,
        text,
        html,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { dispatched: false, reason: `http_${res.status}` };
    }
    return { dispatched: true };
  } catch {
    return { dispatched: false, reason: 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}
