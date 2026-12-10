import { Platform, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import Feather from '@expo/vector-icons/Feather';

import type { BottomTabBarProps } from 'expo-router/js-tabs';

type CustomTabBarProps = BottomTabBarProps & {
  totalItems: number;
};

const CustomTabBar: React.FC<CustomTabBarProps> = ({
  state,
  descriptors,
  emitter,
  navigateToTab,
  totalItems,
}) => {
  const insets = useSafeAreaInsets();
  // Web safe areas are already applied to #root in global.css.
  const nativeInsets = Platform.OS === 'web' ? { bottom: 0, left: 0, right: 0 } : insets;
  return (
    <View style={[
      styles.space,
      { paddingBottom: nativeInsets.bottom + 10, paddingLeft: nativeInsets.left, paddingRight: nativeInsets.right },
    ]}>
      <View style={styles.container}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label =
            options.tabBarLabel !== undefined
              ? options.tabBarLabel
              : options.title !== undefined
              ? options.title
              : route.name;

          const isFocused = state.index === index;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          const onLongPress = () => {
            emitter.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={typeof label === 'string' ? label : route.name}
              accessibilityState={{ selected: isFocused }}
              onPress={onPress}
              onLongPress={onLongPress}
              style={[
                styles.tabItem,
                { backgroundColor: isFocused ? 'black' : 'transparent', flex: isFocused ? 1.7 : 1 },
              ]}
            >
              {route.name === 'cart' && totalItems > 0 && (
                <View
                  style={{
                    position: 'absolute',
                    right: -0,
                    top: -5,
                    backgroundColor: '#FF3B30',
                    borderRadius: 10,
                    width: 20,
                    height: 20,
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      color: '#FFFFFF',
                      fontSize: 12,
                      fontWeight: 'bold',
                    }}
                  >
                    {totalItems}
                  </Text>
                </View>
              )}
              {getIconByRouteName(route.name, isFocused ? 'white' : 'black')}
              {isFocused && <Text numberOfLines={1} style={styles.text}>{label as string}</Text>}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  function getIconByRouteName(routeName: string, color: string) {
    switch (routeName) {
      case 'index':
        return <MaterialIcons name="explore" size={24} color={color} />;
      case 'search':
        return <FontAwesome name="search" size={24} color={color} />;
      case 'cart':
        return <Feather name="shopping-bag" size={24} color={color} />;
      case 'profile':
        return <FontAwesome5 name="user-circle" size={24} color={color} />;
      default:
        return <MaterialIcons name="explore" size={24} color={color} />;
    }
  }
};

const styles = StyleSheet.create({
  space: {
    backgroundColor: '#000000',
    paddingTop: 10,
  },
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'white',
    width: '90%',
    alignSelf: 'center',
    borderRadius: 50,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  tabItem: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 50,
    minWidth: 0,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 25,
  },
  text: {
    color: 'white',
    marginLeft: 5,
    flexShrink: 1,
  },
});

export default CustomTabBar;
