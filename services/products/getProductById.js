import api from '../api';

const handleGetProductById = async (id, { signal } = {}) => {
  try {
    const response = await api.get(`/api/v1/stocks/${encodeURIComponent(id)}`, { signal });
    return {
      success: true,
      data: response,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      status: error.response?.status,
    };
  }
};

export default handleGetProductById;
