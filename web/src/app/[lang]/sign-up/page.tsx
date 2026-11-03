import { ComingSoon, comingSoonMetadata } from '@/components/common/ComingSoon';
import { getLocale } from '@/i18n/params';

export const generateMetadata = comingSoonMetadata;

export default async function SignUpPage({ params }: PageProps<'/[lang]/sign-up'>) {
  return <ComingSoon lang={await getLocale(params)} />;
}
