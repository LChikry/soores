import { ComingSoon, comingSoonMetadata } from '@/components/common/ComingSoon';
import { getLocale } from '@/i18n/params';

export const generateMetadata = comingSoonMetadata;

export default async function PrivacyPage({ params }: PageProps<'/[lang]/privacy'>) {
  return <ComingSoon lang={await getLocale(params)} />;
}
