import { topViewport } from '@/lib/page-top';

/** Only the browser bar's colour: it matches the top of these pages. */
export const generateViewport = () => topViewport('pale');

export default function Layout({ children }: { children: React.ReactNode }) { return children; }
