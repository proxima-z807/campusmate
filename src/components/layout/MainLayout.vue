<script setup lang="ts">
import type { MobilePanel } from '@/types'

const props = defineProps<{
  leftCollapsed: boolean
  rightCollapsed: boolean
  mobilePanel: MobilePanel
}>()
</script>

<template>
  <div
    class="main-layout"
    :class="{
      'left-collapsed': props.leftCollapsed,
      'right-collapsed': props.rightCollapsed,
      'mobile-calendar': props.mobilePanel === 'calendar',
      'mobile-tools': props.mobilePanel === 'tools',
    }"
  >
    <aside class="layout-panel layout-left">
      <div class="panel-inner">
        <slot name="left" />
      </div>
    </aside>

    <main class="layout-main">
      <slot />
    </main>

    <aside class="layout-panel layout-right">
      <div class="panel-inner">
        <slot name="right" />
      </div>
    </aside>
  </div>
</template>

<style scoped>
.main-layout {
  display: flex;
  gap: 14px;
  height: calc(100vh - var(--header-h));
  padding: 14px;
  overflow: hidden;
}

.layout-panel {
  flex: 0 0 auto;
  width: var(--left-w);
  min-width: 0;
  height: 100%;
  opacity: 1;
  transition: width 0.28s cubic-bezier(0.3, 0.8, 0.3, 1), opacity 0.18s ease;
}

.layout-right {
  width: var(--right-w);
}

.panel-inner {
  height: 100%;
  min-width: 0;
  overflow: hidden;
}

.left-collapsed .layout-left,
.right-collapsed .layout-right {
  width: 0;
  opacity: 0;
  overflow: hidden;
  pointer-events: none;
}

.layout-main {
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
}

@media (max-width: 900px) {
  .main-layout {
    padding: 10px;
    gap: 10px;
  }

  .layout-main {
    height: 100%;
  }

  .layout-panel {
    position: fixed;
    top: var(--header-h);
    bottom: 0;
    z-index: 60;
    width: min(88vw, 340px);
    padding: 10px;
    background: var(--bg);
    box-shadow: var(--shadow-lg);
    transition: transform 0.26s cubic-bezier(0.3, 0.8, 0.3, 1);
    opacity: 1;
  }

  .layout-left {
    left: 0;
    transform: translateX(-103%);
  }

  .layout-right {
    right: 0;
    transform: translateX(103%);
  }

  .left-collapsed .layout-left,
  .right-collapsed .layout-right {
    width: min(88vw, 340px);
    opacity: 1;
    pointer-events: auto;
  }

  .mobile-calendar .layout-left,
  .mobile-tools .layout-right {
    transform: none;
  }
}
</style>