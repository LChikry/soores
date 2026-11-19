import type { Metadata } from 'next';

import { AuditLog } from '@/components/staff/AuditLog';
import { pickStaffMessages } from '@/components/staff/messages';
import { StaffGuard } from '@/components/staff/StaffGuard';
import { StaffHeader, StaffNav } from '@/components/staff/StaffNav';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

// The audit log of moderator actions. Static shell; the list loads in the browser with the staff member's session (the API checks the role).

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary(await getRootLocale());
  return { title: dict.staff.auditTitle, robots: { index: false } };
}

export default async function Page() {
  const lang = await getRootLocale();
  const dict = await getDictionary(lang);
  const m = dict.staff;
  return (
    <section className="mx-auto grid w-full max-w-4xl gap-6 py-2">
      <StaffNav lang={lang} current="audit" labels={m} />
      <StaffHeader title={m.auditTitle} intro={m.auditIntro} />
      <StaffGuard lang={lang} level="moderator" deniedMessage={m.notAllowed}>
        <AuditLog lang={lang} messages={pickStaffMessages(dict)} />
      </StaffGuard>
    </section>
  );
}
