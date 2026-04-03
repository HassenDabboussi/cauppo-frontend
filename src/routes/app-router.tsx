import { Navigate, createBrowserRouter } from 'react-router-dom'

import { RecoverableErrorShell } from '@/components/state/error-shell'
import { NotFoundShell } from '@/components/state/not-found-shell'
import { ForgotPasswordPage } from '@/pages/auth/forgot-password-page'
import { LoginPage } from '@/pages/auth/login-page'
import { RegisterPage } from '@/pages/auth/register-page'
import { ResetPasswordPage } from '@/pages/auth/reset-password-page'
import { RolePickerPage } from '@/pages/auth/role-picker-page'
import { TablePage } from '@/pages/customer/table-page'
import { HomePage } from '@/pages/home-page'
import { ManagerOverviewPage } from '@/pages/manager/manager-overview-page'
import { OwnerOverviewPage } from '@/pages/owner/owner-overview-page'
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
              path: 'overview',
              element: <OwnerOverviewPage />,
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
