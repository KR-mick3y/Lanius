<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { workspaceScreens } from './workspaceScreens.js'

const props = defineProps({ korean: Boolean })
const descriptions = {
  en: [
    ['See every request', 'Capture browser traffic live and inspect both sides of the exchange.'],
    ['Map the attack surface', 'Organise hosts, paths, methods, status codes, and scope in one tree.'],
    ['Change it and send again', 'Edit a captured request, compare responses, and inspect encoded values.'],
    ['Scale up the test', 'Run payload sets through marked positions and surface response outliers.'],
  ],
  ko: [
    ['요청과 응답 살펴보기', '브라우저 트래픽을 실시간으로 캡처하고 요청과 응답을 나란히 확인하세요.'],
    ['공격 표면 파악하기', '호스트와 경로를 트리로 펼쳐 HTTP 메서드, 상태 코드, 테스트 범위를 확인하세요.'],
    ['요청을 수정하고 재전송하기', '캡처한 요청을 편집하고 응답 차이와 인코딩된 값을 확인하세요.'],
    ['여러 입력값으로 테스트하기', '지정한 위치에 페이로드를 바꿔 넣고 다른 결과를 내는 응답을 찾아보세요.'],
  ],
}
const language = computed(() => props.korean ? 'ko' : 'en')
const steps = computed(() => descriptions[language.value])
const list = ref(null)
const stage = ref(null)
const active = ref(0)
const displayed = ref(0)
const reduceMotion = ref(false)
const screen = computed(() => workspaceScreens[displayed.value])
let frame = 0
let stacked
let motionPreference

function updateStep() {
  frame = 0
  const center = window.innerHeight * 0.47
  const readingLine = stacked.matches
    ? Math.min(window.innerHeight - 24, Math.max(center, stage.value.getBoundingClientRect().bottom + 48))
    : center
  const rows = list.value.children
  let index = 0
  while (index + 1 < rows.length && rows[index + 1].getBoundingClientRect().top <= readingLine) {
    index++
  }
  active.value = index
}

function scheduleStep() {
  if (!frame) frame = window.requestAnimationFrame(updateStep)
}

function updateMotionPreference({ matches }) {
  reduceMotion.value = matches
}

watch(active, async (index, previous, onCleanup) => {
  let cancelled = false
  onCleanup(() => { cancelled = true })
  if (index === displayed.value) return

  // Keep the current screen visible if the next image is still loading.
  const image = new Image()
  image.src = workspaceScreens[index].image
  try {
    await image.decode()
  } catch {
    return
  }
  if (!cancelled) displayed.value = index
})

onMounted(() => {
  stacked = window.matchMedia('(max-width: 760px)')
  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  updateMotionPreference(motionPreference)
  motionPreference.addEventListener('change', updateMotionPreference)
  window.addEventListener('scroll', scheduleStep, { passive: true })
  window.addEventListener('resize', scheduleStep)
  scheduleStep()
})

onUnmounted(() => {
  motionPreference?.removeEventListener('change', updateMotionPreference)
  window.removeEventListener('scroll', scheduleStep)
  window.removeEventListener('resize', scheduleStep)
  window.cancelAnimationFrame(frame)
})
</script>

