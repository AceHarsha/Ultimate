import { Client, Receiver } from '@upstash/qstash';

export function isQStashConfigured() {
  return Boolean(process.env.QSTASH_TOKEN);
}

export function getQStashClient() {
  if (!isQStashConfigured()) return null;
  return new Client({ token: process.env.QSTASH_TOKEN });
}

/**
 * Verifies an incoming background job request came from either:
 *  - Vercel Cron (Authorization: Bearer <CRON_SECRET>)
 *  - Upstash QStash (Upstash-Signature HMAC verified via Receiver)
 */
export async function verifyJobAuthorization(request, rawBody = '') {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization') || '';

  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return { authorized: true, source: 'cron' };
  }

  const signature = request.headers.get('upstash-signature');
  const currentKey = process.env.QSTASH_CURRENT_SIGNING_KEY;
  const nextKey = process.env.QSTASH_NEXT_SIGNING_KEY;

  if (signature && currentKey && nextKey) {
    try {
      const receiver = new Receiver({
        currentSigningKey: currentKey,
        nextSigningKey: nextKey,
      });
      const valid = await receiver.verify({
        signature,
        body: rawBody,
        url: request.url,
      });
      if (valid) return { authorized: true, source: 'qstash' };
    } catch (err) {
      console.error('QStash signature verification failed:', err);
      return { authorized: false, reason: 'Invalid QStash signature' };
    }
  }

  return { authorized: false, reason: 'Unauthorized job invocation' };
}
