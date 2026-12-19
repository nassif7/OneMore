# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Widgets

The home and lock screen widget is `src/widgets/OneMoreWidget.tsx`. The app keeps it in sync from `src/services/widget.ts`, using the pure helpers in `src/helpers/widgetSync.ts`.

### Native patch: `patches/expo-widgets+57.0.28.patch`

`expo-widgets` is patched with [patch-package](https://github.com/ds300/patch-package). The `postinstall` script applies it on every `npm install` / `npm ci`, locally, in CI and on EAS Build. EAS installs dependencies before `expo prebuild` and `pod install`, and `AppIntent.swift` is compiled from `node_modules`, so no extra step is needed.

- **What it changes:** in `ios/Widgets/AppIntent.swift` (`WidgetUserInteraction`), the props a button press returns are merged into the timeline entry that was on screen *and every later entry*. Nothing else is changed.
- **Why:** unpatched, only the entry on screen keeps the press. When the timeline moves on to the next entry (every 30 minutes), the widget's count would drop back until the app runs again.
- **Upgrading expo-widgets:** check whether upstream now does this. If it does, delete the patch. If not, re-create it with `npx patch-package expo-widgets --exclude '^package\.json$|bundle/build'`. The exclude keeps the locally built `bundle/build` out of the patch. If the patch no longer applies, `npm ci` fails in CI.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
