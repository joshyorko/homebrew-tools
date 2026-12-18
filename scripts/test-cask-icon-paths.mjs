import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const icons = {
  "chatgpt-linux": "chatgpt",
  "vscode-insiders-linux": "vscode-insiders",
  "devsy-desktop": "devsy-desktop",
  "devpod-linux": "devpod-desktop",
}

test("repair uses installed targets, preserves custom icons and skips other taps", () => {
  const home = mkdtempSync(join(tmpdir(), "icon repair-"))
  const share = join(home, ".local/share")
  const apps = join(share, "applications")
  const theme = join(share, "icons/hicolor")
  const cache = join(theme, "icon-theme.cache")
  const script = fileURLToPath(new URL("./repair-desktop-icons.py", import.meta.url))
  try {
    mkdirSync(apps, { recursive: true })
    const brew = join(home, "brew")
    writeFileSync(brew, '#!/bin/sh\ntest "$1" = --caskroom && echo "$HOME/Caskroom"\n', { mode: 0o755 })
    for (const [token, launcher, size] of [
      ["chatgpt-linux", "chatgpt", "1024x1024"],
      ["devsy-desktop", "devsy-desktop", "128x128"],
      ["vscode-insiders-linux", "code-insiders", "512x512"],
    ]) {
      const icon = icons[token]
      const metadata = join(home, "Caskroom", token, ".metadata")
      mkdirSync(metadata, { recursive: true })
      const dir = join(theme, size, "apps")
      mkdirSync(dir, { recursive: true })
      const image = join(dir, `${icon}.png`)
      const desktop = join(apps, `${launcher}.desktop`)
      writeFileSync(image, "icon")
      writeFileSync(desktop, `Icon={{home}}/.local/share/icons/hicolor/${size}/apps/${icon}.png\n`)
      writeFileSync(join(metadata, "INSTALL_RECEIPT.json"), JSON.stringify({
        source: { tap: token === "devsy-desktop" ? "another/tap" : "joshyorko/tools" },
        uninstall_artifacts: [desktop, image].map(target => ({ artifact: ["source", { target }] })),
      }))
    }
    writeFileSync(cache, "stale")
    const repair = () => execFileSync("python3", [script], { env: { ...process.env, HOME: home, PATH: `${home}:${process.env.PATH}` } })
    repair()
    assert.equal(existsSync(cache), false)
    const chat = join(apps, "chatgpt.desktop")
    assert.equal(readFileSync(chat, "utf8"), `Icon=${theme}/1024x1024/apps/chatgpt.png\n`)
    assert.equal(readFileSync(join(apps, "code-insiders.desktop"), "utf8"), "Icon=vscode-insiders\n")
    assert.match(readFileSync(join(apps, "devsy-desktop.desktop"), "utf8"), /^Icon=\{\{home\}\}/)
    writeFileSync(chat, "Icon=my-custom-icon\n")
    repair()
    assert.equal(readFileSync(chat, "utf8"), "Icon=my-custom-icon\n")
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

for (const [token, expectedIcon] of Object.entries(icons)) {
  test(`${token} writes a persistent icon name with a sandbox HOME`, () => {
    const source = readFileSync(new URL(`../Casks/${token}.rb`, import.meta.url), "utf8")
    const rewrites = [...source.matchAll(/"(s\|\^Icon=\.\*\|Icon=[^"\n]+\|)"/g)]
    assert.ok(rewrites.length, "must exercise the cask's actual icon rewrite")
    const root = mkdtempSync(join(tmpdir(), "cask-icon-test-"))
    try {
      for (const [, rewrite] of rewrites) {
        const desktop = join(root, "app.desktop")
        writeFileSync(desktop, "[Desktop Entry]\nIcon=upstream\n")
        execFileSync("/bin/bash", ["-eu", "-c", `/bin/sed -i "${rewrite}" "$1"`, "test", desktop], {
          env: { ...process.env, HOME: join(root, "sandbox-home") },
        })
        const icon = readFileSync(desktop, "utf8").match(/^Icon=(.+)$/m)[1]
        assert.equal(icon, expectedIcon, "desktop entry must use the installed icon theme name")
      }
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
}
