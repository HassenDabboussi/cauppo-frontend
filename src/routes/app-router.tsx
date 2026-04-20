import { Navigate, createBrowserRouter } from 'react-router-dom'

import { RecoverableErrorShell } from '@/components/state/error-shell'
import { NotFoundShell } from '@/components/state/not-found-shell'
import { AuthErrorPage } from '@/pages/auth/auth-error-page'
import { ForgotPasswordPage } from '@/pages/auth/forgot-password-page'
import { LoginPage } from '@/pages/auth/login-page'
import { PkceCallbackPage } from '@/pages/auth/pkce-callback-page'
import { RegisterPage } from '@/pages/auth/register-page'
import { ResetPasswordPage } from '@/pages/auth/reset-password-page'
import { RolePickerPage } from '@/pages/auth/role-picker-page'
import { TablePage } from '@/pages/customer/table-page'
import { HomePage } from '@/pages/home-page'
import { ManagerOverviewPage } from '@/pages/manager/manager-overview-page'
import { OwnerAnalyticsPage } from '@/pages/owner/owner-analytics-page'
import { OwnerFeedbackPage } from '@/pages/owner/owner-feedback-page'
import { OwnerManagersPage } from '@/pages/owner/owner-managers-page'
import { OwnerOverviewPage } from '@/pages/owner/owner-overview-page'
import { OwnerProfilePage } from '@/pages/owner/owner-profile-page'
import { OwnerRestaurantsPage } from '@/pages/owner/owner-restaurants-page'
import { OwnerSubscriptionPage } from '@/pages/owner/owner-subscription-page'
import { OwnerTransferPage } from '@/pages/owner/owner-transfer-page'
import {
  AppShell,
  AuthRouteShell,
  CustomerRouteShell,
  ManagerRouteShell,
  OwnerRouteShell,
} from '@/routes/route-shell'

const routeErrorElement = <RecoverableErrorShell />

export const appRouter = createBrowserRouter(
  [
    {
      path: '/',
      element: <AppShell />,
      errorElement: routeErrorElement,
      children: [
        {
          index: true,
          element: <HomePage />,
          errorElement: routeErrorElement,
        },
        {
          path: 'forgot-password',
          element: <ForgotPasswordPage />,
          errorElement: routeErrorElement,
        },
        {
          path: 'reset-password',
          element: <ResetPasswordPage />,
          errorElement: routeErrorElement,
        },
        {
          path: 'auth/callback',
          element: <PkceCallbackPage />,
          errorElement: routeErrorElement,
        },
        {
          path: 'auth/error',
          element: <AuthErrorPage />,
          errorElement: routeErrorElement,
        },
        {
          element: <AuthRouteShell />,
          errorElement: routeErrorElement,
          children: [
            {
              path: 'login',
              element: <LoginPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'register',
              element: <RegisterPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'role-picker',
              element: <RolePickerPage />,
              errorElement: routeErrorElement,
            },
          ],
        },
        {
          element: <CustomerRouteShell />,
          errorElement: routeErrorElement,
          children: [
            {
              path: 'table/:tableId',
              element: <TablePage />,
              errorElement: routeErrorElement,
            },
          ],
        },
        {
          path: 'manager',
          element: <ManagerRouteShell />,
          errorElement: routeErrorElement,
          children: [
            {
              path: 'overview',
              element: <ManagerOverviewPage />,
              errorElement: routeErrorElement,
            },
          ],
        },
        {
          path: 'owner',
          element: <OwnerRouteShell />,
          errorElement: routeErrorElement,
          children: [
            {
              index: true,
              element: <OwnerOverviewPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'overview',
              element: <Navigate replace to='/owner' />,
              errorElement: routeErrorElement,
            },
            {
              path: 'analytics',
              element: <OwnerAnalyticsPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'restaurants',
              element: <OwnerRestaurantsPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'managers',
              element: <OwnerManagersPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'feedback',
              element: <OwnerFeedbackPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'profile',
              element: <OwnerProfilePage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'subscription',
              element: <OwnerSubscriptionPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'transfer',
              element: <OwnerTransferPage />,
              errorElement: routeErrorElement,
            },
          ],
        },
        {
          path: '*',
          element: <NotFoundShell />,
        },
      ],
    },
  ],
  {
    future: {
      v7_relativeSplatPath: true,
    },
  },
)
