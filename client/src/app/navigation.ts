import type { IconName } from '../components/icons/Icon'

export interface NavItem {
  to: string
  label: string
  icon: IconName
}

/** Sidebar entries in display order. Add a page here and it appears in the sidebar. */
export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard' },
  { to: '/jobs', label: 'Jobs', icon: 'jobs' },
  { to: '/companies', label: 'Companies', icon: 'companies' },
  { to: '/pipeline', label: 'Pipeline', icon: 'pipeline' },
  { to: '/outreach', label: 'Outreach', icon: 'outreach' },
  { to: '/resumes', label: 'Resumes', icon: 'resumes' },
  { to: '/profile', label: 'Profile', icon: 'profile' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
]
