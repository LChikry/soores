import type { Metadata } from 'next';

import { AdminUsers } from '@/components/staff/AdminUsers';
import { pickStaffMessages } from '@/components/staff/messages';
import { StaffGuard } from '@/components/staff/StaffGuard';
import { StaffHeader, StaffNav } from '@/components/staff/StaffNav';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

// Administrators: users and roles. Static shell; the list loads in the browser with the staff member's session (the API checks the role).

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary(await getRootLocale());
  return { title: dict.staff.usersTitle, robots: { index: false } };
}

export default async function Page() {
  const lang = await getRootLocale();
  const dict = await getDictionary(lang);
  const m = dict.staff;
  return (
    <section className="mx-auto grid w-full max-w-4xl gap-6 py-2">
      <StaffNav lang={lang} current="users" labels={m} />
      <StaffHeader title={m.usersTitle} intro={m.usersIntro} />
      <StaffGuard lang={lang} level="admin" deniedMessage={m.notAllowedAdmin}>
        <AdminUsers lang={lang} messages={pickStaffMessages(dict)} />
      </StaffGuard>
    </section>
  );
}
