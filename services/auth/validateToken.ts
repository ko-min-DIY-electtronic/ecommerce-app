import api from '../api';

export interface ValidateTokenResponse {
  status: string;
  message: string;
  valid: boolean;
  data?: {
    userId: string;
    role: string;
    issuedAt: string;
    expiresAt: string;
    isExpired: boolean;
    timeUntilExpiry: number;
    user: {
      id: string;
      role: string;
      isActive: boolean;
    };
  };
}

export type TokenValidationResult =
  | {
      status: 'valid';
      data?: ValidateTokenResponse['data'];
    }
  | {
      status: 'invalid';
      message?: string;
    }
  | {
      status: 'network_error';
      message?: string;
    };

export const validateToken = async (): Promise<TokenValidationResult> => {
  try {
    const response = await api.post<ValidateTokenResponse>(
      '/api/v1/admin/validate'
    );
    if (response.data?.valid) {
      return {
        status: 'valid',
        data: response.data.data,
      };
    }
    return {
      status: 'invalid',
      message: response.data?.message || 'Token is invalid',
    };
  } catch (error: any) {
    const statusCode = error.response?.status;
    if (
      statusCode === 401 ||
      statusCode === 403 ||
      error.response?.data?.valid === false
    ) {
      return {
        status: 'invalid',
        message: error.response?.data?.message || 'Token expired or invalid',
      };
    }

    return {
      status: 'network_error',
      message: error.message || 'Network error while validating token',
    };
  }
};
