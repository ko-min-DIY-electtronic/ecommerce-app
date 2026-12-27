import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from '@react-navigation/native';
import lookup from '../services/products/getProductById';
import { detailOptions } from '../utils/productDetail.mjs';

export function useProductDetail(code) {
  const focused = useIsFocused();
  const options = detailOptions(code, lookup);
  return useQuery({ ...options, enabled: focused && options.enabled });
}
