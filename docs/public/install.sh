#!/bin/sh
# Lanius installer for macOS and Linux.
#
#   curl -fsSL https://lanius.app/install.sh | sh
#
# Options (after `sh -s --` when piped):
#   --nightly     install the rolling nightly build instead of the stable one
#   --uninstall   remove what this script installed (projects are kept)
#   --help        show this help
#
# Environment:
#   LANIUS_INSTALL_DIR   where to put Lanius.app (macOS) or the AppImage
#                        (Linux) instead of the default location
#   NO_COLOR             disable colored output
#
# It installs the same bundles the in-app updater knows how to replace, in
# places it can write without root, so later updates happen inside Lanius.
#
# Everything runs from `main` on the last line, so a download cut short
# never executes half a script.

set -eu

REPO="mirusu400/Lanius"
ICON_URL="https://lanius.app/app_icon.png"

setup_colors() {
  if [ -t 1 ] && [ -z "${NO_COLOR:-}" ] && [ "${TERM:-}" != "dumb" ]; then
    BOLD=$(printf '\033[1m')
    DIM=$(printf '\033[2m')
    RED=$(printf '\033[31m')
    GREEN=$(printf '\033[32m')
    YELLOW=$(printf '\033[33m')
    CYAN=$(printf '\033[36m')
    RESET=$(printf '\033[0m')
  else
    BOLD="" DIM="" RED="" GREEN="" YELLOW="" CYAN="" RESET=""
  fi
}

say() { printf '%s\n' "$*"; }
step() { printf '%s==>%s %s\n' "$CYAN$BOLD" "$RESET" "$*"; }
ok() { printf '%s ✓%s %s\n' "$GREEN" "$RESET" "$*"; }
warn() { printf '%s !%s %s\n' "$YELLOW" "$RESET" "$*" >&2; }
die() {
  printf '%s ✗%s %s\n' "$RED" "$RESET" "$*" >&2
  exit 1
}

usage() {
  say "Usage: install.sh [--nightly] [--uninstall] [--help]"
  say ""
  say "  curl -fsSL https://lanius.app/install.sh | sh"
  say "  curl -fsSL https://lanius.app/install.sh | sh -s -- --nightly"
  say "  curl -fsSL https://lanius.app/install.sh | sh -s -- --uninstall"
}

has() { command -v "$1" >/dev/null 2>&1; }

# fetch URL DEST
fetch() {
  if has curl; then
    curl -fsSL --proto '=https' --tlsv1.2 --retry 3 -o "$2" "$1"
  elif has wget; then
    wget -q --https-only -O "$2" "$1"
  else
    die "curl or wget is required"
  fi
}

# fetch_progress URL DEST: the same, with a progress bar on a terminal
fetch_progress() {
  if has curl && [ -t 2 ]; then
    curl -fL --proto '=https' --tlsv1.2 --retry 3 --progress-bar -o "$2" "$1"
  else
    fetch "$1" "$2"
  fi
}

sha256_of() {
  if has sha256sum; then
    sha256sum "$1" | awk '{print $1}'
  elif has shasum; then
    shasum -a 256 "$1" | awk '{print $1}'
  else
    return 1
  fi
}

# json_field FILE PLATFORM: the url of PLATFORM in a Tauri update manifest
platform_url() {
  tr -d ' \t\r\n' <"$1" |
    sed -n "s/.*\"$2\":{[^}]*\"url\":\"\([^\"]*\)\".*/\1/p"
}

manifest_version() {
  tr -d ' \t\r\n' <"$1" | sed -n 's/^{"version":"\([^"]*\)".*/\1/p'
}

detect_platform() {
  os=$(uname -s)
  arch=$(uname -m)
  case "$os" in
    Darwin)
      # A shell under Rosetta reports x86_64 on Apple silicon.
      if [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = "1" ]; then
        arch=arm64
      fi
      case "$arch" in
        arm64 | aarch64) PLATFORM=darwin-aarch64 ;;
        x86_64) PLATFORM=darwin-x86_64 ;;
        *) die "Unsupported Mac architecture: $arch" ;;
      esac
      ;;
    Linux)
      case "$arch" in
        x86_64 | amd64) PLATFORM=linux-x86_64 ;;
        *)
          die "Lanius has no Linux build for $arch yet (x86_64 only). See https://github.com/$REPO/releases"
          ;;
      esac
      ;;
    MINGW* | MSYS* | CYGWIN*)
      die "On Windows, run in PowerShell: irm https://lanius.app/install.ps1 | iex"
      ;;
    *)
      die "Unsupported operating system: $os"
      ;;
  esac
}

