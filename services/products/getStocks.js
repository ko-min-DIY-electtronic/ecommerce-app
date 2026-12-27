import api from '../api';

export interface StockItem {
  _id: string;
  name: string;
  productCode: string;
  retailQuantity: number;
  retailUnitPrice: number;
  wholeSale: Array<{
    wholeSaleQuantity: number,
    wholeSaleUnitPrice: number,
    _id: string,
  }>;
  stockQuantity: number;
  unitWeight: number;
  weightUnit: string;
  onSale: boolean;
  saleType: string;
  limitedSaleQuantity: number;
  category: string;
  description: string;
  percentageChangeHistory: number;
  images: Array<{
    _id: string,
    url: string,
    spaceKey: string,
  }>;
  isDeleted: boolean;
  updatedAt: string;
  deletedAt: string | null;
  percentageChangeAt: string | null;
  createdAt: string;
  __v: number;
}

export interface StocksResponse {
  success: boolean;
  message: string;
  data: StockItem[];
  pagination?: { page: number; totalPages: number; totalCount: number; hasNextPage: boolean };
}

export interface SearchParams {
  name?: string;
  category?: string;
}

const handleGetStocks = async (
  searchParams: SearchParams = {},
  { page, limit, signal }: { page?: number; limit?: number; signal?: AbortSignal } = {}
): Promise<StocksResponse> => {
  try {
    const params = new URLSearchParams();

    // saleType is always "regular" as constant
    params.append('saleType', 'regular');

    // Add category if provided
    if (searchParams.category) {
      params.append('category', searchParams.category);
    }

    // Add name if provided
    if (searchParams.name) {
      params.append('name', searchParams.name);
    }

    if (page) params.append('page', String(page));
    if (limit) params.append('limit', String(limit));

    const response = await api.get(
      `/api/v1/stocks/filter/advanced?${params.toString()}`, { signal }
    );

    // Handle the new response structure: response.data.data.stocks
    const stocks =
      response.data?.data?.stocks ?? response.data?.stocks ?? response.data?.data ?? response.data;
    if (response.data?.success === false || !Array.isArray(stocks)) {
      throw new Error(response.data?.message || 'Invalid stock results');
    }

    return {
      success: true,
      message: response.data?.message || 'Stocks retrieved successfully.',
      data: stocks,
      pagination: response.data?.pagination ?? response.data?.data?.pagination,
    };
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        'Failed to get stocks',
      data: [],
    };
  }
};

export default handleGetStocks;
