import store from 'expo-sqlite/kv-store';
export const device = {
  get: (k: string) => store.getItemSync(k),
  set: (k: string, v: string) => store.setItemSync(k, v),
  remove: (k: string) => store.removeItemSync(k),
  keys: () => store.getAllKeysSync(),
};