# verify FILE NAME SUMS_URL
verify() {
  if ! fetch "$3" "$TMP/SHA256SUMS" 2>/dev/null; then
    warn "This release publishes no SHA256SUMS; skipping the checksum check"
    return 0
  fi
  expected=$(awk -v f="$2" '$2 == f || $2 == "*" f { print $1; exit }' "$TMP/SHA256SUMS")
  if [ -z "$expected" ]; then
    die "SHA256SUMS does not list $2"
  fi
  actual=$(sha256_of "$1") || {
    warn "No sha256sum or shasum found; skipping the checksum check"
    return 0
  }
  if [ "$actual" != "$expected" ]; then
    die "Checksum mismatch for $2 (expected $expected, got $actual)"
  fi
  ok "Checksum verified"
}

# --- macOS -----------------------------------------------------------------

mac_install_dir() {
  if [ -n "${LANIUS_INSTALL_DIR:-}" ]; then
    printf '%s\n' "$LANIUS_INSTALL_DIR"
  elif [ -w /Applications ]; then
    printf '%s\n' /Applications
  else
    printf '%s\n' "$HOME/Applications"
  fi
}

install_mac() {
  archive="$1"
  step "Unpacking"
  mkdir -p "$TMP/unpacked"
  tar -xzf "$archive" -C "$TMP/unpacked"
  [ -d "$TMP/unpacked/Lanius.app" ] || die "The archive does not contain Lanius.app"

  dir=$(mac_install_dir)
  mkdir -p "$dir"
  target="$dir/Lanius.app"

  if pgrep -xq Lanius 2>/dev/null; then
    warn "Lanius is running; quit it and reopen after the install finishes"
  fi
  if [ -d "$target" ]; then
    previous=$(defaults read "$target/Contents/Info" CFBundleShortVersionString 2>/dev/null || true)
    [ -n "$previous" ] && say "${DIM}   replacing $previous${RESET}"
    rm -rf "$target"
  fi
  mv "$TMP/unpacked/Lanius.app" "$target"
  # curl adds no quarantine flag, but a copy made another way might.
  xattr -dr com.apple.quarantine "$target" 2>/dev/null || true
  ok "Installed to $target"
  INSTALLED_HINT="open \"$target\""
}

uninstall_mac() {
  removed=0
  # An explicit location means only that one, never the shared defaults.
  if [ -n "${LANIUS_INSTALL_DIR:-}" ]; then
    set -- "$LANIUS_INSTALL_DIR"
  else
    set -- /Applications "$HOME/Applications"
  fi
  for dir in "$@"; do
    if [ -d "$dir/Lanius.app" ]; then
      rm -rf "$dir/Lanius.app" || die "Could not remove $dir/Lanius.app"
      ok "Removed $dir/Lanius.app"
      removed=1
    fi
  done
  [ "$removed" = 1 ] || warn "Lanius.app was not found"
}

# --- Linux -----------------------------------------------------------------

linux_paths() {
  data="${XDG_DATA_HOME:-$HOME/.local/share}"
  app_dir="${LANIUS_INSTALL_DIR:-$data/lanius}"
  appimage="$app_dir/Lanius.AppImage"
  icon="$app_dir/lanius.png"
  bin_dir="$HOME/.local/bin"
  link="$bin_dir/lanius"
  desktop="$data/applications/lanius.desktop"
}

has_libfuse2() {
  for ldconfig in ldconfig /sbin/ldconfig /usr/sbin/ldconfig; do
    if has "$ldconfig" || [ -x "$ldconfig" ]; then
      "$ldconfig" -p 2>/dev/null | grep -q 'libfuse\.so\.2' && return 0
      break
    fi
  done
  for lib in /lib/*/libfuse.so.2 /usr/lib/*/libfuse.so.2 /lib64/libfuse.so.2 \
    /usr/lib64/libfuse.so.2 /usr/lib/libfuse.so.2 /lib/libfuse.so.2; do
    [ -e "$lib" ] && return 0
  done
  return 1
}

fuse_hint() {
  distro="" like=""
  if [ -r /etc/os-release ]; then
    distro=$(sed -n 's/^ID=//p' /etc/os-release | tr -d '"')
    like=$(sed -n 's/^ID_LIKE=//p' /etc/os-release | tr -d '"')
  fi
  case " $distro $like " in
    *" debian "* | *" ubuntu "*)
      if has apt-cache && apt-cache show libfuse2t64 >/dev/null 2>&1; then
        say "sudo apt install libfuse2t64"
      else
        say "sudo apt install libfuse2"
      fi
      ;;
    *" fedora "* | *" rhel "* | *" centos "*) say "sudo dnf install fuse-libs" ;;
    *" arch "*) say "sudo pacman -S fuse2" ;;
    *" suse "* | *" opensuse "*) say "sudo zypper install libfuse2" ;;
    *) say "install libfuse2 with your package manager" ;;
  esac
}

