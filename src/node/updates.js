const { autoUpdater } = require('electron-updater')
const log = require('electron-log')
const electron = require('electron')
const isDev = require('electron-is-dev')
const htmlToText = require('html-to-text')

const RELEASES_URL = 'https://github.com/Pildu/yaamp/releases/latest'

function formatReleaseNotes(notes) {
  if (!notes) {
    return ''
  }
  const html = Array.isArray(notes)
    ? notes.reduce((acc, n) => acc + n.version + '<hr>' + (n.note || ''), '')
    : String(notes)
  return htmlToText.fromString(html, { singleNewLineParagraphs: true })
}

function checkForUpdatesAndNotify() {
  if (isDev) {
    console.warn('Updates are not checked in dev mode')
    return
  }

  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false
  autoUpdater.fullChangelog = true
  autoUpdater.logger = log

  autoUpdater.on('update-available', (info) => {
    log.info('Got info about update available', info)
    electron.dialog.showMessageBox({
      type: 'none',
      buttons: ['Открыть', 'Отмена'],
      title: 'Доступна новая версия',
      message: [
        `Доступна новая версия: ${info.version}.`,
        ` Хотите её скачать?`,
      ].join(''),
      detail: formatReleaseNotes(info.releaseNotes),
      noLink: true,
    }).then(({ response }) => {
      if (response === 0) {
        electron.shell.openExternal(RELEASES_URL)
      }
    }).catch((err) => log.error('Update dialog failed', err))
  })

  autoUpdater.on('error', (err) => {
    log.error('Update check failed', err)
  })

  autoUpdater.checkForUpdates()
}

module.exports = checkForUpdatesAndNotify
