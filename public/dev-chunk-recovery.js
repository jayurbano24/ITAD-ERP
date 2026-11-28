/** Solo desarrollo: recarga si el navegador pide chunks viejos o Server Actions desfasados. */
(function () {
  if (typeof window === 'undefined') return
  var KEY = 'itad-chunk-reloads'
  function msgOf(reason) {
    return (reason && reason.message) || String(reason || '')
  }
  function isChunk(reason) {
    var msg = msgOf(reason)
    return (
      (reason && reason.name === 'ChunkLoadError') ||
      msg.indexOf('ChunkLoadError') > -1 ||
      msg.indexOf('Loading chunk') > -1
    )
  }
  function isStaleServerAction(reason) {
    var msg = msgOf(reason)
    return (
      msg.indexOf('Failed to find Server Action') > -1 ||
      msg.indexOf('older or newer deployment') > -1
    )
  }
  function shouldReload(reason) {
    return isChunk(reason) || isStaleServerAction(reason)
  }
  function reload() {
    var n = +(sessionStorage.getItem(KEY) || 0)
    if (n >= 4) return
    sessionStorage.setItem(KEY, String(n + 1))
    try {
      var u = new URL(window.location.href)
      u.searchParams.set('_chunk', String(Date.now()))
      window.location.replace(u.toString())
    } catch (_e) {
      window.location.reload()
    }
  }
  window.addEventListener('unhandledrejection', function (e) {
    if (!shouldReload(e.reason)) return
    e.preventDefault()
    reload()
  })
  window.addEventListener('error', function (e) {
    if (!shouldReload(e.error || e.message)) return
    e.preventDefault()
    reload()
  })
})()