import api from '../api';

export interface UserAddress {
  _id: string;
  userId: string | { _id: string };
  note: string;
  address: string;
  city: string;
  township: string;
  __v: number;
}

interface AddressListResponse {
  success: boolean;
  data: UserAddress[] | { userAddressInfo: UserAddress[] };
}

export const getUserAddresses = async (): Promise<AddressListResponse> => {
  const response = await api.get('/api/v1/addresses');
  return response.data;
};
