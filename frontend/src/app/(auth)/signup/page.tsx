import type { Metadata } from 'next';
import { AUTH_MODE, PAGE_TITLES } from '@/constants';
import { AuthPage } from '@/views/AuthPage';

export const metadata: Metadata = { title: PAGE_TITLES.signup };

export default function Page() {
  return <AuthPage mode={AUTH_MODE.SIGNUP} />;
}
