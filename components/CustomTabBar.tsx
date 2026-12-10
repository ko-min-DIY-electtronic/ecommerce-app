import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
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
  return (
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
            onPress={onPress}
            onLongPress={onLongPress}
            style={[
              styles.tabItem,
              { backgroundColor: isFocused ? 'black' : 'transparent' },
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
            {isFocused && <Text style={styles.text}>{label as string}</Text>}
          </TouchableOpacity>
        );
      })}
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
  container: {
    position: 'absolute',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'white',
    width: '90%',
    alignSelf: 'center',
    borderRadius: 50,
    bottom: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  tabItem: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    height: 50,
    paddingHorizontal: 20,
    borderRadius: 25,
  },
  text: {
    color: 'white',
    marginLeft: 5,
  },
});

export default CustomTabBar;
