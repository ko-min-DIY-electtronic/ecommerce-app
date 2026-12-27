import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useCatalog } from '../hooks/useCatalog';
import { scheduleSearch, searchSource } from '../utils/searchTiming.mjs';
import SearchProductGrid from '../components/SearchProductGrid';
import Navbar from './components/Navbar';

export default function Search() {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTerm, setActiveTerm] = useState('');
  const client = useQueryClient();
  const insets = useSafeAreaInsets();
  const tabBarHeight = 60 + insets.bottom + 16;
  const searchInputRef = useRef(null);
  const term = searchQuery.trim();
  const hasSearched = Boolean(term);
  const ready = hasSearched && term === activeTerm;

  useLayoutEffect(() => scheduleSearch(client, term, setActiveTerm), [client, term]);

  // Changing the key detaches stale results while the next term is pending.
  const { products, total, isLoading, error, refetch, loadMore, footer } =
    useCatalog(searchSource(ready ? term : ''), { enabled: ready });
  const searchResults = ready ? products : [];
  const isSearching = hasSearched && (!ready || isLoading);

  // Focus search input when component mounts
  useEffect(() => {
    // Small delay to ensure the component is fully rendered
    const timer = setTimeout(() => {
      if (searchInputRef.current) {
        searchInputRef.current.focus();
      }
    }, 100);

    return () => clearTimeout(timer);
  }, []);

  const handleClearSearch = () => setSearchQuery('');

  const renderEmptyState = () => {
    if (isSearching) {
      return (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color="#666666" />
          <Text style={styles.emptyText}>ရှာဖွေနေသည်...</Text>
        </View>
      );
    }

    if (ready && error) {
      return (
        <TouchableOpacity style={styles.emptyContainer} onPress={() => refetch()}>
          <Text style={styles.emptyText}>ပြန်လည်ကြိုးစားမယ်</Text>
        </TouchableOpacity>
      );
    }

    if (hasSearched && searchResults.length === 0) {
      return (
        <View style={styles.emptyContainer}>
          <Ionicons name="search-outline" size={60} color="#CCCCCC" />
          <Text style={styles.emptyText}>ရှာဖွေမှုရလဒ်မရှိပါ</Text>
          <Text style={styles.emptySubtext}>
            အခြားစကားလုံးများဖြင့် ပြန်လည်ရှာဖွေကြည့်ပါ
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="search-outline" size={60} color="#CCCCCC" />
        <Text style={styles.emptyText}>
          လိုချင်တဲ့ ပစ္စည်းတွေ ရှာမယ်
        </Text>
        <Text style={styles.emptySubtext}>
          ပစ္စည်းရဲ့ နာမည် (သို့) စကားလုံး အချို့ကို ရိုက်ပြီးရှာနိုင်ပါတယ်
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.stickyNavbar, { top: insets.top }]}>
        <Navbar title="ပစ္စည်း တွေရှာမယ်" />
      </View>

      <View style={[styles.content, { paddingTop: 80 + insets.top }]}>
        {/* Search Bar */}
        <View style={styles.searchSection}>
          <View style={styles.searchBar} pointerEvents="box-none">
            <Ionicons name="search" size={20} color="#666666" />
            <TextInput
              ref={searchInputRef}
              style={styles.searchInput}
              placeholder="လိုချင်တဲ့ ပစ္စည်းတွေ ရှာမယ်"
              placeholderTextColor="#666666"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus={true}
              editable={true}
              returnKeyType="search"
              selectTextOnFocus={false}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={handleClearSearch}>
                <Ionicons name="close-circle" size={20} color="#666666" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Search Results */}
        {hasSearched && searchResults.length > 0 && (
          <View style={styles.resultsHeader}>
            <Text style={styles.resultsTitle}>
              {total} ခု ရှာတွေ့ပါပြီ
            </Text>
          </View>
        )}

        {/* Product List or Empty State */}
        {hasSearched && searchResults.length > 0 ? (
          <SearchProductGrid
            products={searchResults}
            loadMore={loadMore}
            loading={footer.loading}
            retry={footer.retry}
            paddingBottom={tabBarHeight}
          />
        ) : (
          <View style={styles.emptyStateContainer}>{renderEmptyState()}</View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  stickyNavbar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
  },
  searchSection: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 50,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: '#000000',
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  resultsHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  resultsTitle: {
    fontSize: 14,
    color: '#666666',
    fontWeight: '500',
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000000',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666666',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
});

