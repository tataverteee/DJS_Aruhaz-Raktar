<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'

// App.vue-ból jön: { userId, username, role, permissions, expiresAt }
const props = defineProps({
  user: { type: Object, required: true },
})
const emit = defineEmits(['logout'])

// "most" – másodpercenként frissül, ettől számolódik újra a hátralévő idő
const now = ref(Date.now())
let timer = null

const remainingMs = computed(() =>
  Math.max(0, new Date(props.user.expiresAt).getTime() - now.value)
)

// óó:pp:mm formátum
const remaining = computed(() => {
  const s = Math.floor(remainingMs.value / 1000)
  const h = String(Math.floor(s / 3600)).padStart(2, '0')
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const sec = String(s % 60).padStart(2, '0')
  return `${h}:${m}:${sec}`
})

onMounted(() => {
  timer = setInterval(() => {
    now.value = Date.now()
    if (remainingMs.value === 0) {
      clearInterval(timer)
      emit('logout') // lejárt a token → vissza a login oldalra
    }
  }, 1000)
})
onUnmounted(() => clearInterval(timer))

const cards = [
  {
    to: '/lekerdezes', title: 'Lekérdezés',
    icon: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M21 21l-4.3-4.3']
  },
  {
    to: '/eladas', title: 'Eladás',
    icon: ['M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 8H6', 'M9 20.5h.01', 'M17 20.5h.01']
  },
  {
    to: '/ugyfel', title: 'Ügyfél rögzítése',
    icon: ['M15 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20', 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M19 8v6', 'M22 11h-6']
  },
]
</script>

<template>
  <div class="home">
    <header class="bar">
      <button class="sq" aria-label="Menü">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>

      <router-link to="/" class="brand" aria-label="StockAid főoldal">
        <img src="./icons/logo.png" alt="StockAid – Warehouse Management" />
      </router-link>

      <div class="right">
        <span class="token-timer" :class="{ warning: remainingMs < 5 * 60 * 1000 }"
          :title="'Session expires: ' + new Date(user.expiresAt).toLocaleString()">
          ⏱ {{ remaining }}
        </span>

        <button class="sq gear" aria-label="Beállítások">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="3.2" />
            <path
              d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
        </button>
      </div>
    </header>

    <section class="hero">
      <h1>Üdvözöllek {{ user.username }}</h1>
      <p>Mivel kezdünk?</p>
    </section>

    <nav class="cards" aria-label="Főmenü">
      <router-link v-for="(c, i) in cards" :key="c.to" :to="c.to" class="card" :style="{ '--i': i }">
        <span class="slot">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path v-for="d in c.icon" :key="d" :d="d" />
          </svg>
        </span>
        <span class="label">{{ c.title }}</span>
      </router-link>
    </nav>
  </div>
</template>

<style scoped>
.token-timer {
  font-family: monospace;
  font-size: 1.05em;
  color: #fff;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--navy);
  white-space: nowrap;
}

.token-timer.warning {
  color: var(--orange);
  font-weight: 600;
}

.home {
  --navy: #132a3e;
  --navy-2: #2d4256;
  --orange: #f08a3c;
  --ink: #101820;
  --ease: cubic-bezier(.22, 1, .36, 1);
  font-family: 'Kanit', system-ui, sans-serif;
  position: relative;
  isolation: isolate;
  min-height: 100vh;
  width: 100%;
  padding: 10px;
  color: var(--ink);
  background: linear-gradient(180deg, #fff 0%, #f3f6f9 100%);
  overflow: hidden;
}

.home *,
.home *::before,
.home *::after {
  box-sizing: border-box;
}

/* halvány narancs fény a kártyák mögött */
.home::before {
  content: '';
  position: absolute;
  z-index: -1;
  left: 50%;
  top: 62%;
  width: 900px;
  height: 520px;
  transform: translate(-50%, -50%);
  background: radial-gradient(closest-side, rgba(240, 138, 60, .14), transparent);
}

/* ---------- Fejléc ---------- */
.bar {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  /* bal | logó | jobb – a logó mindig középen */
  align-items: center;
  height: 88px;
  padding: 10px;
  border-radius: 18px;
  background: linear-gradient(90deg, #243a4e, var(--navy-2) 50%, #243a4e);
  box-shadow: 0 10px 28px -12px rgba(19, 42, 62, .55);
}

.bar>.sq {
  justify-self: start;
}

.sq {
  width: 68px;
  height: 68px;
  border: 0;
  border-radius: 14px;
  background: var(--navy);
  color: #fff;
  cursor: pointer;
  display: grid;
  place-items: center;
  transition: background .25s, color .25s;
}

.sq svg {
  width: 42%;
  height: 42%;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: transform .6s var(--ease);
}

.gear svg {
  width: 56%;
  height: 56%;
  stroke-width: 1.5;
}

.sq:hover {
  background: var(--orange);
  color: var(--navy);
}

.gear:hover svg {
  transform: rotate(90deg);
}

.sq:focus-visible,
.brand:focus-visible {
  outline: 3px solid var(--orange);
  outline-offset: 2px;
}

.brand {
  height: 100%;
  padding: 0 64px;
  border-radius: 22px;
  background: var(--navy);
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
}

.brand img {
  height: 58px;
  width: auto;
  max-width: 100%;
  display: block;
}

/* ---------- Üdvözlés ---------- */
.hero {
  text-align: center;
  margin-top: 72px;
}

.hero h1 {
  margin: 0;
  font-size: 34px;
  font-weight: 600;
  letter-spacing: .02em;
}

.hero p {
  margin: 6px 0 0;
  font-size: 17px;
  font-weight: 300;
  color: #5b6b79;
}

/* ---------- Kártyák ---------- */
.cards {
  display: flex;
  justify-content: center;
  gap: 56px;
  margin-top: 84px;
  padding-bottom: 60px;
}

.card {
  --pad: 22px;
  --slot: 84px;
  --h: 270px;
  position: relative;
  display: block;
  flex: none;
  width: 250px;
  height: var(--h);
  border-radius: 30px;
  overflow: hidden;
  background: var(--navy);
  color: #cfd8e0;
  text-decoration: none;
  box-shadow: 0 18px 34px -18px rgba(19, 42, 62, .6);
  transition: background .45s var(--ease), color .45s var(--ease), transform .45s var(--ease), box-shadow .45s var(--ease);
  animation: rise .7s var(--ease) both;
  animation-delay: calc(var(--i) * 110ms + 150ms);
}

.slot {
  position: absolute;
  left: var(--pad);
  right: var(--pad);
  height: var(--slot);
  top: var(--pad);
  display: grid;
  place-items: center;
  border-radius: 20px;
  background: var(--orange);
  color: var(--navy);
  transition: top .55s var(--ease), background .45s var(--ease), color .45s var(--ease);
}

.slot svg {
  width: 38px;
  height: 38px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.label {
  position: absolute;
  left: 12px;
  right: 12px;
  height: 30px;
  line-height: 30px;
  top: calc(50% + (var(--pad) + var(--slot)) / 2 - 15px);
  text-align: center;
  font-size: 19px;
  font-weight: 600;
  letter-spacing: .08em;
  white-space: nowrap;
  transition: top .55s var(--ease), letter-spacing .55s var(--ease);
}

.card:hover,
.card:focus-visible {
  background: var(--orange);
  color: var(--ink);
  transform: translateY(-8px);
  box-shadow: 0 28px 40px -18px rgba(240, 138, 60, .75);
}

.card:hover .slot,
.card:focus-visible .slot {
  top: calc(100% - var(--pad) - var(--slot));
  background: var(--navy);
  color: var(--orange);
}

.card:hover .label,
.card:focus-visible .label {
  top: calc(50% - (var(--pad) + var(--slot)) / 2 - 15px);
  letter-spacing: .14em;
}

.card:focus-visible {
  outline: 3px solid var(--navy);
  outline-offset: 4px;
}

.card:active {
  transform: translateY(-2px) scale(.98);
}

.right {
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 14px;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(28px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

/* ---------- Mobil ---------- */
@media (max-width: 900px) {
  .home {
    padding: 8px;
  }

  .bar {
    height: 58px;
    padding: 6px;
    border-radius: 14px;
  }

  .sq {
    width: 44px;
    height: 44px;
    border-radius: 10px;
  }

  .brand {
    padding: 0 22px;
    border-radius: 16px;
  }

  .brand img {
    height: 34px;
  }

  .hero {
    margin-top: 38px;
  }

  .hero h1 {
    font-size: 20px;
  }

  .hero p {
    font-size: 14px;
  }

  .cards {
    flex-direction: column;
    align-items: center;
    gap: 12px;
    margin-top: 30px;
    padding: 0 14px 40px;
  }

  .card {
    width: 100%;
    max-width: 360px;
    height: auto;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 18px 16px 16px;
    border-radius: 22px;
  }

  /* mobilon nincs lebegtetés: felirat fent, doboz alatta */
  .label,
  .slot {
    position: static;
  }

  .label {
    height: auto;
    line-height: 1.2;
    font-size: 18px;
  }

  .slot {
    height: 56px;
    border-radius: 14px;
  }

  .slot svg {
    width: 28px;
    height: 28px;
  }

  .card:hover,
  .card:focus-visible,
  .card:active {
    transform: none;
  }

  .card:hover .slot,
  .card:focus-visible .slot {
    top: auto;
  }

  .card:hover .label,
  .card:focus-visible .label {
    top: auto;
  }
}

@media (prefers-reduced-motion: reduce) {

  .card,
  .slot,
  .label,
  .sq svg {
    transition: none;
    animation: none;
  }
}
</style>
