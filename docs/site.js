'use strict'

// Both buttons stay usable even if GitHub's API is offline or rate limited.
const repo = 'Muredsa/Pingvilka'
const releaseBase = 'https://github.com/' + repo + '/releases'
const $ = (selector) => document.querySelector(selector)

function getInstaller(release) {
  if (!release || release.draft || release.prerelease || !/^v\d+\.\d+\.\d+$/.test(release.tag_name)) return
  const version = release.tag_name.slice(1)
  const asset = release.assets?.find(
    (a) =>
      ['RouteRU', 'Pingvilka'].some((name) => a.name === name + '-' + version + '-x64-Setup.exe') &&
      a.state === 'uploaded' &&
      Number.isSafeInteger(a.size) &&
      a.size > 0 &&
      a.browser_download_url === releaseBase + '/download/' + release.tag_name + '/' + a.name,
  )
  return asset && { version, size: asset.size, url: asset.browser_download_url }
}

async function checkRelease() {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch('https://api.github.com/repos/' + repo + '/releases/latest', {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    })
    if (!response.ok) return
    const installer = getInstaller(await response.json())
    if (!installer) return
    document.querySelectorAll('a.download').forEach((a) => {
      a.href = installer.url
      a.title = 'Скачать установщик ' + installer.version + ' с GitHub'
    })
    $('#version').textContent = 'Версия ' + installer.version
    $('#size').textContent =
      (installer.size / 1048576).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + ' МБ'
  } catch {
    // Static links point to the latest release, never to a pinned older binary.
  } finally {
    clearTimeout(timeout)
  }
}
checkRelease()

const menu = $('.menu')
function showMenu(open) {
  $('#nav').classList.toggle('open', open)
  menu.setAttribute('aria-expanded', String(open))
  menu.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu')
}
menu.addEventListener('click', () => showMenu(menu.getAttribute('aria-expanded') !== 'true'))
document.addEventListener('click', (e) => {
  if (!menu.contains(e.target)) showMenu(false)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    showMenu(false)
    menu.focus()
  }
})
document
  .querySelectorAll('[data-close]')
  .forEach((btn) => btn.addEventListener('click', () => btn.closest('dialog').close()))
