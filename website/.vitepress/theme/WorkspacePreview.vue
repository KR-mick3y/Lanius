<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
const props = defineProps({ korean: Boolean })
const slides = [
  ['03-proxy-history.png', '/proxy', 'Proxy history', '프록시 기록'],
  ['04-target-site-map.png', '/target', 'Target site map', '대상 사이트 맵'],
  ['06-replay-redacted.png', '/replay', 'Request replay', '요청 재전송'],
  ['07-fuzzer-run.png', '/fuzzer', 'Fuzzer results', '퍼징 결과'],
]
const current = ref(0)
const playing = ref(false)
const hovered = ref(false)
const slide = computed(() => slides[current.value])
const label = computed(() => slide.value[props.korean ? 3 : 2])
const viewer = ref(null)
function enlarge() {
  playing.value = false
  viewer.value.showModal()
}
let timer
function move(step) {
  current.value = (current.value + step + slides.length) % slides.length
}
function manual(step) {
  playing.value = false
  move(step)
}
onMounted(() => {
  playing.value = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  timer = window.setInterval(() => {
    if (playing.value && !hovered.value && !document.hidden) move(1)
  }, 6000)
})
onUnmounted(() => window.clearInterval(timer))
</script>

<template>
  <figure class="landing-preview" @mouseenter="hovered = true" @mouseleave="hovered = false" @focusin="playing = false">
    <figcaption>
      <span :aria-live="playing ? 'off' : 'polite'">{{ label }} · {{ current + 1 }}/{{ slides.length }}</span>
      <div class="preview-controls">
        <button type="button" :aria-label="korean ? '이전 화면' : 'Previous screen'" @click="manual(-1)">←</button>
        <button type="button" :aria-label="playing ? (korean ? '일시 정지' : 'Pause slideshow') : (korean ? '자동 재생' : 'Play slideshow')" @pointerdown.prevent @click="playing = !playing">{{ playing ? 'Ⅱ' : '▶' }}</button>
        <button type="button" :aria-label="korean ? '다음 화면' : 'Next screen'" @click="manual(1)">→</button>
      </div>
    </figcaption>
    <button class="preview-image" type="button" aria-haspopup="dialog"
      :aria-label="korean ? label + ' 화면 확대' : 'Enlarge ' + label" @click="enlarge">
      <img :src="'/showcase/' + slide[0]" :alt="label">
    </button>
    <dialog ref="viewer" class="screenshot-viewer" aria-labelledby="screenshot-title" @click.self="viewer.close()">
      <div class="viewer-content">
        <header>
          <strong id="screenshot-title">{{ label }}</strong>
          <button type="button" autofocus @click="viewer.close()">{{ korean ? '닫기' : 'Close' }} ×</button>
        </header>
        <img :src="'/showcase/' + slide[0]" :alt="label">
        <footer><a :href="slide[1]">{{ korean ? '더 알아보기' : 'Learn more' }} →</a></footer>
      </div>
    </dialog>
  </figure>
</template>

<style scoped>
figcaption, .preview-controls { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
button { min-width: 32px; min-height: 32px; border-radius: 4px; color: var(--vp-c-text-1); }
button:hover { background: var(--vp-c-default-soft); }
img { aspect-ratio: 16 / 10; object-fit: contain; background: #101010; }
.preview-image { display: block; width: 100%; cursor: zoom-in; }
.preview-image:focus-visible { outline-offset: -4px; }
.screenshot-viewer {
  position: fixed;
  inset: 0;
  width: min(1440px, 96vw);
  max-height: 95dvh;
  padding: 0;
  margin: auto;
  overflow: auto;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
}
.screenshot-viewer::backdrop { background: rgb(0 0 0 / 76%); }
.viewer-content header, .viewer-content footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
}
.viewer-content img { width: 100%; height: auto; max-height: 72dvh; aspect-ratio: auto; }
.viewer-content footer { justify-content: flex-end; }
.viewer-content footer a {
  padding: 8px 16px;
  border-radius: 8px;
  background: var(--vp-button-brand-bg);
  color: var(--vp-button-brand-text);
  text-decoration: none;
}
</style>
