import { registerRootComponent } from 'expo';

import Boot from './src/Boot';

// registerRootComponent calls AppRegistry.registerComponent('main', () => Boot);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately.
//
// Boot, not App, is registered: Boot draws immediately and loads App (with
// three.js and every screen behind it) afterwards, so a slow or failing load
// cannot leave the native splash screen up for good (issue #359).
registerRootComponent(Boot);
