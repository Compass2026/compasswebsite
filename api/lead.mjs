import { makeHandler } from '../lib/lead-intake.mjs';
// Vercel standalone Node Web Request/Response interface (frameworkless /api).
export default { fetch: makeHandler({ env: process.env }) };
