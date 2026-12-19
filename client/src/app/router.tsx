import { createBrowserRouter } from 'react-router'
import { AppShell } from './AppShell'
import { LoginPage } from '../pages/LoginPage'
import { DesignPage } from '../pages/DesignPage'
import { NotFoundPage, RouteErrorPage } from '../pages/ErrorPages'
import {
  CompaniesPage,
  CompanyDetailPage,
  DashboardPage,
  JobDetailPage,
  JobsPage,
  OutreachPage,
  PipelinePage,
  ProfilePage,
  ResumesPage,
  SettingsPage,
} from '../pages/placeholders'

/**
 * All routes. Pages inside AppShell get the sidebar and top bar.
 * Login and the design page are outside the shell.
 *
 * Route guard (redirect to /login when signed out) is added in Session 2.2.
 */
export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage />, errorElement: <RouteErrorPage /> },
  { path: '/design', element: <DesignPage />, errorElement: <RouteErrorPage /> },
  {
    path: '/',
    element: <AppShell />,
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
