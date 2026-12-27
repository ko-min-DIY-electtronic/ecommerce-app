import api from '../api';

const handleGetDiscountedProducts = async ({ page, limit, signal } = {}) => {
    try {
        const response = await api.get('/api/v1/stocks', {
          params: { isDiscounted: true, page, limit },
          signal,
        });
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            error:
                error.response?.data?.message ||
                error.message ||
                'Failed to get discounted products',
        };
    }
};

export default handleGetDiscountedProducts;
