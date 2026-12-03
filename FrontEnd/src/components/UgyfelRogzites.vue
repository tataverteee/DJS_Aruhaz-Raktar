<script setup>
import { reactive, ref, computed, watch, onBeforeUnmount } from 'vue'
import AppHeader from './AppHeader.vue'

const props = defineProps({
  // GET {searchUrl}?nev=..&email=.. -> [{ id, cegnev, nev, irsz, megye, varos, utca, adoszam, email, telefon, egyezes: ['email', ...] }]
  searchUrl: { type: String, default: '/api/ugyfelek/hasonlo' },
  debounceMs: { type: Number, default: 350 },
})
const emit = defineEmits(['menu', 'settings', 'save', 'delete'])

const empty = () => ({
  cegnev: '', nev: '', irsz: '', megye: '', varos: '',
  utca: '', adoszam: '', email: '', telefon: '',
})

const form = reactive(empty())
const submitted = ref(false)
const selectedId = ref(null) // ha egy meglévő ügyfelet betöltöttünk szerkesztésre/törlésre

const required = ['nev', 'irsz', 'megye', 'varos', 'email', 'telefon']
const missing = computed(() => required.filter((k) => !String(form[k]).trim()))
const invalid = (k) => submitted.value && missing.value.includes(k)

const labels = {
  cegnev: 'Cégnév', nev: 'Név', irsz: 'Irányítószám', megye: 'Megye', varos: 'Város',
  utca: 'Utca', adoszam: 'Adószám', email: 'Email', telefon: 'Telefonszám',
}

/* ---------- hasonló ügyfelek lekérdezése ---------- */
const results = ref([])
const state = ref('idle') // idle | loading | done | error
let timer = null
let controller = null

// a megye önmagában túl általános, ezért nem indít keresést
const searchable = ['cegnev', 'nev', 'irsz', 'varos', 'utca', 'adoszam', 'email', 'telefon']

function params() {
  const p = new URLSearchParams()
  for (const k of searchable) {
    const v = String(form[k]).trim()
    if (v.length >= 2) p.set(k, v)
  }
  if (p.size && String(form.megye).trim()) p.set('megye', form.megye.trim())
  return p
}

async function search() {
  const p = params()
  if (!p.size) {
    results.value = []
    state.value = 'idle'
    return
  }
  controller?.abort()
  controller = new AbortController()
  state.value = 'loading'
  try {
    const res = await fetch(`${props.searchUrl}?${p}`, { signal: controller.signal })
    if (!res.ok) throw new Error(res.status)
    results.value = await res.json()
    state.value = 'done'
  } catch (e) {
    if (e.name === 'AbortError') return
    state.value = 'error'
  }
}

watch(
  () => ({ ...form }),
  () => {
    clearTimeout(timer)
    timer = setTimeout(search, props.debounceMs)
  },
)
onBeforeUnmount(() => {
  clearTimeout(timer)
  controller?.abort()
})

const isMatch = (r, k) => Array.isArray(r.egyezes) && r.egyezes.includes(k)

function betolt(r) {
  Object.assign(form, empty(), {
    cegnev: r.cegnev ?? '', nev: r.nev ?? '', irsz: r.irsz ?? '', megye: r.megye ?? '',
    varos: r.varos ?? '', utca: r.utca ?? '', adoszam: r.adoszam ?? '',
    email: r.email ?? '', telefon: r.telefon ?? '',
  })
  selectedId.value = r.id
  submitted.value = false
}

/* ---------- gombok ---------- */
function rogzit() {
  submitted.value = true
  if (missing.value.length) return
  emit('save', { id: selectedId.value, ...form })
}

function torol() {
  emit('delete', selectedId.value)
  Object.assign(form, empty())
  selectedId.value = null
  submitted.value = false
  results.value = []
  state.value = 'idle'
}
</script>

