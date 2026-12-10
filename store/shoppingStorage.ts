import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import type { StateStorage } from 'zustand/middleware';

export const useStorageStatus = create<{ writeError: boolean }>(() => ({ writeError: false }));

const queues = new Map<string, Promise<void>>();
const unsaved = new Map<string, string>();

function save(name: string, value: string): Promise<void> {
  unsaved.set(name, value);
  const task = (queues.get(name) ?? Promise.resolve()).then(async () => {
    try {
      await AsyncStorage.setItem(name, value);
      if (unsaved.get(name) === value) unsaved.delete(name);
      if (unsaved.size === 0) useStorageStatus.setState({ writeError: false });
    } catch {
      // Keep the latest snapshot available for an explicit retry.
      useStorageStatus.setState({ writeError: true });
    }
  });
  queues.set(name, task);
  return task;
}

export async function retryShoppingWrites() {
  await Promise.all([...unsaved].map(([name, value]) => save(name, value)));
}

export const shoppingStorage: StateStorage = {
  getItem: (name) => AsyncStorage.getItem(name),
  setItem: save,
  removeItem: async (name) => {
    await queues.get(name);
    await AsyncStorage.removeItem(name);
    unsaved.delete(name);
    useStorageStatus.setState({ writeError: unsaved.size > 0 });
  },
};
