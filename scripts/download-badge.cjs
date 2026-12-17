'use strict'

const { fetchInstallerCount, downloadLabel } = require('../docs/downloads.js')
const { execFileSync } = require('node:child_process')

function badge(count) {
  const label = downloadLabel(count)
  const w = 244 + Math.max(0, label.length - 14) * 9
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="32" viewBox="0 0 ${w} 32" role="img" aria-label="${label} установщиков всех версий">
  <title>${label} установщиков всех версий с GitHub</title>
  <rect x=".5" y=".5" width="${w-1}" height="31" rx="15.5" fill="#09213f" stroke="#2062a4"/>
  <path d="M23 8v10m-4-4 4 4 4-4m-11 4v3h14v-3" fill="none" stroke="#5dd6ff" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/>
  <text x="${w / 2 + 10}" y="21" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="14" font-weight="600" fill="#f4f9ff">${label}<tspan fill="#8bdcff"> · все версии</tspan></text>
</svg>
`
}

function github(method, path, body) {
  const args = ['api', '--hostname', 'github.com', '--method', method, path]
  if (body) args.push('--input', '-')
  return JSON.parse(execFileSync('gh', args, {
    encoding: 'utf8', input: JSON.stringify(body), windowsHide: true, timeout: 30000,
  }))
}

async function updateBadge(count, api) {
  const path = 'repos/Muredsa/Pingvilka/contents/downloads.svg'
  const branch = 'download-stats'
  const current = await api('GET', path + '?ref=' + branch)
  const svg = badge(count)
  if (Buffer.from(current.content, 'base64').toString() === svg) return false
  await api('PUT', path, {
    branch, sha: current.sha, message: 'Скачивания установщиков — ' + count,
    content: Buffer.from(svg).toString('base64'),
  })
  return true
}

async function main() {
  const headers = {}
  if (process.env.GH_TOKEN) headers.Authorization = 'Bearer ' + process.env.GH_TOKEN
  const count = await fetchInstallerCount({ headers, signal: AbortSignal.timeout(30000) })
  if (process.argv.includes('--publish')) {
    const changed = await updateBadge(count, github)
    console.log(downloadLabel(count), changed ? '— значок обновлён' : '— без изменений')
  } else {
    process.stdout.write(badge(count))
  }
}

if (require.main === module) main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
module.exports = { badge, updateBadge }
