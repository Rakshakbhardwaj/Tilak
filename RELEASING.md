# Release checklist

1. Bump the version in `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`
2. Run the app once with `npm run tauri dev` and click through every tool
3. Set `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`
4. `npm run tauri build`
5. Install the new `setup.exe` on a clean Windows user account and test:
   notch shows, Start Menu shortcut, uninstall works
6. Create `latest.json` with the version, notes, `.sig` content and download URL
7. Publish a GitHub release (tag `vX.Y.Z`) with: `setup.exe`, `setup.exe.sig`, `latest.json`
8. From the previous version, press Settings, About, Check now and confirm it updates
9. Update the README and website if features changed