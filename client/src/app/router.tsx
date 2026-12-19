import { createBrowserRouter } from 'react-router'
import { AppShell } from './AppShell'
import { RequireAuth } from './RequireAuth'
import { LoginPage } from '../pages/LoginPage'
import { DesignPage } from '../pages/DesignPage'
import { DashboardPage } from '../pages/dashboard/DashboardPage'
import { PipelinePage } from '../pages/pipeline/PipelinePage'
import { OutreachPage } from '../pages/outreach/OutreachPage'
import { ResumesPage } from '../pages/resumes/ResumesPage'
import { ProfilePage } from '../pages/profile/ProfilePage'
import { SettingsPage } from '../pages/settings/SettingsPage'
import { NotFoundPage, RouteErrorPage } from '../pages/ErrorPages'
import { CompaniesPage } from '../pages/companies/CompaniesPage'
import { CompanyDetailPage } from '../pages/companies/CompanyDetailPage'
import { JobDetailPage } from '../pages/jobs/JobDetailPage'
import { JobsPage } from '../pages/jobs/JobsPage'

/**
 * All routes. Pages inside AppShell get the sidebar and top bar.
 * Login and the design page are outside the shell.
 *
 * Pages inside AppShell require a signed-in user (RequireAuth).
 */
export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage />, errorElement: <RouteErrorPage /> },
  { path: '/design', element: <DesignPage />, errorElement: <RouteErrorPage /> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'jobs', element: <JobsPage /> },
      { path: 'jobs/:jobId', element: <JobDetailPage /> },
      { path: 'companies', element: <CompaniesPage /> },
      { path: 'companies/:companyId', element: <CompanyDetailPage /> },
      { path: 'pipeline', element: <PipelinePage /> },
      { path: 'outreach', element: <OutreachPage /> },
      { path: 'resumes', element: <ResumesPage /> },
      { path: 'profile', element: <ProfilePage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
