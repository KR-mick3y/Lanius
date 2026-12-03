<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
defineProps({ korean: Boolean })
const source = 'https://github.com/mirusu400/Lanius/blob/main/docs/public/'
const platforms = [
  { id: 'unix', label: 'macOS / Linux', prompt: '$', script: 'install.sh' },
  { id: 'windows', label: 'Windows', prompt: 'PS>', script: 'install.ps1' },
]
// SSR always renders macOS / Linux; the visitor's platform is applied once mounted.
const selected = ref(0)
const platform = computed(() => platforms[selected.value])
const channel = ref('release')
const command = computed(() => {
  if (platform.value.id === 'windows') {
    const value = channel.value === 'nightly' ? 'nightly' : 'stable'
    return `powershell -NoProfile -Command { $env:LANIUS_CHANNEL='${value}'; irm https://lanius.app/install.ps1 | iex }`
  }
  return channel.value === 'nightly'
    ? 'curl -fsSL https://lanius.app/install.sh | sh -s -- --nightly'
    : 'curl -fsSL https://lanius.app/install.sh | sh'
})
const downloads = computed(() => channel.value === 'nightly'
  ? 'https://github.com/mirusu400/Lanius/releases/tag/nightly'
  : 'https://github.com/mirusu400/Lanius/releases/latest')
const copied = ref(false)
watch(command, () => { copied.value = false })
const tabs = ref([])
let resetTimer

onMounted(() => {
  const ua = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent
  if (/win/i.test(ua)) selected.value = 1
})
onUnmounted(() => window.clearTimeout(resetTimer))

function choose(index, focus = false) {
  selected.value = index
  if (focus) tabs.value[index]?.focus()
}
function onTabKey(event) {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
  if (step) choose((selected.value + step + platforms.length) % platforms.length, true)
  else if (event.key === 'Home') choose(0, true)
  else if (event.key === 'End') choose(platforms.length - 1, true)
  else return
  event.preventDefault()
}

function fallbackCopy(text) {
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  const ok = document.execCommand('copy')
  area.remove()
  return ok
}
async function copy() {
  const text = command.value
  let ok = false
  try {
    await navigator.clipboard.writeText(text)
    ok = true
  } catch {
    ok = fallbackCopy(text)
  }
  if (!ok || command.value !== text) return
  copied.value = true
  window.clearTimeout(resetTimer)
  resetTimer = window.setTimeout(() => { copied.value = false }, 2000)
}
</script>

<template>
  <div class="install">
    <p class="install-title">{{ korean ? '복사해서 터미널에 붙여넣으면 끝.' : 'Paste one line. You’re done.' }}</p>
    <div class="install-terminal">
      <div class="install-bar">
        <div class="install-channels" role="radiogroup" :aria-label="korean ? '설치 채널' : 'Install channel'">
          <label v-for="option in ['release', 'nightly']" :key="option">
            <input v-model="channel" type="radio" name="install-channel" :value="option">
            <span>{{ option === 'release' ? 'Release' : 'Nightly' }}</span>
          </label>
        </div>
        <div class="install-tabs" role="tablist" :aria-label="korean ? '운영체제' : 'Operating system'" @keydown="onTabKey">
          <button v-for="(p, i) in platforms" :key="p.id" :ref="el => { tabs[i] = el }" type="button" role="tab"
            :id="'install-tab-' + p.id" :aria-controls="'install-panel-' + p.id"
            :aria-selected="i === selected" :tabindex="i === selected ? 0 : -1" @click="choose(i)">{{ p.label }}</button>
        </div>
      </div>
      <div class="install-body" role="tabpanel" :id="'install-panel-' + platform.id" :aria-labelledby="'install-tab-' + platform.id">
        <code><span class="install-prompt" aria-hidden="true">{{ platform.prompt }}</span>{{ command }}</code>
        <button type="button" class="install-copy" :class="{ 'is-copied': copied }" @click="copy"
          :aria-label="korean ? '설치 명령 복사' : 'Copy install command'">
          {{ copied ? (korean ? '복사됨 ✓' : 'Copied ✓') : (korean ? '복사' : 'Copy') }}
        </button>
        <span class="install-status" aria-live="polite">{{ copied ? (korean ? '클립보드에 복사했습니다' : 'Copied to clipboard') : '' }}</span>
      </div>
    </div>
    <p class="install-links">
      <a :href="source + platform.script">{{ korean ? '스크립트 보기' : 'Read the script' }}</a>
      <span aria-hidden="true">·</span>
      <a :href="downloads">{{ korean ? '직접 다운로드' : 'Manual downloads' }}</a>
    </p>
  </div>
</template>

<style scoped>
.install { margin-top: 28px; max-width: 520px; }
.install-title { margin: 0 0 10px; color: var(--vp-c-text-1); font-size: 15px; font-weight: 650; line-height: 1.5; }
.install-terminal {
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: #0b0d0d;
  box-shadow: 0 12px 32px rgb(0 0 0 / 14%);
}
.install-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 12px;
  padding: 6px 8px;
  border-bottom: 1px solid rgb(255 255 255 / 8%);
  background: #151918;
}
.install-channels, .install-tabs { display: flex; gap: 2px; }
.install-tabs { margin-left: auto; }
.install-channels label { position: relative; cursor: pointer; }
.install-channels input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.install-channels span, .install-tabs button {
  display: block;
  padding: 4px 10px;
  border-radius: 6px;
  color: rgb(255 255 255 / 70%);
  font: 600 12px/1.5 var(--vp-font-family-mono);
  transition: color 120ms ease, background 120ms ease;
}
.install-channels label:hover span, .install-tabs button:hover { color: #fff; }
.install-channels input:checked + span { background: #234336; color: #b5f3d0; }
.install-tabs button[aria-selected='true'] { background: rgb(255 255 255 / 10%); color: #fff; }
.install-body { display: flex; align-items: center; gap: 12px; padding: 14px 10px 14px 16px; }
.install-body code {
  flex: 1;
  min-width: 0;
  padding: 0;
  background: none;
  color: #e8ecea;
  font: 500 13.5px/1.6 var(--vp-font-family-mono);
  overflow-wrap: anywhere;
}
.install-prompt { margin-right: 10px; color: var(--vp-c-brand-1); user-select: none; }
.install-copy {
  flex: none;
  min-width: 72px;
  padding: 7px 12px;
  border-radius: 8px;
  background: var(--vp-button-brand-bg);
  color: var(--vp-button-brand-text);
  font-size: 13px;
  font-weight: 650;
  transition: background 120ms ease, transform 120ms ease;
}
.install-copy:hover { background: var(--vp-button-brand-hover-bg); }
.install-copy:active { transform: scale(0.97); }
.install-copy.is-copied { background: var(--vp-c-green-2, #2f9e6b); color: #fff; }
.install-channels input:focus-visible + span, .install-tabs button:focus-visible, .install-copy:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
.install-status { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.install-links { display: flex; gap: 8px; margin: 10px 0 0; color: var(--vp-c-text-3); font-size: 13px; }
.install-links a { color: var(--vp-c-text-2); font-weight: 500; text-decoration: none; }
.install-links a:hover { color: var(--vp-c-brand-1); text-decoration: underline; }
@media (prefers-reduced-motion: reduce) {
  .install-tabs button, .install-copy { transition: none; }
}
</style>
