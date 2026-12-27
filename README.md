# Blood Native Motion

A small, self-contained Android and iOS UI showcase built with [Blood](https://blood-lang.org) and [Blood Native](https://github.com/erkamyaman/blood-native). It demonstrates native spring animation, buttons, switches, cards, status indicators, and simple navigation. It does not request files or send data over the network.

## Run in Expo Go

From this project directory:

```sh
BLOOD_CC=/usr/bin/clang BLOOD_WASM_LD=/usr/bin/wasm-ld-18 npm start -- --tunnel ngrok
```

Scan the QR code with Expo Go on Android. Keep the terminal open while using the app.

## Development

```sh
npm test
npm run web
npm run doctor
```

The app and focused tests are in `src/`.
