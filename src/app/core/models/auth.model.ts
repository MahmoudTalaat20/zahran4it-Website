export const AUTH_APP_ID = 1 as const;

export interface IsUsernameExistRequest {
  username: string;
  appId: number;
}

export interface RegisterRequest {
  fullName: string;
  mobile: string;
  mobile2: string | null;
  password: string;
  username: string;
  email: string;
  defaultLang: string;
  photoURL: string | null;
  governmentId: number;
  cityId: number;
  address: string;
}

export interface LoginRequest {
  mobile: string;
  password: string;
}

export interface SendOtpRequest {
  email: string;
  isForRegister: boolean;
}

export interface ValidateOtpRequest {
  email: string;
  otp: string;
}

export interface ForgetPasswordRequest {
  email: string;
  otp: string;
  newPassword: string;
  confirmPass: string;
}

export interface ChangePasswordRequest {
  oldPassword: string;
  newPassword: string;
  confirmPass: string;
}

export interface SetLoggedInDeviceRequest {
  id: number;
  userId: number;
  deviceName: string;
  deviceType: string;
  fcm: string;
  lastLoginTime: string;
  isLogin: boolean;
  appId: number;
}

export interface GoogleLoginRequest {
  appId: number;
  idToken: string;
}

/**
 * Standard API envelope observed from /api/Auth/* endpoints
 */
export interface AuthApiResponse<T = unknown> {
  message?: string;
  data?: T;
}

/**
 * Dropdown item observed from /api/CommonData/FillGovernmentsDropdown
 */
export interface DropdownItem {
  id: number;
  name: string;
}

export interface UpdateUserProfileRequest {
  fullName: string;
  email: string;
  mobile: string;
  defaultLang?: string;
  governmentId?: number;
  cityId?: number;
  address?: string;
  addressId?: number;
}

/**
 * Client-side session representation derived from login response / user input
 */
export interface AuthUserSession {
  token: string;
  fullName?: string;
  username?: string;
  mobile?: string;
  email?: string;
  photoURL?: string;
  userId?: number;
  userTypeId?: number;
  isAdmin?: boolean;
  deviceId?: number;
  defaultLang?: string;
  isInTop?: boolean;
  governmentId?: number;
  cityId?: number;
  address?: string;
  raw?: unknown;
}
