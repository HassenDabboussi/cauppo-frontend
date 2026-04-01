import type { CanonicalErrorResponse } from "./error.contract";

export type AuthRole =
  | "CUSTOMER"
  | "WAITER"
  | "CHEF"
  | "CASHIER"
  | "MANAGER"
  | "OWNER";

export type AuthSex = "MALE" | "FEMALE";

export interface AuthUserSummary {
  id: string;
  name: string;
  email: string;
  username: string;
}

export interface RolePayload {
  roleId: string;
  role: AuthRole;
  contextId: string | null;
  contextName: string | null;
}

export interface AuthRegisterRequest {
  body: {
    name: string;
    email: string;
    password: string;
    sex?: AuthSex;
    birthDate?: string;
    province?: string;
  };
}

export interface AuthRegisterSuccessResponse {
  id: string;
  name: string;
  email: string;
  username: string;
  role: "CUSTOMER";
  sex?: AuthSex | null;
  birthDate?: string | null;
  province?: string | null;
  age?: number | null;
  createdAt: string;
}

export interface AuthLoginRequest {
  body: {
    email: string;
    password: string;
  };
}

export interface AuthLoginBaseSuccessResponse {
  expiresIn: number;
  tokenType: "Bearer";
  user: AuthUserSummary;
  roles: ReadonlyArray<RolePayload>;
}

export interface AuthLoginRoleSelectionSuccessResponse
  extends AuthLoginBaseSuccessResponse {
  tempToken: string;
  requiresRoleSelection: true;
}

export interface AuthLoginAuthenticatedSuccessResponse
  extends AuthLoginBaseSuccessResponse {
  accessToken: string;
  refreshToken: string;
  selectedRole: RolePayload;
  requiresRoleSelection: false;
}

export type AuthLoginSuccessResponse =
  | AuthLoginRoleSelectionSuccessResponse
  | AuthLoginAuthenticatedSuccessResponse;

export interface AuthSelectRoleRequest {
  headers: {
    authorization: string;
  };
  body: {
    roleId: string;
  };
}

export interface AuthSelectRoleSuccessResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: "Bearer";
  selectedRole: RolePayload;
}

export interface AuthMyRolesRequest {
  headers: {
    authorization: string;
  };
}

export interface AuthSessionRolePayload extends RolePayload {
  isActive: boolean;
  createdAt: string;
}

export interface AuthMyRolesSuccessResponse {
  userId: string;
  email: string;
  roles: ReadonlyArray<AuthSessionRolePayload>;
  currentRole: RolePayload;
}

export interface AuthRefreshRequest {
  body: {
    refreshToken: string;
  };
}

export interface AuthRefreshSuccessResponse {
  accessToken: string;
  expiresIn: number;
  tokenType: "Bearer";
}

export interface AuthLogoutRequest {
  headers: {
    authorization: string;
  };
}

export interface AuthLogoutSuccessResponse {
  message: string;
}

export type AuthErrorResponse = CanonicalErrorResponse;

export const CONTRACT_NOTES = [
  "docs/api-contracts.md v0.5.1 defines register success as a top-level user projection, not a nested user object.",
  "The login discriminated union uses requiresRoleSelection as the wire-level discriminator: true yields tempToken for role selection, false yields accessToken and refreshToken for an authenticated session.",
  "Role payloads in the auth docs include contextId in addition to roleId, role, and contextName; the task summary omitted contextId.",
  "POST /v1/auth/select-role returns selectedRole metadata and tokens, not a nested user object.",
  "POST /v1/auth/refresh documents accessToken, expiresIn, and tokenType only; the task summary's refreshed refreshToken is not present in the API baseline.",
  "POST /v1/auth/logout documents 200 with a message body in the API baseline, while the task brief describes 204 No Content.",
].join(" ");