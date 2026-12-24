import {
  APP_VERSION,
  DMG_DOWNLOAD_URL,
  DMG_FILENAME,
  DMG_FILE_SIZE_LABEL,
  DMG_LATEST_FILENAME,
} from './buildScriptGenerator';

export const GITHUB_REPO = 'deanet/bedugTimes';
export const GITHUB_LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
export const GITHUB_RELEASES_LATEST_PAGE = `https://github.com/${GITHUB_REPO}/releases/latest`;

export interface LatestReleaseInfo {
  version: string;
  tagName: string;
  filename: string;
  downloadUrl: string;
  fileSizeLabel: string;
  releasePageUrl: string;
}

export const DEFAULT_RELEASE: LatestReleaseInfo = {
  version: APP_VERSION,
  tagName: `v${APP_VERSION}`,
  filename: DMG_FILENAME,
  downloadUrl: DMG_DOWNLOAD_URL,
  fileSizeLabel: DMG_FILE_SIZE_LABEL,
  releasePageUrl: GITHUB_RELEASES_LATEST_PAGE,
};

const CACHE_KEY = 'bedugtimes_latest_release_v3';
const CACHE_TTL_MS = 5 * 60 * 1000;

interface CachedRelease {
  ts: number;
  data: LatestReleaseInfo;
}

interface GitHubAsset {
  name?: string;
  size?: number;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  html_url?: string;
  assets?: GitHubAsset[];
}

function formatMegabytesId(bytes: number): string {
  const mb = bytes / 1_000_000;
  return `${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(mb)} MB`;
}

export async function fetchLatestGithubRelease(
  signal?: AbortSignal
): Promise<LatestReleaseInfo> {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CachedRelease;
      if (parsed?.data && Date.now() - parsed.ts < CACHE_TTL_MS) {
        return parsed.data;
      }
    }
  } catch {
    // Ignore storage access errors
  }

  try {
    const response = await fetch(GITHUB_LATEST_RELEASE_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal,
    });
    if (!response.ok) return DEFAULT_RELEASE;

    const json = (await response.json()) as GitHubReleaseResponse;
    const assets = Array.isArray(json.assets) ? json.assets : [];

    // Prefer permanent versionless bedugTimes.dmg when available, otherwise use any .dmg asset
    const dmgAsset =
      assets.find(
        (asset) =>
          typeof asset.name === 'string' &&
          asset.name.toLowerCase() === DMG_LATEST_FILENAME.toLowerCase()
      ) ??
      assets.find(
        (asset) =>
          typeof asset.name === 'string' && asset.name.toLowerCase().endsWith('.dmg')
      );

    if (!dmgAsset || !dmgAsset.name) {
      return DEFAULT_RELEASE;
    }

    const rawTag = typeof json.tag_name === 'string' ? json.tag_name.trim() : DEFAULT_RELEASE.tagName;
    const cleanVersion = rawTag.replace(/^v/i, '') || DEFAULT_RELEASE.version;
    const latestDownloadUrl = `https://github.com/${GITHUB_REPO}/releases/latest/download/${encodeURIComponent(dmgAsset.name)}`;

    const info: LatestReleaseInfo = {
      version: cleanVersion,
      tagName: rawTag || `v${cleanVersion}`,
      filename: dmgAsset.name,
      downloadUrl: latestDownloadUrl,
      fileSizeLabel:
        typeof dmgAsset.size === 'number' && dmgAsset.size > 0
          ? formatMegabytesId(dmgAsset.size)
          : DEFAULT_RELEASE.fileSizeLabel,
      releasePageUrl:
        typeof json.html_url === 'string' ? json.html_url : GITHUB_RELEASES_LATEST_PAGE,
    };

    try {
      const payload: CachedRelease = { ts: Date.now(), data: info };
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }

    return info;
  } catch {
    return DEFAULT_RELEASE;
  }
}
