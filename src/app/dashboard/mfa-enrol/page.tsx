import { redirect } from 'next/navigation';

// Two-step verification now lives on My profile. Keep this path working for old links.
export default function MfaEnrolPage({ searchParams }: { searchParams: { mandatory?: string } }) {
  redirect(searchParams.mandatory === '1' ? '/dashboard/profile?mfa=required#two-step' : '/dashboard/profile#two-step');
}
