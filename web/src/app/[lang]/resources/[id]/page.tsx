import { ComingSoon, comingSoonMetadata } from '@/components/common/ComingSoon';
import { getRootLocale } from '@/i18n/params';

// Cache Components needs one sample value to validate the route at build time;
// every real id is rendered when requested.
export async function generateStaticParams() {
  return [{ id: 'sample' }];
}

export const generateMetadata = comingSoonMetadata;

// Placeholder: the detail page isn't built yet, so `id` is not used.
export default async function ResourcePage() {
  return <ComingSoon lang={await getRootLocale()} />;
}
