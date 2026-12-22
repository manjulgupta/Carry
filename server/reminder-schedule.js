import crypto from 'node:crypto';

// Times are in each user's local timezone and must match the UI in NotificationSheet.tsx.
const reminders = [
  { kind: 'morning', time: '9:00AM', title: 'Today’s tasks', body: 'Glance at today’s listed tasks and choose your first step.' },
  { kind: 'log', time: '5:00PM', title: 'Log your work', body: 'Take a moment to log what you worked on today.' },
  { kind: 'plan', time: '9:00PM', title: 'Tomorrow’s plan', body: 'Review tomorrow’s plans and set your first step.' },
];

// Stable per UTC day and reminder, so retries cannot create duplicate messages.
function idempotencyKey(day, kind) {
  const bytes = crypto.createHash('sha256').update('carry:' + day + ':' + kind).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = bytes.toString('hex');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export async function runReminderSchedule() {
  const appId = process.env.VITE_ONESIGNAL_APP_ID;
  const apiKey = process.env.ONESIGNAL_REST_API_KEY;
  if (!appId || !apiKey) throw new Error('OneSignal is not configured (missing VITE_ONESIGNAL_APP_ID or ONESIGNAL_REST_API_KEY)');
  const day = new Date().toISOString().slice(0, 10);
  const origin = process.env.CARRY_PUBLIC_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : 'https://carry-teal.vercel.app');

  const settled = await Promise.allSettled(reminders.map(async reminder => {
    const response = await fetch('https://api.onesignal.com/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Key ' + apiKey },
      body: JSON.stringify({
        app_id: appId,
        idempotency_key: idempotencyKey(day, reminder.kind),
        target_channel: 'push',
        isAnyWeb: true,
        filters: [{ field: 'tag', key: 'carry_' + reminder.kind, relation: '=', value: '1' }],
        headings: { en: 'Carry · ' + reminder.title },
        contents: { en: reminder.body },
        url: origin + '/app',
        chrome_web_icon: origin + '/icons/web-app-manifest-192x192.png',
        firefox_icon: origin + '/icons/web-app-manifest-192x192.png',
        delayed_option: 'timezone',
        delivery_time_of_day: reminder.time,
        throttle_rate_per_minute: 0,
      }),
      signal: AbortSignal.timeout(12000),
    });

    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }

    if (!response.ok) {
      const detail = data?.errors ? JSON.stringify(data.errors) : (data?.error || text || 'unknown error');
      throw new Error(`${reminder.kind} reminder failed (${response.status}): ${detail}`);
    }

    // OneSignal may return no message ID when there are no matching subscribers.
    return { kind: reminder.kind, id: data?.id || null, skipped: !data?.id };
  }));

  const failures = settled.filter(r => r.status === 'rejected').map(r => r.reason);
  if (failures.length > 0) {
    throw new Error(failures.map(f => (f instanceof Error ? f.message : String(f))).join('; '));
  }

  return settled.map(r => r.value);
}