<template>
  <div class="page">
    <AppHeader @menu="emit('menu')" @settings="emit('settings')" />

    <main class="content">
      <form class="card" novalidate @submit.prevent="rogzit">
        <h1>{{ selectedId ? 'Ügyfél módosítása/törlése' : 'Új ügyfél rögzítése/törlése' }}</h1>

        <div class="grid">
          <label class="field c-cegnev">
            <input v-model="form.cegnev" placeholder=" " autocomplete="organization" />
            <span>Cégnév</span>
          </label>

          <label class="field c-nev" :class="{ err: invalid('nev') }">
            <input v-model="form.nev" placeholder=" " autocomplete="name" />
            <span>Név*</span>
          </label>

          <label class="field c-irsz" :class="{ err: invalid('irsz') }">
            <input v-model="form.irsz" placeholder=" " inputmode="numeric" maxlength="4" autocomplete="postal-code" />
            <span>Irányítószám*</span>
          </label>

          <label class="field c-megye" :class="{ err: invalid('megye') }">
            <input v-model="form.megye" placeholder=" " autocomplete="address-level1" />
            <span>Megye*</span>
          </label>

          <label class="field c-varos" :class="{ err: invalid('varos') }">
            <input v-model="form.varos" placeholder=" " autocomplete="address-level2" />
            <span>Város*</span>
          </label>

          <label class="field c-utca">
            <input v-model="form.utca" placeholder=" " autocomplete="street-address" />
            <span>Utca, házszám</span>
          </label>

          <label class="field c-adoszam">
            <input v-model="form.adoszam" placeholder=" " inputmode="numeric" />
            <span>Adószám</span>
          </label>

          <label class="field c-email" :class="{ err: invalid('email') }">
            <input v-model="form.email" placeholder=" " type="email" inputmode="email" autocomplete="email" />
            <span>Email*</span>
          </label>

          <label class="field c-telefon" :class="{ err: invalid('telefon') }">
            <input v-model="form.telefon" placeholder=" " type="tel" inputmode="tel" autocomplete="tel" />
            <span>Telefonszám*</span>
          </label>

          <!-- a nagy szürke kocka: élő keresés a már rögzített ügyfelek között -->
          <section class="similar" aria-live="polite" aria-label="Hasonló ügyfelek">
            <p v-if="state === 'idle'" class="hint">
              Gépelés közben itt jelennek meg a már rögzített, hasonló ügyfelek.
            </p>
            <p v-else-if="state === 'loading'" class="hint">Keresés…</p>
            <p v-else-if="state === 'error'" class="hint warn">
              A keresés most nem elérhető. A rögzítést ez nem akadályozza.
            </p>
            <p v-else-if="!results.length" class="hint ok">Nincs hasonló ügyfél, nyugodtan rögzítheted.</p>

            <template v-else>
              <p class="found">{{ results.length }} hasonló ügyfél található</p>
              <ul>
                <li v-for="r in results" :key="r.id">
                  <button type="button" class="res" @click="betolt(r)">
                    <span class="res-title">
                      <strong :class="{ hit: isMatch(r, 'nev') }">{{ r.nev }}</strong>
                      <em v-if="r.cegnev" :class="{ hit: isMatch(r, 'cegnev') }">{{ r.cegnev }}</em>
                    </span>
                    <span class="res-line">
                      <span :class="{ hit: isMatch(r, 'irsz') || isMatch(r, 'varos') }">
                        {{ r.irsz }} {{ r.varos }}<template v-if="r.utca">, {{ r.utca }}</template>
                      </span>
                    </span>
                    <span class="res-line">
                      <span v-if="r.email" :class="{ hit: isMatch(r, 'email') }">{{ r.email }}</span>
                      <span v-if="r.telefon" :class="{ hit: isMatch(r, 'telefon') }">{{ r.telefon }}</span>
                      <span v-if="r.adoszam" :class="{ hit: isMatch(r, 'adoszam') }">Adószám: {{ r.adoszam }}</span>
                    </span>
                    <span class="res-action">Betöltés</span>
                  </button>
                </li>
              </ul>
            </template>
          </section>
        </div>

        <p v-if="submitted && missing.length" class="error-msg" role="alert">
          Hiányzik: {{ missing.map((k) => labels[k]).join(', ') }}.
        </p>

        <div class="actions">
          <button type="button" class="btn danger" @click="torol">Törlés</button>
          <button type="submit" class="btn primary">{{ selectedId ? 'Módosítás' : 'Rögzítés' }}</button>
        </div>
      </form>
    </main>
  </div>
</template>

