cask "rcc" do
  version "18.20.1"

  livecheck do
    skip "Updated by the tap's GitHub Actions workflow."
  end

  on_macos do
    on_arm do
      sha256 "6e25a2b6546b9616810944048f989f02df536bcf33472e0a4c3832bbf3fa6ca1"
      url "https://github.com/joshyorko/homebrew-tools/releases/download/rcc-18.20.1/rcc-macosarm64"
      binary "rcc-macosarm64", target: "rcc"
    end

    on_intel do
      sha256 "ab33ca9e16bc4a6baac4de238904e8bc023931c0c94ef7c1e5b535a211f50c84"
      url "https://github.com/joshyorko/homebrew-tools/releases/download/rcc-18.20.1/rcc-macos64"
      binary "rcc-macos64", target: "rcc"
    end
  end

  on_linux do
    on_arm do
      sha256 "516af18a45c7ed4524a00864f617358b7942ddaaa39137ab497e6250d0b36d5e"
      url "https://github.com/joshyorko/homebrew-tools/releases/download/rcc-18.20.1/rcc-linuxarm64"
      binary "rcc-linuxarm64", target: "rcc"
    end

    on_intel do
      sha256 "2a6098e15c007c9195f3349215a095ec8a1dc18ee5f601b0fdaf97150cea96ab"
      url "https://github.com/joshyorko/homebrew-tools/releases/download/rcc-18.20.1/rcc-linux64"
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
