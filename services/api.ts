import axios from 'axios';
import { getStoredAuthToken } from './auth/authStorage';

const API_BASE_URL = 'https://api.komindiystore.com';

const AUTH_EXEMPT_PATHS = [
  '/api/v1/login',
  '/api/v1/signup',
  '/api/v1/verify-otp',
  '/api/v1/forgot-password',
  '/api/v1/reset-password',
  '/api/v1/admin/validate',
];

type UnauthorizedHandler = () => void | Promise<void>;

let unauthorizedHandler: UnauthorizedHandler | null = null;
let isHandlingUnauthorized = false;

export const registerUnauthorizedHandler = (
  handler: UnauthorizedHandler | null
) => {
  unauthorizedHandler = handler;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  async (config) => {
    const token = await getStoredAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const requestUrl = error.config?.url || '';
    const isExemptAuthRequest = AUTH_EXEMPT_PATHS.some((path) =>
      requestUrl.includes(path)
    );

    if (
      error.response?.status === 401 &&
      !isExemptAuthRequest &&
      !isHandlingUnauthorized
    ) {
      // A late response from an old login must not sign out the current account.
      const token = await getStoredAuthToken().catch(() => null);
      if (!token || isHandlingUnauthorized || error.config?.headers?.Authorization !== 'Bearer ' + token) {
        return Promise.reject(error);
      }
      isHandlingUnauthorized = true;
      try {
        if (unauthorizedHandler) {
          await unauthorizedHandler();
        }
      } catch (handlerError) {
        console.warn('Error handling 401 unauthorized');
      } finally {
        isHandlingUnauthorized = false;
      }
    }
    return Promise.reject(error);
  }
);

export default api;