<style scoped>
.page {
  --navy: #132a3e;
  --orange: #f08a3c;
  --red: #b52b25;
  --text: #101820;
  --hint: #6b7783;
  --panel: #d9dde1;

  box-sizing: border-box;
  min-height: 100vh;
  padding: 10px;
  font-family: 'Kanit', system-ui, sans-serif;
  color: var(--text);
  background: linear-gradient(180deg, #fff 0%, #f3f6f9 100%);
}
.page *, .page *::before, .page *::after { box-sizing: border-box; }
.btn:focus-visible, .res:focus-visible { outline: 3px solid var(--orange); outline-offset: 2px; }

/* ---------- kártya ---------- */
.content { padding: 16px 4px 28px; }
@media (min-width: 901px) { .content { padding-top: 40px; } }
.card {
  max-width: 480px;
  margin: 0 auto;
  padding: 20px 16px 22px;
  border-radius: 18px;
  background: var(--navy);
  color: #fff;
}
h1 {
  margin: 0 0 18px;
  font-size: 1.3rem;
  font-weight: 500;
  text-align: center;
}

/* 12 oszlopos rács: telefonon és asztali gépen mások a span-ek */
.grid {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 12px;
}
.c-cegnev, .c-nev, .c-varos, .c-utca, .c-adoszam, .c-email, .c-telefon, .similar {
  grid-column: span 12;
}
.c-irsz, .c-megye { grid-column: span 6; }

/* ---------- lebegő címkés mezők ---------- */
.field { position: relative; display: block; }
.field input {
  width: 100%;
  box-sizing: border-box;
  min-height: 52px;
  padding: 22px 12px 8px;
  border: 2px solid transparent;
  border-radius: 10px;
  background: #fff;
  color: var(--text);
  font: inherit;
  font-size: 1rem;
}
.field span {
  position: absolute;
  left: 14px;
  top: 17px;
  max-width: calc(100% - 24px);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 0.95rem;
  color: var(--hint);
  pointer-events: none;
  transition: all 0.15s ease;
}
.field input:focus + span,
.field input:not(:placeholder-shown) + span {
  top: 6px;
  font-size: 0.7rem;
}
.field input:focus { outline: none; border-color: var(--orange); }
.field.err input { border-color: #ff6a5f; }
.field.err span { color: var(--red); }

/* ---------- szürke kocka: hasonló ügyfelek ---------- */
.similar {
  min-height: 130px;
  max-height: 320px;
  overflow-y: auto;
  padding: 12px;
  border-radius: 10px;
  background: var(--panel);
  color: var(--text);
}
.similar ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 8px; }
.hint { margin: 0; padding: 8px 4px; font-size: 0.92rem; color: var(--hint); }
.hint.ok { color: #2d6a3e; }
.hint.warn { color: #8a4b00; }
.found { margin: 0 0 8px 2px; font-size: 0.85rem; font-weight: 600; color: #8a4b00; }

.res {
  position: relative;
  display: grid;
  gap: 2px;
  width: 100%;
  padding: 10px 76px 10px 12px;
  border: 0;
  border-radius: 8px;
  background: #fff;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.res:hover { background: #fff6ec; }
.res-title { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; }
.res-title em { font-style: normal; color: var(--hint); font-size: 0.9rem; }
.res-line { display: flex; flex-wrap: wrap; gap: 2px 12px; font-size: 0.85rem; color: #46535f; }
.res-action {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 0.8rem;
  color: var(--orange);
  font-weight: 600;
}
/* az egyező mezők kiemelése */
.hit {
  background: #ffe2c2;
  border-radius: 4px;
  padding: 0 3px;
  color: #6a3200;
}

.error-msg { margin: 12px 2px 0; font-size: 0.85rem; color: #ffb3ad; }

/* ---------- gombok ---------- */
.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 20px;
}
.btn {
  min-height: 52px;
  border: 0;
  border-radius: 10px;
  color: #fff;
  font: inherit;
  font-size: 1.05rem;
  cursor: pointer;
}
.btn.danger { background: var(--red); }
.btn.primary { background: var(--orange); }
.btn:active { filter: brightness(0.92); }

/* ---------- tablet ---------- */
@media (min-width: 640px) {
  .card { max-width: 640px; padding: 24px 24px 26px; }
  .c-cegnev, .c-nev { grid-column: span 6; }
  .c-irsz { grid-column: span 4; }
  .c-megye { grid-column: span 4; }
  .c-varos { grid-column: span 4; }
  .c-utca { grid-column: span 12; }
  .c-adoszam, .c-email, .c-telefon { grid-column: span 12; }
}

/* ---------- asztali (a Figma szerint) ---------- */
@media (min-width: 1024px) {
  .content { padding: 40px 24px 56px; }
  .card { max-width: 880px; padding: 28px 32px 32px; border-radius: 20px; }
  h1 { font-size: 1.6rem; margin-bottom: 22px; }

  .grid { gap: 14px; }
  .c-cegnev, .c-nev { grid-column: span 6; }
  .c-irsz { grid-column: span 2; }
  .c-megye { grid-column: span 2; }
  .c-varos { grid-column: span 3; }
  .c-utca { grid-column: span 5; }
  .c-adoszam, .c-email, .c-telefon { grid-column: span 4; }
  .similar { min-height: 190px; max-height: 300px; }

  .actions {
    grid-template-columns: 220px 220px;
    justify-content: center;
    gap: 40px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .field span { transition: none; }
}
</style>
