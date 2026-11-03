import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import type { ContentCard as ContentCardData } from '@/lib/api/types';

import { ContentCard } from './ContentCard';

// One column on phones, two on tablets, three on desktops, four from 1600 px.
export const gridClassName =
  'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 wide:grid-cols-4';

export function ContentGrid({
  items,
  lang,
  dict,
}: {
  items: ContentCardData[];
  lang: Locale;
  dict: Messages;
}) {
  return (
    // role="list": Safari drops list semantics from lists styled with
    // list-style: none, which Tailwind applies to every <ul>.
    <ul role="list" className={gridClassName}>
      {items.map((item) => (
        <li key={item.id}>
          <ContentCard item={item} lang={lang} dict={dict} />
        </li>
      ))}
    </ul>
  );
}
