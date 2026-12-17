const test = require('node:test')
const assert = require('node:assert/strict')
const { countInstallers, downloadLabel } = require('../docs/downloads.js')
const { badge, updateBadge } = require('../scripts/download-badge.cjs')

const asset = (id, name, count) => ({ id, name, download_count: count, state: 'uploaded' })
const old = asset(1, 'RouteRU-0.1.4-x64-Setup.exe', 6)
const current = asset(2, 'RouteRU-0.2.3-x64-Setup.exe', 5)
const load = (...pages) => async (page) => pages[page - 1]

test('counts only published installers, including old names and prereleases', async () => {
  const ignored = ['.sha256', '.sig', '.zip', '.json'].map((suffix, i) => asset(10 + i, current.name + suffix, 75))
  const releases = [
    { assets: [old, ...ignored, asset(20, 'RouteRU-update.json', 41), asset(21, 'helper.exe', 40)] },
    { assets: [current, asset(22, 'Other-1.0-x64-Setup.exe', 100)] },
    { prerelease: true, assets: [asset(3, 'Pingvilka-0.4.0-rc.1-arm64-Setup.exe', 2)] },
    { draft: true, assets: [asset(4, 'Pingvilka-0.3.9-x64-Setup.exe', 70)] },
    { assets: [{ ...current, id: 5, state: 'starter', download_count: 101 }] },
  ]
  assert.equal(await countInstallers(load(releases)), 13)
})
test('reads past 100 releases without double-counting an asset when a page shifts', async () => {
  const page = Array.from({ length: 100 }, () => ({ assets: [old] }))
  assert.equal(await countInstallers(load(page, [{ assets: [old, current] }])), 11)
})
test('does not display partial or malformed data as a total', async () => {
  await assert.rejects(countInstallers(load(Array(100).fill({ assets: [old] }))))
  await assert.rejects(countInstallers(load([{ assets: [{ ...current, download_count: null }] }])))
  await assert.rejects(countInstallers(load({ message: 'rate limited' })))
  await assert.rejects(countInstallers(load([])))
  assert.equal(await countInstallers(load([{ assets: [{ ...current, download_count: 0 }] }])), 0)
})
test('Russian numerals', () => {
  assert.deepEqual([1, 2, 5, 11, 14, 21, 34].map(downloadLabel), [
    '1 скачивание', '2 скачивания', '5 скачиваний', '11 скачиваний', '14 скачиваний', '21 скачивание', '34 скачивания',
  ])
})
test('README renders the same exact count, without rounding or per-run timestamps', () => {
  assert.match(badge(34), /34 скачивания/)
  assert.match(badge(12123), /12\s123 скачивания/)
  assert.equal(badge(34), badge(34))
})
test('only updates the stats branch on change and checks the previous revision', async () => {
  const calls = []
  const api = (method, path, body) => {
    if (method === 'GET') {
      assert.match(path, /downloads\.svg\?ref=download-stats$/)
      return { sha: 'previous', content: Buffer.from(badge(34)).toString('base64') }
    }
    calls.push({method, path, body})
  }
  await updateBadge(34, api)
  assert.equal(calls.length, 0)
  await updateBadge(35, api)
  assert.equal(calls.length, 1)
  const [{method, path, body}] = calls
  assert.equal(method, 'PUT')
  assert.equal(path, 'repos/Muredsa/Pingvilka/contents/downloads.svg')
  assert.equal(body.branch, 'download-stats')
  assert.equal(body.sha, 'previous')
  assert.equal(Buffer.from(body.content, 'base64').toString(), badge(35))
})
