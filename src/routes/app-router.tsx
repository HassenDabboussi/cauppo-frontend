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
import { InvitationLandingPage } from '@/pages/invitations/invitation-landing-page'
import { CashierDashboardPage } from '@/pages/cashier/cashier-dashboard-page'
import { ManagerAnalyticsPage } from '@/pages/manager/manager-analytics-page'
import { ManagerFeedbackPage } from '@/pages/manager/manager-feedback-page'
import { ManagerMenuPage } from '@/pages/manager/manager-menu-page'
import { ManagerOverviewPage } from '@/pages/manager/manager-overview-page'
import { ManagerPromotionsPage } from '@/pages/manager/manager-promotions-page'
import { ManagerSettingsPage } from '@/pages/manager/manager-settings-page'
import { ManagerStaffPage } from '@/pages/manager/manager-staff-page'
import { ManagerTablesPage } from '@/pages/manager/manager-tables-page'
import { OwnerAnalyticsPage } from '@/pages/owner/owner-analytics-page'
import { OwnerFeedbackPage } from '@/pages/owner/owner-feedback-page'
import { OwnerManagersPage } from '@/pages/owner/owner-managers-page'
import { OwnerOverviewPage } from '@/pages/owner/owner-overview-page'
import { OwnerProfilePage } from '@/pages/owner/owner-profile-page'
import { OwnerRestaurantsPage } from '@/pages/owner/owner-restaurants-page'
import { OwnerSubscriptionPage } from '@/pages/owner/owner-subscription-page'
import { OwnerTransferPage } from '@/pages/owner/owner-transfer-page'
import { KitchenDisplayPage } from '@/pages/kitchen/kitchen-display-page'
import { WaiterAssistedOrderingPage } from '@/pages/waiter/waiter-assisted-ordering-page'
import { WaiterDashboardPage } from '@/pages/waiter/waiter-dashboard-page'
import { WaiterOrdersPage } from '@/pages/waiter/waiter-orders-page'
import { WaiterProfilePage } from '@/pages/waiter/waiter-profile-page'
import {
  AppShell,
  AuthRouteShell,
  CashierRouteShell,
  CustomerRouteShell,
  KitchenRouteShell,
  ManagerRouteShell,
  OwnerRouteShell,
  WaiterRouteShell,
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
          path: 'scanner',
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
          path: 'invitation/:token',
          element: <InvitationLandingPage />,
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
          path: 'cashier',
          element: <CashierRouteShell />,
          errorElement: routeErrorElement,
          children: [
            {
              index: true,
              element: <CashierDashboardPage />,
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
              index: true,
              element: <Navigate replace to='/manager/overview' />,
              errorElement: routeErrorElement,
            },
            {
              path: 'overview',
              element: <ManagerOverviewPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'analytics',
              element: <ManagerAnalyticsPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'menu',
              element: <ManagerMenuPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'staff',
              element: <ManagerStaffPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'tables',
              element: <ManagerTablesPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'promotions',
              element: <ManagerPromotionsPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'feedback',
              element: <ManagerFeedbackPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'settings',
              element: <ManagerSettingsPage />,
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
          path: 'waiter',
          element: <WaiterRouteShell />,
          errorElement: routeErrorElement,
          children: [
            {
              index: true,
              element: <WaiterDashboardPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'orders',
              element: <WaiterOrdersPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'assist',
              element: <WaiterAssistedOrderingPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'profile',
              element: <WaiterProfilePage />,
              errorElement: routeErrorElement,
            },
          ],
        },
        {
          path: 'kitchen',
          element: <KitchenRouteShell />,
          errorElement: routeErrorElement,
          children: [
            {
              index: true,
              element: <KitchenDisplayPage />,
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
