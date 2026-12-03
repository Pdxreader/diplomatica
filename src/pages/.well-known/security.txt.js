// RFC 9116 security contact. Only built when a contact address is set.
import { SITE } from '../../lib/data.js';
import { CONTACT_EMAIL } from '../../lib/seo.js';

export function GET() {
  // Valid for 180 days from the build; every deploy renews it.
  const expires = new Date(Date.now() + 180 * 864e5).toISOString().replace(/\.\d+Z$/, 'Z');
  const body = CONTACT_EMAIL
    ? `Contact: mailto:${CONTACT_EMAIL}\nExpires: ${expires}\nPreferred-Languages: en\nCanonical: ${SITE}/.well-known/security.txt\nPolicy: ${SITE}/terms/\n`
    : `# No security contact has been published yet.\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
