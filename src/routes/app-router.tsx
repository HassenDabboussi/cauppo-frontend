import { Navigate, createBrowserRouter } from 'react-router-dom'
import { lazy } from 'react'

import { RecoverableErrorShell } from '@/components/state/error-shell'
import { NotFoundShell } from '@/components/state/not-found-shell'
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
import { CustomerProfileShell } from '@/components/customer/customer-profile-shell'

const routeErrorElement = <RecoverableErrorShell />

const HomePage = lazy(() =>
  import('@/pages/home-page').then(({ HomePage }) => ({ default: HomePage })),
)
const ForgotPasswordPage = lazy(() =>
  import('@/pages/auth/forgot-password-page').then(({ ForgotPasswordPage }) => ({
    default: ForgotPasswordPage,
  })),
)
const LoginPage = lazy(() =>
  import('@/pages/auth/login-page').then(({ LoginPage }) => ({ default: LoginPage })),
)
const RegisterPage = lazy(() =>
  import('@/pages/auth/register-page').then(({ RegisterPage }) => ({
    default: RegisterPage,
  })),
)
const ResetPasswordPage = lazy(() =>
  import('@/pages/auth/reset-password-page').then(({ ResetPasswordPage }) => ({
    default: ResetPasswordPage,
  })),
)
const RolePickerPage = lazy(() =>
  import('@/pages/auth/role-picker-page').then(({ RolePickerPage }) => ({
    default: RolePickerPage,
  })),
)
const InvitationLandingPage = lazy(() =>
  import('@/pages/invitations/invitation-landing-page').then(({ InvitationLandingPage }) => ({
    default: InvitationLandingPage,
  })),
)
const CustomerScannerPage = lazy(() =>
  import('@/pages/customer/scanner-page').then(({ CustomerScannerPage }) => ({
    default: CustomerScannerPage,
  })),
)
const CustomerActiveOrderPage = lazy(() =>
  import('@/pages/customer/active-order-page').then(({ CustomerActiveOrderPage }) => ({
    default: CustomerActiveOrderPage,
  })),
)
const CustomerOrderFeedbackPage = lazy(() =>
  import('@/pages/customer/order-feedback-page').then(({ CustomerOrderFeedbackPage }) => ({
    default: CustomerOrderFeedbackPage,
  })),
)
const CustomerProfileAccountPage = lazy(() =>
  import('@/pages/customer/profile-account-page').then(({ CustomerProfileAccountPage }) => ({
    default: CustomerProfileAccountPage,
  })),
)
const CustomerProfileFeedbacksPage = lazy(() =>
  import('@/pages/customer/profile-feedbacks-page').then(({ CustomerProfileFeedbacksPage }) => ({
    default: CustomerProfileFeedbacksPage,
  })),
)
const CustomerProfileOrderDetailPage = lazy(() =>
  import('@/pages/customer/profile-order-detail-page').then(
    ({ CustomerProfileOrderDetailPage }) => ({
      default: CustomerProfileOrderDetailPage,
    }),
  ),
)
const CustomerProfileOrderHistoryPage = lazy(() =>
  import('@/pages/customer/profile-order-history-page').then(
    ({ CustomerProfileOrderHistoryPage }) => ({
      default: CustomerProfileOrderHistoryPage,
    }),
  ),
)
const CustomerProfileActiveOrdersPage = lazy(() =>
  import('@/pages/customer/profile-active-orders-page').then(
    ({ CustomerProfileActiveOrdersPage }) => ({
      default: CustomerProfileActiveOrdersPage,
    }),
  ),
)
const CustomerProfilePage = lazy(() =>
  import('@/pages/customer/profile-page').then(({ CustomerProfilePage }) => ({
    default: CustomerProfilePage,
  })),
)
const TablePage = lazy(() =>
  import('@/pages/customer/table-page').then(({ TablePage }) => ({ default: TablePage })),
)
const CashierDashboardPage = lazy(() =>
  import('@/pages/cashier/cashier-dashboard-page').then(({ CashierDashboardPage }) => ({
    default: CashierDashboardPage,
  })),
)
const CashierProfilePage = lazy(() =>
  import('@/pages/cashier/cashier-profile-page').then(({ CashierProfilePage }) => ({
    default: CashierProfilePage,
  })),
)
const ManagerAnalyticsPage = lazy(() =>
  import('@/pages/manager/manager-analytics-page').then(({ ManagerAnalyticsPage }) => ({
    default: ManagerAnalyticsPage,
  })),
)
const ManagerFeedbackPage = lazy(() =>
  import('@/pages/manager/manager-feedback-page').then(({ ManagerFeedbackPage }) => ({
    default: ManagerFeedbackPage,
  })),
)
const ManagerMenuPage = lazy(() =>
  import('@/pages/manager/manager-menu-page').then(({ ManagerMenuPage }) => ({
    default: ManagerMenuPage,
  })),
)
const ManagerOverviewPage = lazy(() =>
  import('@/pages/manager/manager-overview-page').then(({ ManagerOverviewPage }) => ({
    default: ManagerOverviewPage,
  })),
)
const ManagerProfilePage = lazy(() =>
  import('@/pages/manager/manager-profile-page').then(({ ManagerProfilePage }) => ({
    default: ManagerProfilePage,
  })),
)
const ManagerPromotionsPage = lazy(() =>
  import('@/pages/manager/manager-promotions-page').then(({ ManagerPromotionsPage }) => ({
    default: ManagerPromotionsPage,
  })),
)
const ManagerSettingsPage = lazy(() =>
  import('@/pages/manager/manager-settings-page').then(({ ManagerSettingsPage }) => ({
    default: ManagerSettingsPage,
  })),
)
const ManagerStaffPage = lazy(() =>
  import('@/pages/manager/manager-staff-page').then(({ ManagerStaffPage }) => ({
    default: ManagerStaffPage,
  })),
)
const ManagerTablesPage = lazy(() =>
  import('@/pages/manager/manager-tables-page').then(({ ManagerTablesPage }) => ({
    default: ManagerTablesPage,
  })),
)
const OwnerAnalyticsPage = lazy(() =>
  import('@/pages/owner/owner-analytics-page').then(({ OwnerAnalyticsPage }) => ({
    default: OwnerAnalyticsPage,
  })),
)
const OwnerFeedbackPage = lazy(() =>
  import('@/pages/owner/owner-feedback-page').then(({ OwnerFeedbackPage }) => ({
    default: OwnerFeedbackPage,
  })),
)
const OwnerManagersPage = lazy(() =>
  import('@/pages/owner/owner-managers-page').then(({ OwnerManagersPage }) => ({
    default: OwnerManagersPage,
  })),
)
const OwnerOverviewPage = lazy(() =>
  import('@/pages/owner/owner-overview-page').then(({ OwnerOverviewPage }) => ({
    default: OwnerOverviewPage,
  })),
)
const OwnerProfilePage = lazy(() =>
  import('@/pages/owner/owner-profile-page').then(({ OwnerProfilePage }) => ({
    default: OwnerProfilePage,
  })),
)
const OwnerRestaurantsPage = lazy(() =>
  import('@/pages/owner/owner-restaurants-page').then(({ OwnerRestaurantsPage }) => ({
    default: OwnerRestaurantsPage,
  })),
)
const OwnerSubscriptionPage = lazy(() =>
  import('@/pages/owner/owner-subscription-page').then(({ OwnerSubscriptionPage }) => ({
    default: OwnerSubscriptionPage,
  })),
)
const OwnerTransferPage = lazy(() =>
  import('@/pages/owner/owner-transfer-page').then(({ OwnerTransferPage }) => ({
    default: OwnerTransferPage,
  })),
)
const KitchenDisplayPage = lazy(() =>
  import('@/pages/kitchen/kitchen-display-page').then(({ KitchenDisplayPage }) => ({
    default: KitchenDisplayPage,
  })),
)
const WaiterAssistedOrderingPage = lazy(() =>
  import('@/pages/waiter/waiter-assisted-ordering-page').then(({ WaiterAssistedOrderingPage }) => ({
    default: WaiterAssistedOrderingPage,
  })),
)
const WaiterScannerPage = lazy(() =>
  import('@/pages/waiter/waiter-scanner-page').then(({ WaiterScannerPage }) => ({
    default: WaiterScannerPage,
  })),
)
const WaiterDashboardPage = lazy(() =>
  import('@/pages/waiter/waiter-dashboard-page').then(({ WaiterDashboardPage }) => ({
    default: WaiterDashboardPage,
  })),
)
const WaiterOrdersPage = lazy(() =>
  import('@/pages/waiter/waiter-orders-page').then(({ WaiterOrdersPage }) => ({
    default: WaiterOrdersPage,
  })),
)
const WaiterProfilePage = lazy(() =>
  import('@/pages/waiter/waiter-profile-page').then(({ WaiterProfilePage }) => ({
    default: WaiterProfilePage,
  })),
)
const WaiterOrderDetailPage = lazy(() =>
  import('@/pages/waiter/waiter-order-detail-page').then(({ WaiterOrderDetailPage }) => ({
    default: WaiterOrderDetailPage,
  })),
)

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
              path: 'scanner',
              element: <CustomerScannerPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'profile',
              element: <CustomerProfileShell />,
              errorElement: routeErrorElement,
              children: [
                {
                  index: true,
                  element: <CustomerProfilePage />,
                  errorElement: routeErrorElement,
                },
                {
                  path: 'account',
                  element: <CustomerProfileAccountPage />,
                  errorElement: routeErrorElement,
                },
                {
                  path: 'active-orders',
                  element: <CustomerProfileActiveOrdersPage />,
                  errorElement: routeErrorElement,
                },
                {
                  path: 'orders',
                  element: <CustomerProfileOrderHistoryPage />,
                  errorElement: routeErrorElement,
                },
                {
                  path: 'orders/:orderId',
                  element: <CustomerProfileOrderDetailPage />,
                  errorElement: routeErrorElement,
                },
                {
                  path: 'feedbacks',
                  element: <CustomerProfileFeedbacksPage />,
                  errorElement: routeErrorElement,
                },
              ],
            },
            {
              path: 'order/:orderId',
              element: <CustomerActiveOrderPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'order/:orderId/feedback',
              element: <CustomerOrderFeedbackPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'table/:tableId',
              element: <Navigate replace to='menu' />,
              errorElement: routeErrorElement,
            },
            {
              path: 'table/:tableId/menu',
              element: <TablePage view='menu' />,
              errorElement: routeErrorElement,
            },
            {
              path: 'table/:tableId/cart',
              element: <TablePage view='cart' />,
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
            {
              path: 'profile',
              element: <CashierProfilePage />,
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
              path: 'profile',
              element: <ManagerProfilePage />,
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
              path: 'orders/:orderId',
              element: <WaiterOrderDetailPage />,
              errorElement: routeErrorElement,
            },
            {
              path: 'scan',
              element: <WaiterScannerPage />,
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
