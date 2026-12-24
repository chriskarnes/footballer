/**
 * Where the marketing site's home is. It's / only on train.futbol itself; on
 * localhost and preview addresses / is the app, and the site's home is /site.
 * Decided when the site is built, not on each visit, so the pages can be
 * static: the production build is the one train.futbol serves.
 */
export const SITE_HOME = process.env.VERCEL_ENV === 'production' ? '/' : '/site';
