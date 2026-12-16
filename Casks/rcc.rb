cask "rcc" do
  version "18.20.2"

  livecheck do
    skip "Updated by the tap's GitHub Actions workflow."
  end

  on_macos do
    on_arm do
      sha256 "08e93bb3ad15e12ae285b518273b22cc1e3aae0d68af8a020c256045053de3f6"
      url "https://github.com/joshyorko/homebrew-tools/releases/download/rcc-18.20.2/rcc-macosarm64"
      binary "rcc-macosarm64", target: "rcc"
    end

    on_intel do
      sha256 "c14ddd59e720a01479499d184d56c27efa187c0abd56cd6587e57f55902559ae"
      url "https://github.com/joshyorko/homebrew-tools/releases/download/rcc-18.20.2/rcc-macos64"
      binary "rcc-macos64", target: "rcc"
    end
  end

  on_linux do
    on_arm do
      sha256 "29618dfef7a84ac2ff0f6dca7651fc264c39dd05a6c1870fa7e2e5fb577a9f96"
      url "https://github.com/joshyorko/homebrew-tools/releases/download/rcc-18.20.2/rcc-linuxarm64"
      binary "rcc-linuxarm64", target: "rcc"
    end

    on_intel do
      sha256 "93d9d5db8a389b3bf98038c532d2445bffe3c283cd7b3ef6b9483574d964c72d"
      url "https://github.com/joshyorko/homebrew-tools/releases/download/rcc-18.20.2/rcc-linux64"
      binary "rcc-linux64", target: "rcc"
    end
  end

  name "RCC"
  desc "RCC - Repeatable Contained Code automation runtime"
  homepage "https://github.com/joshyorko/rcc"

  caveats <<~EOS
    If 'rcc' is not found after installation, refresh your shell's cache:
      hash -r

    Or start a new terminal session.
  EOS
end