<template>
  <div class="workspace-tour">
    <figure ref="stage" class="tour-stage">
      <figcaption>{{ screen[language] }}</figcaption>
      <div class="tour-screen">
        <Transition name="tour-screen" :css="!reduceMotion">
          <img :key="screen.image" :src="screen.image" :alt="screen[language]" loading="lazy" decoding="async">
        </Transition>
      </div>
      <div class="tour-progress" aria-hidden="true">
        <span v-for="(item, index) in workspaceScreens" :key="item.href"
          :class="{ reached: index <= displayed, current: index === displayed }"></span>
      </div>
    </figure>

    <ol ref="list" class="tour-steps">
      <li v-for="(item, index) in workspaceScreens" :key="item.href"
        :class="{ 'is-active': index === active }" :aria-current="index === active ? 'step' : undefined">
        <a :href="item.href" class="tour-step" @focus="active = index">
          <span class="tour-step-label">{{ item[language] }}</span>
          <strong>{{ steps[index][0] }}</strong>
          <span class="tour-step-description">{{ steps[index][1] }}</span>
          <span class="tour-arrow" aria-hidden="true">↗</span>
        </a>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.workspace-tour {
  --tour-gap: clamp(18px, 4vw, 48px);
  --tour-sticky-top: calc(var(--vp-nav-height) + clamp(18px, 11svh, 106px));
  display: grid;
  grid-template: "steps stage" / minmax(0, 0.82fr) minmax(0, 1.18fr);
  gap: var(--tour-gap);
  align-items: start;
  margin-top: 36px;
}

.tour-stage {
  position: sticky;
  top: var(--tour-sticky-top);
  z-index: 1;
  grid-area: stage;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  background: var(--vp-c-bg-soft);
  box-shadow: 0 16px 44px rgb(0 0 0 / 12%);
}

.tour-stage figcaption {
  padding: 12px 16px;
  color: var(--vp-c-text-1);
  font: 600 13px/1.5 var(--vp-font-family-mono);
}

.tour-screen {
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  aspect-ratio: 16 / 10;
  max-height: 55svh;
  overflow: hidden;
  background: #101010;
}

.tour-screen img {
  grid-area: 1 / 1;
  width: 100%;
  height: 100%;
  min-height: 0;
  object-fit: contain;
}

.tour-progress {
  display: flex;
  gap: 6px;
  padding: 12px 16px;
}

.tour-progress span {
  flex: 1;
  height: 2px;
  border-radius: 2px;
  background: var(--vp-c-divider);
}

.tour-progress .reached { background: var(--vp-c-brand-3); }
.tour-progress .current { background: var(--vp-c-brand-1); }

.tour-steps {
  display: grid;
  grid-area: steps;
  gap: 20px;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tour-steps li { margin: 0; }

.tour-step {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  min-height: clamp(170px, 31svh, 268px);
  padding: clamp(18px, 3vw, 28px);
  border: 1px solid var(--vp-c-divider);
  border-inline-start: 3px solid var(--vp-c-divider);
  border-radius: 12px;
  color: var(--vp-c-text-1);
  text-decoration: none;
}

.is-active .tour-step, .tour-step:hover, .tour-step:focus-visible {
  border-inline-start-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-text-1);
}

.tour-step-label {
  color: var(--vp-c-text-2);
  font: 650 12px/1.5 var(--vp-font-family-mono);
}

.is-active .tour-step-label { color: var(--vp-c-brand-1); }
.tour-step strong { padding-inline-end: 14px; font-size: clamp(20px, 2.5vw, 29px); line-height: 1.25; }
.tour-step-description { color: var(--vp-c-text-2); font-size: 15px; line-height: 1.6; }
.tour-arrow { position: absolute; inset: 16px 17px auto auto; color: var(--vp-c-text-2); }

@media (max-width: 760px) {
  .workspace-tour {
    --tour-sticky-top: calc(var(--vp-nav-height) + 8px);
    grid-template: "stage" "steps" / minmax(0, 1fr);
  }

  .tour-screen { max-height: 34svh; }
  .tour-steps { gap: 12px; }
  .tour-step { min-height: clamp(154px, 31svh, 232px); }
}

@media (prefers-reduced-motion: no-preference) {
  .tour-step { transition: background-color 180ms ease, border-color 180ms ease; }
  .tour-progress span { transition: background-color 180ms ease; }
  .tour-screen-enter-active, .tour-screen-leave-active { transition: opacity 300ms ease-in-out; }
  .tour-screen-enter-active { z-index: 1; }
  .tour-screen-enter-from, .tour-screen-leave-to { opacity: 0; }
}
</style>
