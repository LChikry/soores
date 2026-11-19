import type { Metadata } from 'next';

import { Blocklist } from '@/components/staff/Blocklist';
import { pickStaffMessages } from '@/components/staff/messages';
import { StaffGuard } from '@/components/staff/StaffGuard';
import { StaffHeader, StaffNav } from '@/components/staff/StaffNav';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

// The URL and website blocklist. Static shell; the list loads in the browser with the staff member's session (the API checks the role).

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary(await getRootLocale());
  return { title: dict.staff.blocklistTitle, robots: { index: false } };
}

export default async function Page() {
  const lang = await getRootLocale();
  const dict = await getDictionary(lang);
  const m = dict.staff;
  return (
    <section className="mx-auto grid w-full max-w-4xl gap-6 py-2">
      <StaffNav lang={lang} current="blocklist" labels={m} />
      <StaffHeader title={m.blocklistTitle} intro={m.blocklistIntro} />
      <StaffGuard lang={lang} level="moderator" deniedMessage={m.notAllowed}>
        <Blocklist lang={lang} messages={pickStaffMessages(dict)} />
      </StaffGuard>
    </section>
  );
}
