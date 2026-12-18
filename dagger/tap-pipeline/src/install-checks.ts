export type ArtifactCheckPlan = Readonly<{
  homebrewPaths: readonly string[]
  kind: "formula" | "cask"
  commands: readonly string[]
  systemPackages: readonly string[]
  trustFormulas: readonly string[]
  desktopLaunchers?: readonly string[]
}>

const formula = (homebrewPath: string, name: string, commands: string[] = [], systemPackages: string[] = [], trustFormulas: string[] = []): ArtifactCheckPlan => ({
  homebrewPaths: [homebrewPath],
  kind: "formula",
  commands: [`brew info --json=v2 --formula test/tap/${name}`, `brew install test/tap/${name}`, ...commands],
  systemPackages,
  trustFormulas,
})

const cask = (homebrewPath: string, name: string, commands: string[] = [], systemPackages: string[] = [], trustFormulas: string[] = []): ArtifactCheckPlan => ({
  homebrewPaths: [homebrewPath],
  kind: "cask",
  commands: [`brew info --json=v2 --cask test/tap/${name}`, `brew install --cask test/tap/${name}`, ...commands],
  systemPackages,
  trustFormulas,
})

const plans: Record<string, ArtifactCheckPlan> = {
  review: formula("Formula/review.rb", "review", [
    "brew test test/tap/review",
    "review --help",
    'test -s "$(brew --prefix review)/libexec/launcher/review.sif"',
    'test -f "$(brew --prefix review)/libexec/build.json"',
  ]),
  chatgpt: cask("Casks/chatgpt-linux.rb", "chatgpt-linux", [
    "test -x \"$(brew --prefix)/bin/chatgpt\"",
    "user_home=$(getent passwd \"$(id -un)\" | cut -d: -f6)",
    "test -f \"$user_home/.local/share/applications/chatgpt.desktop\"",
    "grep -qx 'Icon=chatgpt' \"$user_home/.local/share/applications/chatgpt.desktop\"",
    "test -f \"$user_home/.local/share/icons/hicolor/512x512@2/apps/chatgpt.png\"",
  ]),
  "codex-desktop-linux": cask("Casks/codex-desktop.rb", "codex-desktop", [
    "test -x \"$(brew --prefix)/bin/codex-desktop\"",
    "installed_dir=$(find \"$(brew --caskroom)/codex-desktop\" -mindepth 1 -maxdepth 1 -type d ! -name '.metadata' -print -quit)",
    "test -x \"$installed_dir/opt/codex-desktop/ChatGPT\"",
    "test -x \"$installed_dir/opt/codex-desktop/start.sh\"",
    "if grep -Fq 'exec /opt/codex-desktop/start.sh' \"$(brew --prefix)/bin/codex-desktop\"; then exit 1; fi",
    "codex-desktop --help >/tmp/codex-desktop-help.txt",
    "grep -q '^Usage:' /tmp/codex-desktop-help.txt",
    "test ! -e \"$installed_dir/usr/bin/codex-update-manager\"",
    "test -f \"$HOME/.local/share/applications/codex-desktop.desktop\"",
    "grep -Fq \"Exec=$(brew --prefix)/bin/codex-desktop %u\" \"$HOME/.local/share/applications/codex-desktop.desktop\"",
    "test -f \"$HOME/.local/share/icons/hicolor/256x256/apps/codex-desktop.png\"",
  ], ["desktop-file-utils", "xdg-utils"]),
  "codex-memoryd": formula("Formula/codex-memoryd.rb", "codex-memoryd", [
    "brew test test/tap/codex-memoryd",
    "codex-memoryd --version",
    "codex-memoryd init --port 8989",
    "codex-memoryd up",
    "codex-memoryd status",
    "codex-memoryd down",
    "test -s \"$HOME/.codex-memoryd/memory.db\"",
  ]),
  "headroom-self-hosted": formula("Formula/headroom-self-hosted.rb", "headroom-self-hosted", [
    "brew test test/tap/headroom-self-hosted",
    "test -x \"$(brew --prefix)/bin/headroom\"",
    "headroom --help",
    "headroom proxy --help",
  ]),
  devsy: formula("Formula/devsy.rb", "devsy", [
    "brew audit --formula test/tap/devsy",
    "brew test --verbose test/tap/devsy",
    "devsy_home=/tmp/devsy-artifact-check-home",
    "mkdir -p \"$devsy_home\"",
    "test \"$(DEVSY_HOME=\"$devsy_home\" devsy --version)\" = \"v$(brew info --json=v2 --formula test/tap/devsy | jq -r '.formulae[0].versions.stable')\"",
    "test -z \"$(find \"$devsy_home\" -type f -print -quit)\"",
  ]),
  "devsy-desktop": {
    homebrewPaths: ["Casks/devsy-desktop.rb", "Formula/devsy.rb"],
    kind: "cask",
    commands: [
      "brew info --json=v2 --cask test/tap/devsy-desktop",
      "brew info --json=v2 --formula test/tap/devsy",
      "brew audit --formula test/tap/devsy",
      "brew style --cask test/tap/devsy-desktop",
      "brew install test/tap/devsy",
      "brew install --cask test/tap/devsy-desktop",
      "brew test test/tap/devsy",
      "test \"$(devsy --version)\" = \"v$(brew info --json=v2 --formula test/tap/devsy | jq -r '.formulae[0].versions.stable')\"",
      "test \"$(readlink -f \"$(brew --prefix)/bin/devsy\")\" = \"$(brew --cellar)/devsy/$(brew info --json=v2 --formula test/tap/devsy | jq -r '.formulae[0].versions.stable')/bin/devsy\"",
      "test -x \"$(brew --prefix)/bin/devsy-desktop\"",
      "if grep -q -- '--no-sandbox' \"$(brew --prefix)/bin/devsy-desktop\"; then exit 1; fi",
      "test -f \"$HOME/.local/share/applications/devsy-desktop.desktop\"",
      "grep -qx 'Icon=devsy-desktop' \"$HOME/.local/share/applications/devsy-desktop.desktop\"",
      "grep -q 'Exec=.*/bin/devsy-desktop %U' \"$HOME/.local/share/applications/devsy-desktop.desktop\"",
      "grep -q 'x-scheme-handler/devsy' \"$HOME/.local/share/applications/devsy-desktop.desktop\"",
      "test -f \"$HOME/.local/share/icons/hicolor/128x128/apps/devsy-desktop.png\"",
      "embedded_cli=$(find \"$(brew --prefix)/Caskroom/devsy-desktop\" -path '*/squashfs-root/resources/bin/devsy' -type f -print -quit)",
      "test -n \"$embedded_cli\"",
      "cli_sha=$(brew info --json=v2 --formula test/tap/devsy | jq -r '.formulae[0].urls.stable.checksum')",
      "test \"$(sha256sum \"$embedded_cli\" | awk '{print $1}')\" = \"$cli_sha\"",
      "test -n \"$(find \"$(brew --prefix)/Caskroom/devsy-desktop\" -path '*/squashfs-root/usr/lib/libappindicator.so.1' -type f -print -quit)\"",
      "grep -q 'squashfs-root/AppRun' \"$(brew --prefix)/bin/devsy-desktop\"",
      "if grep -q 'exec .*\\.AppImage' \"$(brew --prefix)/bin/devsy-desktop\"; then exit 1; fi",
      "test -n \"$(find \"$(brew --prefix)/Caskroom/devsy-desktop\" -path '*/squashfs-root/AppRun' -type f -perm -111 -print -quit)\"",
      "test -n \"$(find \"$(brew --prefix)/Caskroom/devsy-desktop\" -name 'Devsy_linux_x86_64.AppImage' -type f -perm -111 -print -quit)\"",
    ],
    systemPackages: ["desktop-file-utils"],
    trustFormulas: [],
  },
  "fizzy-cli-master": formula("Formula/fizzy-cli-master.rb", "fizzy-cli-master", [
    "brew test test/tap/fizzy-cli-master",
    "fizzy --version",
  ]),
  "vscode-insiders-linux": cask("Casks/vscode-insiders-linux.rb", "vscode-insiders-linux", [
    "mkdir -p \"$HOME/.local/share/applications\" \"$HOME/.local/share/icons/hicolor/512x512/apps\"",
    "printf '[Desktop Entry]\\nName=Legacy VS Code Insiders\\n' > \"$HOME/.local/share/applications/vscode-insiders-linux.desktop\"",
    "printf '[Desktop Entry]\\nName=Legacy VS Code Insiders URL Handler\\n' > \"$HOME/.local/share/applications/vscode-insiders-linux-url-handler.desktop\"",
    "printf 'legacy-icon' > \"$HOME/.local/share/icons/hicolor/512x512/apps/vscode-insiders-linux.png\"",
    "brew reinstall --cask test/tap/vscode-insiders-linux",
    "test -x \"$(brew --prefix)/bin/code-insiders\"",
    "test -x \"$(brew --prefix)/bin/code-tunnel-insiders\"",
    "test -f \"$HOME/.local/share/applications/code-insiders.desktop\"",
    "test -f \"$HOME/.local/share/applications/code-insiders-url-handler.desktop\"",
    "test -f \"$HOME/.local/share/mime/packages/code-insiders-workspace.xml\"",
    "test -f \"$HOME/.local/share/icons/hicolor/512x512/apps/vscode-insiders.png\"",
    "test ! -e \"$HOME/.local/share/applications/vscode-insiders-linux.desktop\"",
    "test ! -e \"$HOME/.local/share/applications/vscode-insiders-linux-url-handler.desktop\"",
    "test ! -e \"$HOME/.local/share/icons/hicolor/512x512/apps/vscode-insiders-linux.png\"",
    "grep -q 'CHROME_DESKTOP=code-insiders.desktop' \"$HOME/.local/share/applications/code-insiders.desktop\"",
    "grep -q '^Icon=vscode-insiders$' \"$HOME/.local/share/applications/code-insiders.desktop\"",
    "grep -q 'application/x-code-insiders-workspace;' \"$HOME/.local/share/applications/code-insiders.desktop\"",
    "grep -q -- '--open-url %U' \"$HOME/.local/share/applications/code-insiders-url-handler.desktop\"",
    "grep -q '^Icon=vscode-insiders$' \"$HOME/.local/share/applications/code-insiders-url-handler.desktop\"",
    "grep -q 'x-scheme-handler/vscode-insiders;' \"$HOME/.local/share/applications/code-insiders-url-handler.desktop\"",
    "xdg-mime query default x-scheme-handler/vscode-insiders",
    "xdg-settings get default-url-scheme-handler vscode-insiders || true",
  ], ["desktop-file-utils", "libglib2.0-bin", "shared-mime-info", "xdg-utils"]),
  voxtype: formula("Formula/voxtype.rb", "voxtype", [
    "test -x \"$(brew --prefix)/bin/voxtype\"",
    "test -f \"$(brew --prefix)/share/voxtype/default.toml\"",
    "brew test test/tap/voxtype",
    "voxtype --version",
  ], ["libasound2t64", "libvulkan1", "libxkbcommon0"]),
  eitype: formula("Formula/eitype.rb", "eitype", [
    "brew test test/tap/eitype",
    "test -x \"$(brew --prefix)/bin/eitype\"",
    "eitype --help",
  ], ["libxkbcommon0"]),
  rcc: cask("Casks/rcc.rb", "rcc", [
    'case "$(uname -m)" in x86_64) asset=rcc-linux64; machine=3e00 ;; aarch64) asset=rcc-linuxarm64; machine=b700 ;; *) exit 1 ;; esac',
    'rcc_bin="$(brew --prefix)/bin/rcc"',
    'test "$(basename "$(readlink -f "$rcc_bin")")" = "$asset"',
    'test "$(jq -r \'.casks[0].url | split("/") | last\' /tmp/artifact-0.json)" = "$asset"',
    'echo "$(jq -r .casks[0].sha256 /tmp/artifact-0.json)  $rcc_bin" | sha256sum --check',
    'test "$(od -An -tx1 -N6 "$rcc_bin" | tr -d "[:space:]")" = 7f454c460201',
    'test "$(od -An -tx1 -j18 -N2 "$rcc_bin" | tr -d "[:space:]")" = "$machine"',
    'version="$("$rcc_bin" version)"',
    'printf "RCC %s (%s)\n" "$version" "$asset"',
    'test "$version" = "v$(jq -r .casks[0].version /tmp/artifact-0.json)"',
  ]),
  "action-server": cask("Casks/action-server.rb", "action-server", [
    "test -x \"$(brew --prefix)/bin/action-server\"",
    "test \"$(action-server version)\" = \"$(brew info --json=v2 --cask test/tap/action-server | jq -r '.casks[0].version')\"",
    "action-server start --help",
    "cp \"$tap_dir/Casks/action-server.rb\" /tmp/runtime-action-server.rb",
    "cp /tap/dagger/tap-pipeline/tests/fixtures/action-server-1.2.6.rb \"$tap_dir/Casks/action-server.rb\"",
    "brew reinstall --cask test/tap/action-server",
    "brew list --cask --versions action-server | grep -F '1.2.6'",
    "test \"$(action-server version)\" = \"1.2.6\"",
    "cp /tmp/runtime-action-server.rb \"$tap_dir/Casks/action-server.rb\"",
    "brew reinstall --cask test/tap/action-server",
    "test \"$(action-server version)\" = \"$(brew info --json=v2 --cask test/tap/action-server | jq -r '.casks[0].version')\"",
  ]),
  "devpod-linux": {
    homebrewPaths: ["Casks/devpod-linux.rb", "Formula/devpod-appindicator-runtime-tools.rb"],
    kind: "cask",
    commands: [
      "brew info --json=v2 --cask test/tap/devpod-linux",
      "brew info --json=v2 --formula test/tap/devpod-appindicator-runtime-tools",
      "brew install --cask test/tap/devpod-linux",
      "test -x \"$(brew --prefix)/bin/devpod\"",
    "test -x \"$(brew --prefix)/bin/devpod-desktop\"",
    "test -f \"$HOME/.local/share/applications/sh.loft.devpod.desktop\"",
    "grep -qx 'Icon=devpod-desktop' \"$HOME/.local/share/applications/sh.loft.devpod.desktop\"",
    "grep -q 'Exec=.*/bin/devpod-desktop %U' \"$HOME/.local/share/applications/sh.loft.devpod.desktop\"",
    "grep -q 'x-scheme-handler/devpod' \"$HOME/.local/share/applications/sh.loft.devpod.desktop\"",
    "test -f \"$HOME/.local/share/icons/hicolor/256x256@2/apps/devpod-desktop.png\"",
    "devpod version",
    ],
    systemPackages: ["binutils", "zstd"],
    trustFormulas: ["devpod-appindicator-runtime-tools"],
  },
}

const desktopLaunchers: Record<string, string[]> = {
  chatgpt: ["chatgpt"],
  "devpod-linux": ["sh.loft.devpod"],
  "devsy-desktop": ["devsy-desktop"],
  "vscode-insiders-linux": ["code-insiders", "code-insiders-url-handler"],
}

export function artifactCheckPlan(packageId: string): ArtifactCheckPlan {
  const plan = plans[packageId]
  if (!plan) {
    throw new Error(`Unknown package artifact check: ${packageId}`)
  }
  const launchers = desktopLaunchers[packageId]
  if (!launchers) return plan
  return {
    ...plan,
    desktopLaunchers: launchers,
    systemPackages: [...plan.systemPackages, "gir1.2-gtk-4.0", "gtk-update-icon-cache", "hicolor-icon-theme", "python3-gi"],
  }
}

export function rejectForbiddenShaCommand(recipePath: string): string {
  return `if grep -Eq 'sha256.*(no_check|:no_check)' "${recipePath}"; then exit 1; fi`
}
