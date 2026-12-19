"""Refresh launchers owned by this tap without reinstalling the applications."""

import json
import re
import subprocess
from pathlib import Path


LAUNCHERS = {
    "chatgpt-linux": ("chatgpt", ["chatgpt"]),
    "devpod-linux": ("devpod-desktop", ["sh.loft.devpod"]),
    "devsy-desktop": ("devsy-desktop", ["devsy-desktop"]),
    "vscode-insiders-linux": ("vscode-insiders", ["code-insiders", "code-insiders-url-handler"]),
}


def repair(caskroom, share):
    theme = share / "icons/hicolor"
    launchers = []
    for token, (icon, names) in LAUNCHERS.items():
        receipt = caskroom / token / ".metadata/INSTALL_RECEIPT.json"
        if not receipt.is_file():
            continue
        data = json.loads(receipt.read_text())
        if data.get("source", {}).get("tap") != "joshyorko/tools":
            continue
        targets = {
            Path(item[1]["target"])
            for artifact in data.get("uninstall_artifacts", [])
            if (item := artifact.get("artifact")) and len(item) == 2 and "target" in item[1]
        }
        images = [p for p in theme.glob(f"*/apps/{icon}.png") if p in targets and p.is_file()]
        if not images:
            print(f"Skipping {token}: no installed icon found in the receipt")
            continue
        # Legacy local ChatGPT builds used a size outside standard hicolor themes.
        legacy = theme / "1024x1024/apps/chatgpt.png"
        value = str(legacy) if images == [legacy] else icon
        for name in names:
            desktop = share / f"applications/{name}.desktop"
            if desktop not in targets or not desktop.is_file() or desktop.is_symlink():
                continue
            original = desktop.read_text()
            # Only replace broken paths to this app's own PNG. Keep custom icons.
            pattern = r"^Icon=((?:/|\{\{home\}\}/).*/" + re.escape(icon) + r"\.png)$"
            updated = re.sub(
                pattern, lambda m: m[0] if Path(m[1]).is_file() else f"Icon={value}",
                original, flags=re.MULTILINE,
            )
            if original != updated:
                desktop.write_text(updated)
            launchers.append(desktop)

    if launchers:
        (theme / "icon-theme.cache").unlink(missing_ok=True)
        theme.touch()
        for desktop in launchers:
            desktop.touch()
            print(f"Refreshed {desktop.name}")
    else:
        print("No matching Homebrew launchers found")


if __name__ == "__main__":
    room = subprocess.check_output(["brew", "--caskroom"], text=True).strip()
    repair(Path(room), Path.home() / ".local/share")
