// The facts every public surface repeats: the page head, structured data, llms.txt.
// Keep them true to the code (D59); change them here, not page by page.
import tauri from "../../../src-tauri/tauri.conf.json";

export const SITE = "https://usageos.app";
export const REPO = "https://github.com/f-gozie/usage-os";
export const MAKER = { name: "Littleworks", url: "https://littleworks.studio" };

export const VERSION: string = tauri.version;
export const MIN_MACOS: string = tauri.bundle.macOS.minimumSystemVersion;

export const ONE_LINE =
  "UsageOS is a free, open-source time tracker for Mac that keeps everything on your machine.";

export const DOWNLOAD_PATH = "/download";
export const DMG_DETAIL = `Universal · macOS ${MIN_MACOS.replace(/\.0$/, "")}+ · ~15 MB`;
export const BREW = "brew install --cask f-gozie/tap/usageos";
