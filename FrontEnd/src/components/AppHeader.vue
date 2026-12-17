<script setup>
// A fájlt a HomeView.vue mellé tedd (src/views/), mert a logó útvonala onnan számít.
// Ha máshova teszed, csak ezt az egy importot írd át.
import logo from './icons/logo.png'

const emit = defineEmits(['menu', 'settings'])
</script>

<template>
  <header class="bar">
    <button class="sq" type="button" aria-label="Menü" @click="emit('menu')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
    </button>

    <router-link to="/" class="brand" aria-label="StockAid főoldal">
      <img :src="logo" alt="StockAid – Warehouse Management" />
    </router-link>

    <button class="sq gear right" type="button" aria-label="Beállítások" @click="emit('settings')">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="3.2" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
      </svg>
    </button>
  </header>
</template>

<style scoped>
.bar {
  --navy: #132a3e;
  --navy-2: #2d4256;
  --orange: #f08a3c;
  --ease: cubic-bezier(.22, 1, .36, 1);
  box-sizing: border-box;
  display: flex; align-items: center; justify-content: space-between;
  height: 88px; padding: 10px;
  border-radius: 18px;
  background: linear-gradient(90deg, #243a4e, var(--navy-2) 50%, #243a4e);
  box-shadow: 0 10px 28px -12px rgba(19, 42, 62, .55);
}
.bar *, .bar *::before, .bar *::after { box-sizing: border-box; }

.sq {
  width: 68px; height: 68px; border: 0; border-radius: 14px;
  background: var(--navy); color: #fff; cursor: pointer;
  display: grid; place-items: center;
  transition: background .25s, color .25s;
}
.sq svg { width: 42%; height: 42%; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; transition: transform .6s var(--ease); }
.gear svg { width: 56%; height: 56%; stroke-width: 1.5; }
.sq:hover { background: var(--orange); color: var(--navy); }
.gear:hover svg { transform: rotate(90deg); }
.sq:focus-visible, .brand:focus-visible { outline: 3px solid var(--orange); outline-offset: 2px; }

.brand {
  height: 100%; padding: 0 64px; border-radius: 22px; background: var(--navy);
  display: flex; align-items: center; justify-content: center;
  flex: 0 1 auto; min-width: 0; overflow: hidden;
}
.brand img { height: 58px; width: auto; max-width: 100%; display: block; }

@media (max-width: 900px) {
  .bar { height: 58px; padding: 6px; border-radius: 14px; }
  .sq { width: 44px; height: 44px; border-radius: 10px; }
  .brand { padding: 0 22px; border-radius: 16px; }
  .brand img { height: 34px; }
}

@media (prefers-reduced-motion: reduce) {
  .sq, .sq svg { transition: none; }
}
.right { margin-left: auto; }
</style>
