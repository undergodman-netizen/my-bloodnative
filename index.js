// Blood Viewer — JS bridge ("files" module) for the Blood app.
//
// Blood calls these by name with v.call("files", "<method>", "[args]")
// and gets the returned value back as JSON. Packages are require()d
// inside each method so the browser preview (which cannot load native
// packages) still boots; a failed call comes back as ok=false instead.
import { services } from 'blood-native'
import 'blood-native/entry'

let audioPlayer = null
let audioUri = ''

function baseName(uri) {
  const clean = String(uri || '').split('?')[0]
  const parts = clean.split('/')
  return decodeURIComponent(parts[parts.length - 1] || 'file')
}

function norm(asset) {
  return {
    uri: asset.uri || '',
    name: asset.name || asset.fileName || baseName(asset.uri),
    size: Math.round(asset.size || asset.fileSize || 0),
    mimeType: asset.mimeType || '',
  }
}

function audioState() {
  if (!audioPlayer) return { playing: false, position: 0, duration: 0 }
  return {
    playing: !!audioPlayer.playing,
    position: Math.round(audioPlayer.currentTime || 0),
    duration: Math.round(audioPlayer.duration || 0),
  }
}

// Read a file:// uri as bytes. SDK 58 File API first, legacy fallback.
async function readBytes(uri) {
  try {
    const FS = require('expo-file-system')
    if (FS.File) {
      const file = new FS.File(uri)
      if (file.exists && typeof file.bytesSync === 'function') return file.bytesSync()
    }
  } catch (e) { /* fall through to legacy */ }
  const legacy = require('expo-file-system/legacy')
  const b64 = await legacy.readAsStringAsync(uri, { encoding: legacy.EncodingType.Base64 })
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

// ZIP central directory: entry names + uncompressed sizes.
function zipEntries(bytes) {
  const out = []
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const decoder = new TextDecoder()
  let eocd = -1
  const floor = Math.max(0, bytes.length - 22 - 65536)
  for (let i = bytes.length - 22; i >= floor; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) return out
  const count = view.getUint16(eocd + 10, true)
  let off = view.getUint32(eocd + 16, true)
  for (let n = 0; n < count && off + 46 <= bytes.length; n++) {
    if (view.getUint32(off, true) !== 0x02014b50) break
    const size = view.getUint32(off + 24, true)
    const nameLen = view.getUint16(off + 28, true)
    const extraLen = view.getUint16(off + 30, true)
    const commentLen = view.getUint16(off + 32, true)
    out.push({ name: decoder.decode(bytes.subarray(off + 46, off + 46 + nameLen)), size })
    off += 46 + nameLen + extraLen + commentLen
    if (out.length >= 500) break
  }
  return out
}

services.add('files', {
  pickDocument: async () => {
    const picker = require('expo-document-picker')
    const result = await picker.getDocumentAsync({
      type: '*/*',
      multiple: true,
      copyToCacheDirectory: true,
    })
    if (result.canceled) return { canceled: true, assets: [] }
    return { canceled: false, assets: (result.assets || []).map(norm) }
  },

  pickPhotos: async () => {
    const picker = require('expo-image-picker')
    const result = await picker.launchImageLibraryAsync({
      mediaType: 'mixed',
      allowsMultipleSelection: true,
      quality: 1,
    })
    if (result.canceled) return { canceled: true, assets: [] }
    return { canceled: false, assets: (result.assets || []).map(norm) }
  },

  pickCamera: async () => {
    const picker = require('expo-image-picker')
    const result = await picker.launchCameraAsync({ mediaType: 'image', quality: 1 })
    if (result.canceled) return { canceled: true, assets: [] }
    return { canceled: false, assets: (result.assets || []).map(norm) }
  },

  readText: async (uri, cap) => {
    const bytes = await readBytes(uri)
    const limit = cap && cap > 0 ? Math.min(cap, bytes.length) : bytes.length
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, limit))
    return { text, size: bytes.length }
  },

  zipList: async (uri) => {
    const bytes = await readBytes(uri)
    return { entries: zipEntries(bytes) }
  },

  share: async (uri, title) => {
    const sharing = require('expo-sharing')
    if (!(await sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device')
    await sharing.shareAsync(uri, { dialogTitle: title || 'Open with…' })
    return { shared: true }
  },

  audioPlay: (uri) => {
    const { createAudioPlayer } = require('expo-audio')
    if (audioPlayer && audioUri === uri) {
      audioPlayer.play()
    } else {
      if (audioPlayer) { try { audioPlayer.release() } catch (e) { /* already gone */ } }
      audioPlayer = createAudioPlayer(uri)
      audioUri = uri
      audioPlayer.play()
    }
    return audioState()
  },

  audioPause: () => {
    if (audioPlayer) audioPlayer.pause()
    return audioState()
  },

  audioSeek: (seconds) => {
    if (audioPlayer) audioPlayer.seekTo(seconds)
    return audioState()
  },

  audioState: () => audioState(),

  audioRelease: () => {
    if (audioPlayer) { try { audioPlayer.release() } catch (e) { /* already gone */ } }
    audioPlayer = null
    audioUri = ''
    return { playing: false, position: 0, duration: 0 }
  },
})
