---
title: Lanius – 로컬 웹 보안 프록시
titleTemplate: false
description: Lanius로 HTTP 트래픽을 캡처하고 요청을 수정해 로컬에서 재전송하세요. mitmproxy 기반 웹 보안 프록시로, AI 에이전트용 MCP 도구를 제공합니다.
layout: home
sidebar: false
---

<section class="landing-intro" aria-labelledby="landing-title">
  <div class="landing-copy">
    <div class="landing-brand">
      <img src="/lanius_mascot_transparent.png" width="464" height="1000" alt="">
      <div><strong>Lanius</strong><span>웹 보안 프록시</span></div>
    </div>
    <h1 id="landing-title">트래픽 분석부터<br>로컬 테스트까지</h1>
    <p class="landing-description">브라우저 트래픽을 캡처하고 요청을 수정해 다시 보내세요. 작업 기록은 프로젝트에 보관됩니다. mitmproxy 기반이며 AI 에이전트용 MCP 도구를 제공합니다.</p>
    <InstallCommand korean />
    <div class="landing-actions">
      <a class="landing-download" href="https://github.com/mirusu400/Lanius/releases/latest">Lanius 다운로드 <span aria-hidden="true">↓</span></a>
      <a href="/showcase">제품 둘러보기 <span aria-hidden="true">→</span></a>
    </div>
  </div>
  <WorkspacePreview korean />
</section>

<nav class="landing-links" aria-label="작업 공간 안내">
  <a href="/projects"><strong>로컬 프로젝트</strong><span>캡처한 트래픽과 테스트 기록을 함께 보관하세요.</span></a>
  <a href="/ai-agents"><strong>AI 에이전트 연동</strong><span>MCP로 요청을 살펴보고 다시 보내세요.</span></a>
  <a href="/lockdown-mode"><strong>잠금 모드</strong><span>민감한 네트워크에서 외부 연결을 제어하세요.</span></a>
</nav>

<section class="home-showcase" aria-labelledby="home-showcase-title">
  <div class="home-showcase__heading">
    <p class="showcase-eyebrow">작업 화면</p>
    <h2 id="home-showcase-title">캡처한 요청을 따라가 보세요</h2>
    <p>브라우저에서 보낸 요청을 사이트 맵에서 찾고, 같은 프로젝트에서 Replay나 Fuzzer로 보내 테스트할 수 있습니다.</p>
    <a class="showcase-link" href="/showcase">전체 제품 둘러보기 →</a>
  </div>
  <div class="showcase-grid showcase-grid--featured">
    <a class="showcase-card" href="/proxy">
      <span class="showcase-card__media"><img loading="lazy" src="/showcase/03-proxy-history.png" alt="요청과 응답의 세부 내용이 표시된 HTTP 기록"></span>
      <span class="showcase-card__body"><strong>요청과 응답 살펴보기</strong><span>브라우저 트래픽을 실시간으로 캡처하고 요청과 응답을 나란히 확인하세요.</span></span>
    </a>
    <a class="showcase-card" href="/target">
      <span class="showcase-card__media"><img loading="lazy" src="/showcase/04-target-site-map.png" alt="캡처한 호스트와 경로의 사이트 맵"></span>
      <span class="showcase-card__body"><strong>공격 표면 파악하기</strong><span>호스트와 경로를 트리로 펼쳐 HTTP 메서드, 상태 코드, 테스트 범위를 확인하세요.</span></span>
    </a>
    <a class="showcase-card" href="/replay">
      <span class="showcase-card__media"><img loading="lazy" src="/showcase/06-replay-redacted.png" alt="Replay 요청 편집기와 응답 검사 화면"></span>
      <span class="showcase-card__body"><strong>요청을 수정하고 재전송하기</strong><span>캡처한 요청을 편집하고 응답 차이와 인코딩된 값을 확인하세요.</span></span>
    </a>
    <a class="showcase-card" href="/fuzzer">
      <span class="showcase-card__media"><img loading="lazy" src="/showcase/07-fuzzer-run.png" alt="Fuzzer 페이로드 설정 및 실시간 결과표"></span>
      <span class="showcase-card__body"><strong>여러 입력값으로 테스트하기</strong><span>지정한 위치에 페이로드를 바꿔 넣고 다른 결과를 내는 응답을 찾아보세요.</span></span>
    </a>
  </div>
</section>

