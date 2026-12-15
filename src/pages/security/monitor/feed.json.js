import { jsonFeed } from '../../../lib/monitor-feeds.js';
export const GET = () => jsonFeed('en', 'security');
