import getDiscountedProducts from './getDiscountedProducts';
import getProductsByTag from './getProductsByTag';

export default function getByTag(tag, options) {
  return tag === 'discount'
    ? getDiscountedProducts(options)
    : getProductsByTag(tag, options);
}