<section id="comparison" class="home-comparison" aria-labelledby="comparison-title">
  <div class="home-comparison__heading">
    <p class="showcase-eyebrow">Lanius의 특징</p>
    <h2 id="comparison-title">웹 보안 프록시 기능 비교</h2>
    <p>Lanius는 프록시의 기본 기능에 에이전트 연동, 프로젝트별 로컬 저장소, 민감한 네트워크를 위한 외부 연결 제어를 더했습니다.</p>
  </div>

  <details class="landing-comparison">
  <summary>기능 비교표 보기</summary>
  <div class="rival-grid" aria-label="제품별 주요 차이">
    <article class="rival-card">
      <span>mitmproxy와 비교</span>
      <strong>익숙한 mitmproxy 엔진</strong>
      <p>별도의 도구를 조합할 필요 없이 바로 테스트를 시작하세요.</p>
    </article>
    <article class="rival-card">
      <span>Burp Community와 비교</span>
      <strong>프로젝트 전체를 보관</strong>
      <p>무료로 작업 공간을 저장하고 페이로드 제한 없이 퍼징하세요.</p>
    </article>
    <article class="rival-card">
      <span>OWASP ZAP과 비교</span>
      <strong>수동 테스트에 집중</strong>
      <p>사람과 AI 에이전트가 같은 작업 공간에서 요청을 점검합니다.</p>
    </article>
    <article class="rival-card">
      <span>Caido Basic과 비교</span>
      <strong>로컬에서 바로 시작</strong>
      <p>계정 없이 MCP를 사용하고 민감한 환경에서는 잠금 모드를 켜세요.</p>
    </article>
  </div>

  <div class="comparison-legend" aria-label="비교표 범례">
    <span><i class="comparison-mark comparison-mark--yes" aria-hidden="true">✓</i> 지원</span>
    <span><i class="comparison-mark comparison-mark--partial" aria-hidden="true">△</i> 조건부 지원</span>
    <span><i class="comparison-mark comparison-mark--no" aria-hidden="true">✕</i> 미지원</span>
  </div>

  <div class="comparison-table-wrap" tabindex="0" aria-label="가로로 스크롤할 수 있는 기능 비교표">
    <table class="comparison-table">
      <thead>
        <tr>
          <th scope="col">기능</th>
          <th scope="col" class="is-lanius">Lanius</th>
          <th scope="col">mitmproxy</th>
          <th scope="col">Burp Community</th>
          <th scope="col">OWASP ZAP</th>
          <th scope="col">Caido Basic</th>
        </tr>
      </thead>
      <tbody>
        <tr class="comparison-group comparison-group--priority"><th colspan="6" scope="colgroup">이용 조건</th></tr>
        <tr class="comparison-priority">
          <th scope="row">무료</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · Community 에디션 제한">△</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · 계정 필요 및 Basic 요금제 제한">△</span></td>
        </tr>
        <tr class="comparison-priority">
          <th scope="row">오픈 소스</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
        </tr>
        <tr class="comparison-group"><th colspan="6" scope="colgroup">기본 작업</th></tr>
        <tr>
          <th scope="row">프록시가 설정된 브라우저 실행</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
        </tr>
        <tr>
          <th scope="row">요청 및 응답 가로채기</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
        </tr>
        <tr>
          <th scope="row">테스트 범위 및 사이트 맵 UI</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · 흐름 필터">△</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
        </tr>
        <tr>
          <th scope="row">요청 재전송</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
        </tr>
        <tr>
          <th scope="row">제한 없는 GUI 퍼징</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · Intruder 데모">△</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
        </tr>
        <tr>
          <th scope="row">WebSocket 메시지 가로채기 및 재전송</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · 스크립트 필요">△</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
        </tr>
        <tr>
          <th scope="row">GUI에서 일치 항목 찾아 바꾸기</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · 옵션 또는 추가 기능">△</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · Replacer 추가 기능">△</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
        </tr>
        <tr>
          <th scope="row">디코더 및 응답 차이 비교</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · 콘텐츠 보기 기능">△</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · 통합 비교 기능 없는 인코딩 도구">△</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · 통합 비교 기능 없는 변환 도구">△</span></td>
        </tr>
        <tr>
          <th scope="row">프로젝트 저장</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · 저장된 흐름 파일">△</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · Professional 에디션 필요">△</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
        </tr>
        <tr>
          <th scope="row">확장 기능</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
        </tr>
        <tr class="comparison-group"><th colspan="6" scope="colgroup">Lanius의 차별점</th></tr>
        <tr>
          <th scope="row">데스크톱 앱 내장 MCP</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · DAST 제품 전용">△</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · MCP Integration 추가 기능">△</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · 비공식 커뮤니티 브리지">△</span></td>
        </tr>
        <tr>
          <th scope="row">공식 SDK로 플러그인 MCP 도구 제공</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · 추가 기능을 통한 Extender 스크립트">△</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
        </tr>
        <tr>
          <th scope="row">에이전트 도구에서 민감한 헤더 가리기</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
        </tr>
        <tr>
          <th scope="row">민감한 네트워크용 잠금 모드</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
        </tr>
        <tr>
          <th scope="row">GUI에서 앱 또는 PID별 시스템 트래픽 캡처</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · CLI 로컬 캡처">△</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
        </tr>
        <tr>
          <th scope="row">Doctor 통합 진단</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · 브라우저 상태 점검만 가능">△</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
        </tr>
        <tr>
          <th scope="row">기본 에디션에서 프로젝트 무제한 저장</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · Professional 에디션 필요">△</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--partial" aria-label="조건부 지원 · 유료 요금제">△</span></td>
        </tr>
        <tr>
          <th scope="row">계정 없이 사용</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
        </tr>
        <tr>
          <th scope="row">Burp 설정 직접 가져오기</th>
          <td class="is-lanius"><span class="comparison-mark comparison-mark--yes" aria-label="지원">✓</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
          <td><span class="comparison-mark comparison-mark--no" aria-label="미지원">✕</span></td>
        </tr>
      </tbody>
    </table>
  </div>

  <p class="comparison-note">
    2026년 11월 2일 기준 각 제품의 공개 문서와 기본 데스크톱 에디션을 비교했습니다. ✓는 기본 제공, △는 계정·다른 에디션·추가 기능·CLI·수동 설정 등이 필요한 조건부 지원, ✕는 미지원을 뜻합니다. 최신 정보는 각 제품의 공식 문서를 확인하세요.
    <a href="https://docs.mitmproxy.org/stable/">mitmproxy</a>,
    <a href="https://portswigger.net/burp/documentation/desktop">Burp Suite</a>,
    <a href="https://www.zaproxy.org/docs/">OWASP ZAP</a>및
    <a href="https://docs.caido.io/">Caido</a>.
  </p>

  </details>

  <div class="comparison-cta">
    <div>
      <strong>로컬에 캡처하고 에이전트와 함께 분석하세요</strong>
      <span>임시 프로젝트로 시작하거나 조사 과정 전체를 전용 작업 공간에 보관하세요.</span>
    </div>
    <a href="https://github.com/mirusu400/Lanius/releases/latest">Lanius 다운로드</a>
  </div>
</section>
