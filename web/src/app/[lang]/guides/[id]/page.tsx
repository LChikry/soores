import { ComingSoon, comingSoonMetadata } from '@/components/common/ComingSoon';
import { getLocale } from '@/i18n/params';
import { getExploreContents } from '@/lib/api/contents';

// Cache Components prerenders dynamic segments only for known values; without
// them the rail's usePathname() has no URL to work with at build time.
export async function generateStaticParams() {
  const items = await getExploreContents();
  return items.filter((item) => item.type === 'guide').map((item) => ({ id: item.id }));
}

export const generateMetadata = comingSoonMetadata;

// Placeholder: the detail page isn't built yet, so `id` is not used.
export default async function GuidePage({ params }: PageProps<'/[lang]/guides/[id]'>) {
  return <ComingSoon lang={await getLocale(params)} />;
}
