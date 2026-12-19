# frozen_string_literal: true

cask "chatgpt-linux" do
  arch arm: "aarch64", intel: "x86_64"
  deb_arch = on_arch_conditional arm: "arm64", intel: "amd64"
  os linux: "linux"

  version "26.1215.41732"
  sha256 arm:          "1b5ef5ef6676addc40b76ead2bc1bcb001e7062a23609c47b0677a61375be2e0",
       intel:        "d8d8621e342fb142720d86bdf093c9e91c6bbed3f91122950ddd7ae606d6e113",
       arm64_linux:  "1b5ef5ef6676addc40b76ead2bc1bcb001e7062a23609c47b0677a61375be2e0",
       x86_64_linux: "d8d8621e342fb142720d86bdf093c9e91c6bbed3f91122950ddd7ae606d6e113"

  url "https://github.com/joshyorko/homebrew-tools/releases/download/chatgpt-#{version}/chatgpt-#{version}-1.#{arch}.rpm"
  name "ChatGPT"
  desc "OpenAI's official ChatGPT desktop app"
  homepage "https://chatgpt.com/"

  livecheck do
    url "https://persistent.oaistatic.com/codex-app-prod/linux/deb/dists/stable/main/binary-#{deb_arch}/Packages"
    regex(/^Version:\s*(\d+(?:\.\d+)+)$/i)
  end

  depends_on formula: "cpio"
  # RPM 6 stripped cpio payloads need file metadata from the RPM header.
  depends_on formula: "rpm"

  binary "usr/lib/chatgpt/codex-launcher", target: "chatgpt"
  artifact "usr/share/applications/chatgpt.desktop",
           target: "#{Dir.home}/.local/share/applications/chatgpt.desktop"
  artifact "usr/share/pixmaps/chatgpt.png",
           target: "#{Dir.home}/.local/share/icons/hicolor/512x512@2/apps/chatgpt.png"

  preflight_steps do
    run "{{HOMEBREW_PREFIX}}/opt/rpm/bin/rpm2cpio",
        args: ["{{staged_path}}/chatgpt-{{version}}-1.{{arch}}.rpm"],
        stdout_path: "chatgpt.cpio"
    run "{{HOMEBREW_PREFIX}}/bin/cpio",
        args: ["-idm", "--quiet"],
        stdin_path: "chatgpt.cpio",
        chdir: "{{staged_path}}"
    remove "chatgpt-{{version}}-1.{{arch}}.rpm"
    remove "chatgpt.cpio"

    run "/bin/bash", args: ["-eu", "-c", <<~'SH'], chdir: "{{staged_path}}"
      desktop_file="usr/share/applications/chatgpt.desktop"
      /bin/sed -i \
        -e "s|^Exec=.*|Exec={{HOMEBREW_PREFIX}}/bin/chatgpt %U|" \
        -e "s|^Icon=.*|Icon=chatgpt|" \
        "$desktop_file"
    SH
  end

  postflight_steps do
    # GTK can cache the theme while the old icon is absent during an upgrade.
    remove ".local/share/icons/hicolor/icon-theme.cache", base: :home
    touch ".local/share/icons/hicolor", base: :home
    touch ".local/share/applications/chatgpt.desktop", base: :home
  end

  zap trash: [
    "#{Dir.home}/.local/share/applications/chatgpt.desktop",
    "#{Dir.home}/.local/share/icons/hicolor/512x512@2/apps/chatgpt.png",
    "#{Dir.home}/.local/share/pixmaps/chatgpt.png",
  ]

  caveats <<~EOS
    Launch ChatGPT with:
      chatgpt

    ChatGPT and Codex user data is left in place when this cask is removed.
  EOS
end
