'use strict'

// Public release assets have unique IDs. A new release may shift page boundaries mid-request.
const installerFile = /^(?:RouteRU|Pingvilka)-\d+\.\d+\.\d+(?:[-+][a-z0-9.+-]+)?-Setup\.exe$/i

async function countInstallers(loadPage) {
  const seen = new Set()
  let total = 0
  for (let page = 1; ; page++) {
    const releases = await loadPage(page)
    if (!Array.isArray(releases)) throw new Error('Invalid release list')
    for (const release of releases) {
      if (release.draft) continue
      for (const asset of release.assets) {
        if (asset.state !== 'uploaded' || !installerFile.test(asset.name)) continue
        if (!Number.isSafeInteger(asset.id) || !Number.isSafeInteger(asset.download_count) || asset.download_count < 0)
          throw new Error('Invalid installer data')
        if (seen.has(asset.id)) continue
        seen.add(asset.id)
        total += asset.download_count
      }
    }
    if (releases.length < 100) break
  }
  if (!seen.size) throw new Error('No published installers')
  return total
}

function fetchInstallerCount(options) {
  return countInstallers(async (page) => {
    const response = await fetch(
      'https://api.github.com/repos/Muredsa/Pingvilka/releases?per_page=100&page=' + page,
      options,
    )
    if (!response.ok) throw new Error('GitHub HTTP ' + response.status)
    return response.json()
  })
}

function downloadLabel(n) {
  const words = { one: 'скачивание', few: 'скачивания', many: 'скачиваний' }
  return n.toLocaleString('ru-RU') + ' ' + words[new Intl.PluralRules('ru').select(n)]
}

async function showInstallCount() {
  const counter = document.getElementById('install-count')
  if (!counter) return
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10000)
  try {
    const total = await fetchInstallerCount({
      credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal,
    })
    counter.querySelector('span').textContent = downloadLabel(total)
    counter.hidden = false
  } catch {
    // An unavailable count should never look like zero or interfere with release downloads.
  } finally {
    clearTimeout(timer)
  }
}

if (typeof module !== 'undefined') module.exports = { countInstallers, downloadLabel, fetchInstallerCount }
else showInstallCount()