document.querySelectorAll('dialog').forEach((dlg) =>
  dlg.addEventListener('click', (e) => {
    const b = dlg.getBoundingClientRect()
    if (
      e.target === dlg &&
      (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
    )
      dlg.close()
  }),
)
$('#enlarge').addEventListener('click', () => $('#viewer').showModal())

// No user-entered rule leaves this page. This is an in-memory simulation.
const defaults = [
  { kind: 'site', icon: 'one', name: '1С:Фреш', direct: true },
  { kind: 'app', name: 'RuDesktop', direct: true },
  { kind: 'site', name: 'example.org', direct: false },
  { kind: 'net', name: '192.168.1.0/24', direct: false },
]
const rows = $('#rows')
let rules = []
const plural = new Intl.PluralRules('ru')
function countText(n) {
  const word = { one: 'запись', few: 'записи', many: 'записей' }
  return n + ' ' + word[plural.select(n)]
}
function updateTotals(message = '') {
  const n = rules.filter((rule) => rule.direct).length
  const vpn = rules.length - n
  $('#direct-count').textContent = countText(n)
  $('#vpn-count').textContent = countText(vpn)
  $('.network').classList.toggle('none-direct', !n)
  $('.network').classList.toggle('none-vpn', !vpn)
  $('#status').textContent = message + ' Напрямую ' + n + ', через VPN ' + vpn + '.'
}
function highlight(direct) {
  const dest = $(direct ? '.dest.direct' : '.dest.vpn')
  dest.classList.remove('highlight')
  requestAnimationFrame(() => requestAnimationFrame(() => dest.classList.add('highlight')))
}
function addRule(rule) {
  rules.push(rule)
  const btn = document.createElement('button')
  btn.className = 'rule'
  btn.type = 'button'
  btn.setAttribute('role', 'switch')
  btn.setAttribute('aria-label', rule.name + ' напрямую')
  const tile = document.createElement('span')
  tile.className = 'tile ' + (rule.icon || rule.kind)
  tile.setAttribute('aria-hidden', 'true')
  if (rule.icon === 'one') tile.textContent = '1С'
  else {
    const type = { site: 'globe', app: 'app', net: 'lan' }[rule.kind]
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('class', 'icon')
    const use = document.createElementNS(svg.namespaceURI, 'use')
    use.setAttribute('href', '#i-' + type)
    svg.append(use)
    tile.append(svg)
  }
  const label = document.createElement('strong')
  label.textContent = rule.name
  label.title = rule.name
  const state = document.createElement('span')
  state.className = 'state'
  const toggle = document.createElement('span')
  toggle.className = 'switch'
  btn.append(tile, label, state, toggle)
  function render() {
    state.textContent = rule.direct ? 'Напрямую' : 'Через VPN'
    btn.setAttribute('aria-checked', String(rule.direct))
  }
  render()
  btn.addEventListener('click', () => {
    rule.direct = !rule.direct
    render()
    highlight(rule.direct)
    updateTotals(rule.name + ' — ' + state.textContent + '.')
  })
  rows.append(btn)
  return btn
}
function reset() {
  rules = []
  rows.replaceChildren()
  defaults.forEach((rule) => addRule({ ...rule }))
  updateTotals()
}
reset()
$('#reset').addEventListener('click', () => {
  reset()
  updateTotals('Демо сброшено.')
})

const addDialog = $('#add-dialog')
const form = $('#new-rule')
const target = $('#target')
const kind = $('#kind')
function field() {
  const [label, example] = {
    app: ['Имя программы', 'Браузер.exe'],
    net: ['IP-адрес или подсеть IPv4', '192.168.0.0/24'],
    site: ['Адрес сайта', 'example.ru'],
  }[kind.value]
  $('#field-name').textContent = label
  target.placeholder = example
  target.value = ''
  target.setCustomValidity('')
}
$('#add').addEventListener('click', () => {
  form.reset()
  field()
  addDialog.showModal()
})
kind.addEventListener('change', field)
target.addEventListener('input', () => target.setCustomValidity(''))
function entryName(type, value) {
  if (type === 'site') {
    const mask = value.startsWith('*.')
    const text = mask ? value.slice(2) : value
    const parsed = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text)
    const name = parsed.hostname.replace(/\.$/, '')
    if (
      parsed.username ||
      parsed.password ||
      (!mask && !name.includes('.')) ||
      !name.split('.').every((s) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i.test(s))
    )
      return ''
    return (mask ? '*.' : '') + name
  }
  if (type === 'net') {
    const match = /^(\d{1,3}(?:\.\d{1,3}){3})(?:\/([0-9]|[12]\d|3[0-2]))?$/.exec(value)
    return match && match[1].split('.').every((n) => Number(n) <= 255 && String(Number(n)) === n) ? value : ''
  }
  const app = value.split(/[\\/]/).pop()
  return /[<>:"|?*]/.test(app) ? '' : app
}
form.addEventListener('submit', (event) => {
  event.preventDefault()
  let name = ''
  try {
    name = entryName(kind.value, target.value.trim())
  } catch {
    name = ''
  }
  if (!name || rules.some((rule) => rule.name.toLowerCase() === name.toLowerCase())) {
    target.setCustomValidity(
      name ? 'Такая запись уже есть в списке.' : 'Проверьте значение. Пример — ' + target.placeholder,
    )
    target.reportValidity()
    return
  }
  const btn = addRule({ kind: kind.value, name, direct: true })
  addDialog.close()
  btn.focus()
  highlight(true)
  updateTotals('Добавлено в демо. ' + name + '.')
})
