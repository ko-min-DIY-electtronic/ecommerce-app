import api from '../api';

const handleGetProductsByTag = async (tag, { page, limit, signal } = {}) => {
    try {
        const response = await api.get('/api/v1/stocks', {
          params: { tags: tag, page, limit },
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
                `Failed to get products for tag: ${tag}`,
        };
    }
};

export default handleGetProductsByTag;
