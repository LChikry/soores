import { PrivateContent } from '@/components/content-page/PrivateContent';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

// Drafts and removed guides are "not found" for the server, which reads the API without cookies. Their author
// and moderators still see them: the browser asks again with their session.
export default async function GuideNotFound() {
  const lang = await getRootLocale();
  return <PrivateContent kind="guide" lang={lang} dict={await getDictionary(lang)} />;
}
