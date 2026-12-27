# Blood Native Motion

A small animation demo written in [Blood](https://blood-lang.org) and drawn with [Blood Native](https://github.com/erkamyaman/blood-native). Watch a spring-pulsing core and orbiting accents, pause and resume the motion, and see the heartbeat count update.

```sh
npm start          # scan the QR code with Expo Go, or press i or a
npm test           # runs src/main_tests.blood on this computer, no phone needed
npm run web        # the same app in a browser
npm run doctor     # checks what this computer needs
```

To open this Codespace build on an Android phone, run this in the project terminal:

```sh
BLOOD_CC=/usr/bin/clang BLOOD_WASM_LD=/usr/bin/wasm-ld-18 npm start -- --tunnel ngrok
```

Wait for the QR code, then scan it with Expo Go. Keep the terminal running while you use the app.

The app is `src/main.blood`. Save it and the phone follows, with its state kept. The animation runs in Expo Go on Android and iOS.

Expo Go is enough while you write the app. To build your own app, with your code compiled for the phone:

```sh
npx expo run:ios --configuration Release
npx expo run:android --variant release
```

Pictures go in `assets/`. The name, the icon and the ids are in `app.json`: change `com.example...` before you publish.

`AGENTS.md` tells a coding agent how Blood and this library work. Add your own rules to it.