install_linux() {
  file="$1"
  linux_paths
  mkdir -p "$app_dir" "$bin_dir" "$(dirname "$desktop")"

  chmod +x "$file"
  mv -f "$file" "$appimage"
  ok "Installed to $appimage"

  if [ -e "$link" ] && [ ! -L "$link" ]; then
    warn "$link exists and is not a link; leaving it alone"
  else
    ln -sf "$appimage" "$link"
    ok "Linked $link"
  fi

  if fetch "$ICON_URL" "$TMP/lanius.png" 2>/dev/null; then
    mv -f "$TMP/lanius.png" "$icon"
  else
    warn "Could not download the icon; the launcher entry will use a generic one"
  fi

  cat >"$desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Lanius
Comment=Local web security testing proxy
Exec="$appimage" %U
Icon=$icon
Terminal=false
Categories=Development;Network;Security;
StartupWMClass=Lanius
EOF
  has update-desktop-database &&
    update-desktop-database "$(dirname "$desktop")" >/dev/null 2>&1 || true
  ok "Added a launcher entry"

  case ":${PATH}:" in
    *":$bin_dir:"*) INSTALLED_HINT="lanius" ;;
    *)
      warn "$bin_dir is not on your PATH. Add this to your shell profile:"
      say "     export PATH=\"\$HOME/.local/bin:\$PATH\""
      INSTALLED_HINT="$link"
      ;;
  esac

  if ! has_libfuse2; then
    warn "AppImages need libfuse2, which was not found. Install it with:"
    say "     $(fuse_hint)"
  fi
}

uninstall_linux() {
  linux_paths
  if [ -L "$link" ] && [ "$(readlink "$link")" = "$appimage" ]; then
    rm -f "$link"
    ok "Removed $link"
  fi
  for path in "$appimage" "$icon" "$desktop"; do
    if [ -e "$path" ]; then
      rm -f "$path"
      ok "Removed $path"
    fi
  done
  rmdir "$app_dir" 2>/dev/null || true
}

# --- main ------------------------------------------------------------------

main() {
  setup_colors
  channel=stable
  action=install
  for arg in "$@"; do
    case "$arg" in
      --nightly) channel=nightly ;;
      --uninstall) action=uninstall ;;
      -h | --help)
        usage
        return 0
        ;;
      *)
        usage >&2
        die "Unknown option: $arg"
        ;;
    esac
  done

  detect_platform

  if [ "$action" = uninstall ]; then
    step "Uninstalling Lanius"
    case "$PLATFORM" in
      darwin-*) uninstall_mac ;;
      linux-*) uninstall_linux ;;
    esac
    say "${DIM}   Projects and settings were left in place.${RESET}"
    return 0
  fi

  if [ "$channel" = nightly ]; then
    release="https://github.com/$REPO/releases/download/nightly"
  else
    release="https://github.com/$REPO/releases/latest/download"
  fi

  TMP=$(mktemp -d 2>/dev/null || mktemp -d -t lanius)
  trap 'rm -rf "$TMP"' EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM

  say ""
  say "  ${BOLD}Lanius${RESET} ${DIM}installer · $PLATFORM · $channel${RESET}"
  say ""

  step "Looking up the latest $channel release"
  fetch "$release/latest.json" "$TMP/latest.json" ||
    die "Could not read $release/latest.json"
  version=$(manifest_version "$TMP/latest.json")
  url=$(platform_url "$TMP/latest.json" "$PLATFORM")
  [ -n "$url" ] || die "The $channel release has no build for $PLATFORM"
  name=${url##*/}
  ok "Lanius ${version:-?} ($name)"

  step "Downloading"
  fetch_progress "$url" "$TMP/$name" || die "Download failed: $url"
  verify "$TMP/$name" "$name" "${url%/*}/SHA256SUMS"

  INSTALLED_HINT=""
  case "$PLATFORM" in
    darwin-*)
      step "Installing"
      install_mac "$TMP/$name"
      ;;
    linux-*)
      step "Installing"
      install_linux "$TMP/$name"
      ;;
  esac

  say ""
  say "  ${GREEN}${BOLD}Lanius ${version} is ready.${RESET} Start it with: ${BOLD}${INSTALLED_HINT}${RESET}"
  say "  ${DIM}Updates install from inside the app.${RESET}"
  say ""
}

main "$@"
