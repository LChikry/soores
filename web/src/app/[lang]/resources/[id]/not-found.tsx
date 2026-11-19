import { PrivateContent } from '@/components/content-page/PrivateContent';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

// A removed resource is "not found" for the server, which reads the API without cookies. Its contributor and
// moderators still see it: the browser asks again with their session.
export default async function ResourceNotFound() {
  const lang = await getRootLocale();
  return <PrivateContent kind="resource" lang={lang} dict={await getDictionary(lang)} />;
}
