import type { Locale } from '@/i18n/config';
import type { ContentCard as ContentCardData } from '@/lib/api/types';

import { ContentCard } from './ContentCard';
import { gridClassName } from './grid';
import type { CardMessages } from './messages';

/** Cards in the widest first row (4 columns): their thumbnails are above the fold on every screen. */
const FIRST_ROW = 4;

/** Every card in plain HTML: what the server sends, before ContentFeed starts virtualizing. */
export function ContentGrid({
  items,
  lang,
  dict,
  setSize,
  numbered,
}: {
  items: ContentCardData[];
  lang: Locale;
  dict: CardMessages;
  setSize: number; // -1 while more pages exist
  numbered?: boolean;
}) {
  return (
    // role="list": Safari drops list semantics from lists styled with
    // list-style: none, which Tailwind applies to every <ul>.
    <ul role="list" className={gridClassName}>
      {items.map((item, index) => (
        <li key={item.id} aria-posinset={index + 1} aria-setsize={setSize}>
          <ContentCard item={item} lang={lang} dict={dict} rank={numbered ? index + 1 : undefined} priority={index < FIRST_ROW} />
        </li>
      ))}
    </ul>
  );
}
