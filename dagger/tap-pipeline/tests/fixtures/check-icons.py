"""Exercise the user icon theme in the disposable Linuxbrew artifact container."""

import subprocess
import sys
from pathlib import Path

import gi

gi.require_version("Gtk", "4.0")
gi.require_version("Gdk", "4.0")
gi.require_version("GdkPixbuf", "2.0")
from gi.repository import Gdk, GdkPixbuf, GLib, Gtk

share = Path.home() / ".local/share"
theme = share / "icons/hicolor"
other = theme / "128x128/apps/tap-fixture.png"


def seed():
    # Simulate the cache built between removal and replacement of an icon.
    if (theme / "icon-theme.cache").exists() or other.exists():
        raise RuntimeError("Expected a clean test home")
    for size in ("32x32", "128x128", "256x256@2", "512x512", "512x512@2"):
        (theme / size / "apps").mkdir(parents=True, exist_ok=True)
    image = GdkPixbuf.Pixbuf.new(GdkPixbuf.Colorspace.RGB, True, 8, 1, 1)
    image.fill(0xFFFFFFFF)
    image.savev(str(other), "png", [], [])
    subprocess.run(["gtk-update-icon-cache", "-fti", theme], check=True)
    assert (theme / "icon-theme.cache").is_file()


def verify(launchers):
    icons = Gtk.IconTheme.new()
    icons.set_search_path([str(theme.parent), "/usr/share/icons"])
    icons.set_theme_name("hicolor")
    assert other.is_file(), "unrelated icon removed"
    for launcher in launchers:
        entry = GLib.KeyFile.new()
        entry.load_from_file(str(share / f"applications/{launcher}.desktop"), GLib.KeyFileFlags.NONE)
        name = entry.get_string("Desktop Entry", "Icon")
        icon = icons.lookup_icon(name, None, 96, 1, Gtk.TextDirection.LTR, Gtk.IconLookupFlags(0))
        file = icon.get_file()
        path = file.get_path() if file else None
        assert path and Path(path).is_relative_to(theme) and Path(path).name == f"{name}.png", (launcher, path)
        texture = Gdk.Texture.new_from_file(file)
        print(f"{launcher}: {path} ({texture.get_width()}x{texture.get_height()})")


if __name__ == "__main__":
    if sys.argv[1:] == ["seed"]:
        seed()
    elif len(sys.argv) > 2 and sys.argv[1] == "verify":
        verify(sys.argv[2:])
    else:
        sys.exit("Expected seed or verify LAUNCHER...")
