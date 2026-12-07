<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { workspaceScreens as slides } from './workspaceScreens.js'
const props = defineProps({ korean: Boolean })
const current = ref(0)
const playing = ref(false)
const hovered = ref(false)
const reduceMotion = ref(false)
const slide = computed(() => slides[current.value])
const label = computed(() => slide.value[props.korean ? 'ko' : 'en'])
const viewer = ref(null)
let timer
let motionPreference
let requested = 0

function enlarge() {
  playing.value = false
  requested = current.value
  viewer.value.showModal()
}
async function move(step) {
  const next = (requested + step + slides.length) % slides.length
  requested = next
  // Keep the visible frame in place until the new screenshot can be painted.
  const image = new Image()
  image.src = slides[next].image
  try {
    await image.decode()
  } catch {
    return
  }
  if (requested === next) current.value = next
}
function manual(step) {
  playing.value = false
  move(step)
}
function updateMotionPreference({ matches }) {
  reduceMotion.value = matches
  if (matches) playing.value = false
}
onMounted(() => {
  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  updateMotionPreference(motionPreference)
  playing.value = !reduceMotion.value
  motionPreference.addEventListener('change', updateMotionPreference)
  timer = window.setInterval(() => {
    if (playing.value && !hovered.value && !document.hidden) move(1)
  }, 6000)
})
onUnmounted(() => {
  motionPreference?.removeEventListener('change', updateMotionPreference)
  window.clearInterval(timer)
})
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
      <Transition name="preview-fade" :css="!reduceMotion">
        <img :key="current" :src="slide.image" alt="">
      </Transition>
    </button>
    <dialog ref="viewer" class="screenshot-viewer" aria-labelledby="screenshot-title"
      @click.self="viewer.close()" @keydown.left.exact.prevent="manual(-1)" @keydown.right.exact.prevent="manual(1)">
      <div class="viewer-content">
        <header>
          <strong id="screenshot-title" aria-live="polite" aria-atomic="true">{{ label }} · {{ current + 1 }}/{{ slides.length }}</strong>
          <button type="button" autofocus @click="viewer.close()">{{ korean ? '닫기' : 'Close' }} ×</button>
        </header>
        <div class="viewer-image">
          <Transition name="preview-fade" :css="!reduceMotion">
            <img :key="current" :src="slide.image" :alt="label">
          </Transition>
          <button type="button" class="viewer-nav viewer-prev"
            :aria-label="korean ? '이전 화면' : 'Previous screen'" @click="manual(-1)">
            <span aria-hidden="true">‹</span>
          </button>
          <button type="button" class="viewer-nav viewer-next"
            :aria-label="korean ? '다음 화면' : 'Next screen'" @click="manual(1)">
            <span aria-hidden="true">›</span>
          </button>
        </div>
        <footer><a :href="slide.href">{{ korean ? '더 알아보기' : 'Learn more' }} →</a></footer>
      </div>
    </dialog>
  </figure>
</template>

<style scoped>
figcaption, .preview-controls { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
button { min-width: 32px; min-height: 32px; border-radius: 4px; color: var(--vp-c-text-1); }
button:hover { background: var(--vp-c-default-soft); }
img { object-fit: contain; background: #101010; }
.preview-image, .viewer-image {
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  width: 100%;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: #101010;
}
.preview-image { cursor: zoom-in; }
.preview-image img, .viewer-image img {
  grid-area: 1 / 1;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}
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
.viewer-image { position: relative; max-height: 72dvh; }
.viewer-nav {
  position: absolute;
  z-index: 2;
  inset-block: 0;
  display: flex;
  align-items: center;
  width: 50%;
  padding-inline: clamp(8px, 2vw, 24px);
  cursor: pointer;
  user-select: none;
}
.viewer-prev { inset-inline-start: 0; justify-content: flex-start; }
.viewer-next { inset-inline-end: 0; justify-content: flex-end; }
.viewer-nav span {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 1px solid rgb(255 255 255 / 40%);
  border-radius: 50%;
  background: rgb(0 0 0 / 76%);
  color: #fff;
  font: 28px/1 var(--vp-font-family-base);
}
.viewer-nav:hover { background: none; }
.viewer-nav:hover span { background: #181818; border-color: #fff; }
.viewer-nav:focus-visible { outline: 2px solid #fff; outline-offset: -3px; }
.viewer-content footer { justify-content: flex-end; }
.viewer-content footer a {
  padding: 8px 16px;
  border-radius: 8px;
  background: var(--vp-button-brand-bg);
  color: var(--vp-button-brand-text);
  text-decoration: none;
}

@media (prefers-reduced-motion: no-preference) {
  .preview-fade-enter-active,
  .preview-fade-leave-active { transition: opacity 280ms ease-in-out; }
  .preview-fade-enter-active { z-index: 1; }
  .preview-fade-enter-from,
  .preview-fade-leave-to { opacity: 0; }

  @supports (transition-behavior: allow-discrete) and (overlay: auto) {
    .screenshot-viewer {
      opacity: 0;
      transition: opacity 220ms ease, display 220ms allow-discrete, overlay 220ms allow-discrete;
    }
    .screenshot-viewer[open] { opacity: 1; }
    .screenshot-viewer::backdrop {
      opacity: 0;
      transition: opacity 220ms ease, display 220ms allow-discrete, overlay 220ms allow-discrete;
    }
    .screenshot-viewer[open]::backdrop { opacity: 1; }

    @starting-style {
      .screenshot-viewer[open],
      .screenshot-viewer[open]::backdrop { opacity: 0; }
    }
  }
}
</style>
