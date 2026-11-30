cask "rcc" do
  version "18.20.0"

  livecheck do
    skip "Updated by the tap's GitHub Actions workflow."
  end

  on_macos do
    on_arm do
      sha256 "850dc39e16694c77c1cf26c5fd40c039f05a6ecf7b58335a2c4738f6d7c201a0"
      url "https://github.com/joshyorko/homebrew-tools/releases/download/rcc-18.20.0/rcc-macosarm64"
      binary "rcc-macosarm64", target: "rcc"
    end

    on_intel do
      sha256 "dc2e73f4ca5ea996e6abfad7299014cef444a3f7fbc97ea6b0a78927cc4693b8"
      url "https://github.com/joshyorko/homebrew-tools/releases/download/rcc-18.20.0/rcc-macos64"
      binary "rcc-macos64", target: "rcc"
    end
  end

  on_linux do
    on_arm do
      sha256 "e76be5c1aeb6b060da698c08ac4dad1e42abec5eb5593eba6b535c7fabbd8406"
      url "https://github.com/joshyorko/homebrew-tools/releases/download/rcc-18.20.0/rcc-linuxarm64"
      binary "rcc-linuxarm64", target: "rcc"
    end

    on_intel do
      sha256 "b771816ae1f051528867ea4f9ee4fbdc1f47220203b79f083e7b7dc2e22fb72b"
      url "https://github.com/joshyorko/homebrew-tools/releases/download/rcc-18.20.0/rcc-linux64"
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
