import type { Metadata } from 'next';

import { ModerationQueue } from '@/components/staff/ModerationQueue';
import { pickStaffMessages } from '@/components/staff/messages';
import { StaffGuard } from '@/components/staff/StaffGuard';
import { StaffHeader, StaffNav } from '@/components/staff/StaffNav';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

// The moderation queue: open reports grouped by target. Static shell; the list loads in the browser with the staff member's session (the API checks the role).

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary(await getRootLocale());
  return { title: dict.staff.queueTitle, robots: { index: false } };
}

export default async function Page() {
  const lang = await getRootLocale();
  const dict = await getDictionary(lang);
  const m = dict.staff;
  return (
    <section className="mx-auto grid w-full max-w-4xl gap-6 py-2">
      <StaffNav lang={lang} current="queue" labels={m} />
      <StaffHeader title={m.queueTitle} intro={m.queueIntro} />
      <StaffGuard lang={lang} level="moderator" deniedMessage={m.notAllowed}>
        <ModerationQueue lang={lang} messages={pickStaffMessages(dict)} />
      </StaffGuard>
    </section>
  );
}
