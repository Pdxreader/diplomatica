import { rssFeed } from '../../../lib/monitor-feeds.js';
export const GET = () => rssFeed('en', 'security');
