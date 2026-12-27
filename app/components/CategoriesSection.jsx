import React, { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { router } from 'expo-router';
import { useCategories } from '../../hooks/useCatalog';
import colors from '../../constants/colors';
import Button from './Button';

// --- Sub-components ---

const CategoryItem = ({ name, slug }) => {
  const handlePress = useCallback(() => {
    router.push(`/collection/${slug}`);
  }, [slug]);

  return (
    <TouchableOpacity style={styles.categoryButton} onPress={handlePress}>
      <Text style={styles.categoryButtonText}>{name} များ</Text>
    </TouchableOpacity>
  );
};

// --- Main Component ---

export default function CategoriesSection() {
  const { data, isLoading } = useCategories();
  const categories = data?.slice(0, 10);

  if (!isLoading && !categories?.length) return null;

  return (
    <View style={styles.section}>
      <View style={styles.categoriesHeader}>
        <Text style={styles.sectionTitle}>ပစ္စည်းအမျိူးအစားများ</Text>
        <Button
          title="အားလုံးကြည့်မယ်"
          onPress={() => router.push('/categories')}
          variant="outline"
          size="medium"
        />
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.white} />
          <Text style={styles.loadingText}>ခနစောင့်ပါ...</Text>
        </View>
      ) : (
        <FlatList
          horizontal
          data={categories}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => <CategoryItem name={item.name} slug={item.name} />}
          initialNumToRender={4}
          windowSize={3}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesScrollContainer}
          style={styles.categoriesScrollView}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingVertical: 24,
    backgroundColor: '#0B231C',
  },
  categoriesHeader: {
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    color: colors.text.light,
    fontFamily: 'NotoSansMyanmar-Regular',
    textShadowColor: 'rgba(255, 255, 255, 0.4)',
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 1,
    flex: 1,
  },
  categoriesScrollView: {
    flexGrow: 0,
  },
  categoriesScrollContainer: {
    paddingHorizontal: 20,
    gap: 12,
  },
  categoryButton: {
    backgroundColor: colors.background.primary,
    minWidth: 126,
    paddingHorizontal: 24,
    height: 62,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryButtonText: {
    fontSize: 14,
    fontFamily: 'NotoSansMyanmar-Regular',
    fontWeight: '700',
    // Subtle shadow for Myanmar text clarity
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 0.5 },
    textShadowRadius: 1,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  loadingText: {
    color: colors.white,
    fontSize: 14,
    fontFamily: 'NotoSansMyanmar-Regular',
    marginLeft: 12,
  },
  errorContainer: {
    paddingVertical: 12,
  },
  errorText: {
    color: colors.error.light,
    fontSize: 14,
    fontFamily: 'NotoSansMyanmar-Regular',
  },
});
