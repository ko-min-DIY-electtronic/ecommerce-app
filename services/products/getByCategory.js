import api from '../api';

const handleGetByCategory = async (category, { page, limit, signal } = {}) => {
  try {
    const response = await api.get('/api/v1/stocks/categories', {
      params: { category, page, limit },
      signal,
    });
    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
};

export default handleGetByCategory;
