// The download page: the button always points at the newest app.
import { boot, footFloor, $ } from './common.js'
import { shop } from './shop.js'
import { count } from './count.js'

boot()
footFloor()
shop().then((info) => {
  if (!info || !info.apk || !/^download\/[\w.-]+\.apk$/.test(info.apk)) return
  $('#get').href = info.apk
  $('#get-v').textContent = info.version
  if (info.size) $('#get-meta').textContent = (info.size / 1048576).toFixed(1) + ' MB · Android 8 and newer'
  // the file's own fingerprint, and its VirusTotal report once it has been scanned there
  if (/^[0-9a-f]{64}$/.test(info.sha256 || '')) {
    $('#sha').textContent = info.sha256
    $('#sha').hidden = $('#sha-row').hidden = false
    if (info.virustotal) {
      $('#vt').href = 'https://www.virustotal.com/gui/file/' + info.sha256
      $('#vt-line').hidden = false
    }
  }
})
$('#get').addEventListener('click', () => count('get'))
// the QR is for people on a computer; on a phone the button is right there
if (/Android/i.test(navigator.userAgent)) $('#get-qr').hidden = true
