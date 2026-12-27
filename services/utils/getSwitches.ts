import api from '../api';

export const getSwitches = async () => {
  const response = await api.get('/api/v1/switches');
  return response.data;
};
