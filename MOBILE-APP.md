# CHAMPSWORD mobile app

CHAMPSWORD uses Capacitor to package the existing game as an Android and iOS app while keeping the web game as the shared game UI.

## Local setup

1. Install Node.js 22, Android Studio, and (for iOS) Xcode on a Mac.
2. Run `npm install`.
3. Run `npm run cap:add` once to create the Android and iOS native projects.
4. Run `npm run cap:sync` after changing the game.
5. Build Android with `npm run android:debug`; open `ios/App/App.xcodeproj` in Xcode for iOS.

The GitHub Actions workflow creates unsigned Android debug and iOS Simulator build artifacts. Store-ready releases require app signing: an Android upload key / Play Console setup and an Apple Developer account with iOS distribution signing. The current game files remain at the repository root so the existing Render website deployment continues to work.
