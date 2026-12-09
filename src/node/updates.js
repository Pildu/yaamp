// Обновления. При запуске смотрим последний релиз на GitHub; окно появляется,
// только если там версия новее установленной. «Обновить» скачивает её прямо
// в приложении: на Windows и в AppImage ставит electron-updater и перезапускает
// плеер; на macOS скачивается установщик .pkg и открывается после выхода
// (приложение подписано без Apple ID, поэтому замена на месте там не работает).
// Для .deb проверка не работает: такие сборки обновляются вручную.

const fs = require('fs')
const path = require('path')
const { autoUpdater } = require('electron-updater')
const log = require('electron-log')
const { app, dialog, shell, net } = require('electron')
const isDev = require('electron-is-dev')
const htmlToText = require('html-to-text')
const mainWindow = require('./main-window')
const { t } = require('./i18n')

const REPO = 'Pildu/yaamp'
const RELEASES_URL = `https://github.com/${REPO}/releases/latest`
const IS_MAC = process.platform === 'darwin'

let downloading = false

function parseVersion(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(String(version || ''))
  return match ? match.slice(1).map(Number) : null
}

// true, только если latest строго новее current.
function isNewer(latest, current) {
  const a = parseVersion(latest)
  const b = parseVersion(current)
  if (!a || !b) return false
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i]
  }
  return false
}

function formatReleaseNotes(notes) {
  if (!notes) {
    return ''
  }
  const html = Array.isArray(notes)
    ? notes.reduce((acc, n) => acc + n.version + '<hr>' + (n.note || ''), '')
    : String(notes)
  const text = htmlToText.fromString(html, { singleNewLineParagraphs: true })
  return whatsNew(text)
}

// Из заметок к релизу — только раздел «Что нового»: установка в окне не нужна.
function whatsNew(text) {
  const lines = text.split('\n')
  const start = lines.findIndex((line) => /^(ЧТО НОВОГО|WHAT'S NEW)\s*$/i.test(line.trim()))
  if (start === -1) return text.length > 800 ? `${text.slice(0, 800)}…` : text
  const rest = lines.slice(start + 1)
  // Следующий заголовок htmlToText пишет заглавными буквами.
  const end = rest.findIndex((line) => /^[A-ZА-ЯЁ0-9 ()]{4,}$/.test(line.trim()))
  return rest.slice(0, end === -1 ? undefined : end).join('\n').trim()
}

function playerWindow() {
  const win = mainWindow.get()
  return win && !win.isDestroyed() ? win : null
}

function showBox(options) {
  const win = playerWindow()
  return win ? dialog.showMessageBox(win, options) : dialog.showMessageBox(options)
}

// Прогресс скачивания на значке в Dock или на панели задач; -1 убирает его.
function setProgress(value) {
  const win = playerWindow()
  if (win) win.setProgressBar(value)
}

function notify(text) {
  const win = playerWindow()
  if (win) win.webContents.send('showMessage', text)
}

async function downloadFailed(error) {
  downloading = false
  setProgress(-1)
  log.error('Update download failed', error)
  const { response } = await showBox({
    type: 'warning',
    buttons: [t('updateOpenPage'), t('updateCancel')],
    defaultId: 0,
    cancelId: 1,
    title: t('updateTitle'),
    message: t('updateFailed'),
    detail: String((error && error.message) || error),
    noLink: true,
  })
  if (response === 0) shell.openExternal(RELEASES_URL)
}

function downloadFile(url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const request = net.request(url)
    request.on('response', (response) => {
      if (response.statusCode !== 200) {
        reject(new Error(`HTTP ${response.statusCode}: ${url}`))
        return
      }
      const length = response.headers['content-length']
      const total = Number(Array.isArray(length) ? length[0] : length) || 0
      let received = 0
      const out = fs.createWriteStream(file)
      out.on('error', reject)
      response.on('data', (chunk) => {
        received += chunk.length
        out.write(chunk)
        if (total) onProgress(received / total)
      })
      response.on('end', () => out.end(() => resolve(received)))
      response.on('error', reject)
    })
    request.on('error', reject)
    request.end()
  })
}

async function updateMac(version) {
  const name = `Yaamp-${version}${process.arch === 'arm64' ? '-arm64' : ''}.pkg`
  const url = `https://github.com/${REPO}/releases/download/v${version}/${name}`
  const file = path.join(app.getPath('temp'), name)
  await downloadFile(url, `${file}.part`, setProgress)
  fs.renameSync(`${file}.part`, file)
  downloading = false
  setProgress(-1)
  const { response } = await showBox({
    type: 'info',
    buttons: [t('updateInstallNow'), t('updateLater')],
    defaultId: 0,
    cancelId: 1,
    title: t('updateTitle'),
    message: t('updateReadyMac', { version }),
    noLink: true,
  })
  if (response !== 0) return
  // Установщик заменяет Yaamp.app, поэтому плеер закрывается.
  const error = await shell.openPath(file)
  if (error) throw new Error(error)
  app.quit()
}

function startUpdate(version) {
  if (downloading) return
  downloading = true
  notify(t('updateDownloading', { version }))
  const update = IS_MAC ? updateMac(version) : autoUpdater.downloadUpdate()
  update.catch(downloadFailed)
}

async function offerUpdate(info) {
  const current = app.getVersion()
  if (!isNewer(info.version, current)) {
    log.info(`Release ${info.version} is not newer than ${current}, no update offered`)
    return
  }
  const { response } = await showBox({
    type: 'info',
    buttons: [t('updateNow'), t('updateLater')],
    defaultId: 0,
    cancelId: 1,
    title: t('updateTitle'),
    message: t('updateMessage', { version: info.version, current }),
    detail: formatReleaseNotes(info.releaseNotes),
    noLink: true,
  })
  if (response === 0) startUpdate(info.version)
}

function checkForUpdatesAndNotify() {
  if (isDev && !process.env.YAAMP_CHECK_UPDATES) {
    console.warn('Updates are not checked in dev mode')
    return
  }

  autoUpdater.autoDownload = false
  // Скачанное, но не установленное сразу обновление ставится при выходе.
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.fullChangelog = true
  autoUpdater.logger = log

  autoUpdater.on('update-available', (info) => {
    log.info('Got info about update available', info)
    offerUpdate(info).catch((err) => log.error('Update dialog failed', err))
  })

  autoUpdater.on('download-progress', (progress) => {
    setProgress(progress.percent / 100)
  })

  autoUpdater.on('update-downloaded', async (info) => {
    downloading = false
    setProgress(-1)
    const { response } = await showBox({
      type: 'info',
      buttons: [t('updateRestartNow'), t('updateLater')],
      defaultId: 0,
      cancelId: 1,
      title: t('updateTitle'),
      message: t('updateReady', { version: info.version }),
      noLink: true,
    })
    if (response === 0) {
      // Тихая установка и перезапуск плеера.
      setImmediate(() => autoUpdater.quitAndInstall(true, true))
    }
  })

  autoUpdater.on('error', (err) => {
    log.error('Update check failed', err)
  })

  autoUpdater.checkForUpdates().catch((err) => log.error('Update check failed', err))
}

module.exports = checkForUpdatesAndNotify
module.exports.isNewer = isNewer
