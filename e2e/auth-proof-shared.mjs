export const issuedZitadelIdPattern = /^\d+$/

export const retiredManagementClientIdValues = new Set([
  '<missing>',
  'RECORD_ISOLATED_TEST_MANAGEMENT_CLIENT_ID_FROM_ZITADEL_CONSOLE',
  'user-service-management',
])

export const ownerIdentityEnvMap = {
  OWNER_E2E_EMAIL: 'email',
  OWNER_E2E_PASSWORD: 'password',
  OWNER_E2E_ZITADEL_USER_ID: 'zitadelUserId',
  OWNER_E2E_OWNER_ROLE_ID: 'ownerRoleId',
  OWNER_E2E_ORGANIZATION_ID: 'organizationId',
  OWNER_E2E_ORGANIZATION_NAME: 'organizationName',
  OWNER_E2E_RESTAURANT_ID: 'restaurantId',
  OWNER_E2E_RESTAURANT_NAME: 'restaurantName',
}

export const sharedOccupancyPortKeys = [
  'CAUPPO_HOST_PORT_POSTGRES',
  'CAUPPO_HOST_PORT_REDIS',
  'CAUPPO_HOST_PORT_RABBITMQ',
  'CAUPPO_HOST_PORT_TRAEFIK_WEB',
  'CAUPPO_HOST_PORT_ZITADEL',
  'CAUPPO_HOST_PORT_USER_SERVICE',
  'CAUPPO_HOST_PORT_FRONTEND',
]