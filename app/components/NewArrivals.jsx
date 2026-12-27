import React from 'react';
import { router } from 'expo-router';
import ProductSection from './ProductSection';

export default function NewArrivals({ refreshTrigger, onLoadingChange }) {
  return (
    <ProductSection
      title="အသစ်ရောက် ပစ္စည်းများ"
      source={['arrivals']}
      onSeeAllPress={() => router.push('/(tabs)/search')}
      refreshTrigger={refreshTrigger}
      onLoadingChange={onLoadingChange}
    />
  );
}
