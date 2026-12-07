<script setup>
import { ref, computed } from "vue";

const showSettings = ref(true);
const activeSidebarTab = ref("accessibility");
const selectedLanguage = ref("hu");
const languageMenuOpen = ref(false);
const fontSize = ref("medium");
const colorScheme = ref("dark");

const languages = [
  { code: "hu", label: "Magyar" },
  { code: "en", label: "Angol" },
  { code: "de", label: "Német" },
];

const currentLanguage = computed(
  () => languages.find((lang) => lang.code === selectedLanguage.value) || languages[0]
);

function selectLanguage(code) {
  selectedLanguage.value = code;
  languageMenuOpen.value = false;
}
</script>

<template>
  <div class="settings-preview-page" :class="`font-size-${fontSize}`">
    <!-- Top Header -->
    <header class="top-header">
      <div class="header-box header-box-left" aria-hidden="true"></div>

      <div class="header-logo-pill">
        <img
          src="./icons/logo.png"
          alt="StockAid – Warehouse Management"
          class="header-logo"
        />
      </div>

      <button
        type="button"
        class="header-box header-box-right"
        :class="{ 'is-open': showSettings }"
        :aria-expanded="showSettings"
        aria-label="Beállítások"
        @click="showSettings = !showSettings"
      >
        <svg
          class="gear-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="3.2" />
          <path
            d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
          />
        </svg>
      </button>
    </header>

    <!-- Main Settings Card -->
    <Transition name="settings-menu">
      <main v-if="showSettings" class="settings-wrapper">
      <section class="settings-card" aria-label="Beállítások előnézet">
        <!-- Mobile-only card headers -->
        <div class="mobile-card-titlebar">
          <button
            type="button"
            class="mobile-menu-btn"
            aria-label="Menü"
            @click="showSettings = false"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <line x1="4" y1="7" x2="20" y2="7" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="17" x2="20" y2="17" />
            </svg>
          </button>
          <span class="mobile-title">Beállítások</span>
        </div>

        <div class="mobile-section-bar">
          <button
            type="button"
            class="mobile-back-chevron"
            aria-label="Vissza"
            @click="showSettings = false"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <span class="mobile-section-title">Hozzáférhetőség</span>
        </div>

        <!-- Desktop Sidebar -->
        <aside class="settings-sidebar" aria-label="Beállítás kategóriák">
          <div class="sidebar-cell">
            <button
              type="button"
              class="sidebar-pill"
              :class="{ 'is-active': activeSidebarTab === 'accessibility' }"
              @click="activeSidebarTab = 'accessibility'"
            >
              Hozzáférhetőség
            </button>
          </div>
          <div class="sidebar-cell">
            <button
              type="button"
              class="sidebar-pill"
              :class="{ 'is-active': activeSidebarTab === 'notifications' }"
              @click="activeSidebarTab = 'notifications'"
            >
              Értesítések
            </button>
          </div>
          <div class="sidebar-cell">
            <button
              type="button"
              class="sidebar-pill"
              :class="{ 'is-active': activeSidebarTab === 'logout' }"
              @click="activeSidebarTab = 'logout'"
            >
              Kijelentkezés
            </button>
          </div>
        </aside>

        <!-- Settings Content -->
        <div class="settings-content">
          <!-- Language Row -->
          <div class="content-row row-language">
            <div class="row-label">Nyelv</div>

            <div class="language-select-area">
              <button
                type="button"
                class="language-trigger"
                :aria-expanded="languageMenuOpen"
                @click="languageMenuOpen = !languageMenuOpen"
              >
                <span class="language-choice">
                  <svg v-if="currentLanguage.code === 'hu'" class="flag-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <clipPath id="flag-hu-active">
                      <circle cx="12" cy="12" r="10" />
                    </clipPath>
                    <g clip-path="url(#flag-hu-active)">
                      <rect x="2" y="2" width="20" height="6.7" fill="#ce2939" />
                      <rect x="2" y="8.7" width="20" height="6.6" fill="#ffffff" />
                      <rect x="2" y="15.3" width="20" height="6.7" fill="#477050" />
                    </g>
                  </svg>
                  <svg v-else-if="currentLanguage.code === 'en'" class="flag-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <clipPath id="flag-uk-active">
                      <circle cx="12" cy="12" r="10" />
                    </clipPath>
                    <g clip-path="url(#flag-uk-active)">
                      <rect x="2" y="2" width="20" height="20" fill="#012169" />
                      <path d="M2 2 L22 22 M22 2 L2 22" stroke="#ffffff" stroke-width="3.6" />
                      <path d="M2 2 L22 22 M22 2 L2 22" stroke="#c8102e" stroke-width="1.8" />
                      <path d="M12 2 V22 M2 12 H22" stroke="#ffffff" stroke-width="5.2" />
                      <path d="M12 2 V22 M2 12 H22" stroke="#c8102e" stroke-width="3" />
                    </g>
                  </svg>
                  <svg v-else class="flag-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <clipPath id="flag-de-active">
                      <circle cx="12" cy="12" r="10" />
                    </clipPath>
                    <g clip-path="url(#flag-de-active)">
                      <rect x="2" y="2" width="20" height="6.7" fill="#111111" />
                      <rect x="2" y="8.7" width="20" height="6.6" fill="#dd0000" />
                      <rect x="2" y="15.3" width="20" height="6.7" fill="#ffce00" />
                    </g>
                  </svg>
                  <span>{{ currentLanguage.label }}</span>
                </span>
                <svg
                  class="chevron-down"
                  :class="{ 'is-open': languageMenuOpen }"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              <!-- Dropdown Menu -->
              <div v-if="languageMenuOpen" class="language-dropdown-menu" role="listbox" aria-label="Nyelv kiválasztása">
                <button
                  v-for="lang in languages"
                  :key="lang.code"
                  type="button"
                  class="language-option"
                  :class="{ 'is-active': selectedLanguage === lang.code }"
                  role="option"
                  :aria-selected="selectedLanguage === lang.code"
                  @click="selectLanguage(lang.code)"
                >
                  <svg v-if="lang.code === 'hu'" class="flag-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <clipPath id="flag-hu-opt">
                      <circle cx="12" cy="12" r="10" />
                    </clipPath>
                    <g clip-path="url(#flag-hu-opt)">
                      <rect x="2" y="2" width="20" height="6.7" fill="#ce2939" />
                      <rect x="2" y="8.7" width="20" height="6.6" fill="#ffffff" />
                      <rect x="2" y="15.3" width="20" height="6.7" fill="#477050" />
                    </g>
                  </svg>
                  <svg v-else-if="lang.code === 'en'" class="flag-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <clipPath id="flag-uk-opt">
                      <circle cx="12" cy="12" r="10" />
                    </clipPath>
                    <g clip-path="url(#flag-uk-opt)">
                      <rect x="2" y="2" width="20" height="20" fill="#012169" />
                      <path d="M2 2 L22 22 M22 2 L2 22" stroke="#ffffff" stroke-width="3.6" />
                      <path d="M2 2 L22 22 M22 2 L2 22" stroke="#c8102e" stroke-width="1.8" />
                      <path d="M12 2 V22 M2 12 H22" stroke="#ffffff" stroke-width="5.2" />
                      <path d="M12 2 V22 M2 12 H22" stroke="#c8102e" stroke-width="3" />
                    </g>
                  </svg>
                  <svg v-else class="flag-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <clipPath id="flag-de-opt">
                      <circle cx="12" cy="12" r="10" />
                    </clipPath>
                    <g clip-path="url(#flag-de-opt)">
                      <rect x="2" y="2" width="20" height="6.7" fill="#111111" />
                      <rect x="2" y="8.7" width="20" height="6.6" fill="#dd0000" />
                      <rect x="2" y="15.3" width="20" height="6.7" fill="#ffce00" />
                    </g>
                  </svg>
                  <span>{{ lang.label }}</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Font Size Row -->
          <div class="content-row row-inline row-fontsize">
            <div class="row-label">Betűméret</div>
            <div class="segmented-group fontsize-group">
              <button
                type="button"
                class="segment-btn"
                :class="{ 'is-active': fontSize === 'small' }"
                @click="fontSize = 'small'"
              >
                Kicsi
              </button>
              <button
                type="button"
                class="segment-btn"
                :class="{ 'is-active': fontSize === 'medium' }"
                @click="fontSize = 'medium'"
              >
                Közepes
              </button>
              <button
                type="button"
                class="segment-btn"
                :class="{ 'is-active': fontSize === 'large' }"
                @click="fontSize = 'large'"
              >
                Nagy
              </button>
            </div>
          </div>

          <!-- Color Scheme Row -->
          <div class="content-row row-inline row-theme">
            <div class="row-label">Színséma</div>
            <div class="segmented-group theme-group">
              <button
                type="button"
                class="segment-btn"
                :class="{ 'is-active': colorScheme === 'dark' }"
                @click="colorScheme = 'dark'"
              >
                Sötét
              </button>
              <button
                type="button"
                class="segment-btn"
                :class="{ 'is-active': colorScheme === 'light' }"
                @click="colorScheme = 'light'"
              >
                Világos
              </button>
            </div>
          </div>

          <!-- Confirm Row -->
          <div class="content-row row-confirm">
            <button type="button" class="confirm-btn">Megerősítés</button>
          </div>
        </div>
      </section>
      </main>
    </Transition>
  </div>
</template>

<style>
@import url("https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600;700&display=swap");

html,
body {
  height: 100%;
  margin: 0;
  background: #ffffff;
}
</style>

<style scoped>
.settings-preview-page {
  --bg-page: #ffffff;
  --header-bg: #183047;
  --navy: #142a3f;
  --navy-divider: #0b1926;
  --pill: #23415d;
  --pill-hover: #2b4e6f;
  --pill-active: #4b6c8c;
  --orange: #e88438;
  --orange-hover: #f39347;
  --text: #ffffff;
  --ui-font-scale: 1;

  min-height: 100vh;
  background: var(--bg-page);
  color: var(--text);
  font-family: "Lexend", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  padding: 12px 14px 40px;
  box-sizing: border-box;
}

.settings-preview-page.font-size-small {
  --ui-font-scale: 0.84;
}

.settings-preview-page.font-size-medium {
  --ui-font-scale: 1;
}

.settings-preview-page.font-size-large {
  --ui-font-scale: 1.22;
}

.settings-preview-page *,
.settings-preview-page *::before,
.settings-preview-page *::after {
  box-sizing: border-box;
}

button {
  font: inherit;
  color: inherit;
  border: 0;
  cursor: pointer;
}

/* Header */
.top-header {
  width: 100%;
  background: var(--header-bg);
  border-radius: 14px;
  padding: 8px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.header-box {
  width: 82px;
  height: 74px;
  background: var(--navy);
  border-radius: 12px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
}

.header-box-right {
  color: #ffffff;
  transition: background 0.15s ease;
}

.header-box-right:hover {
  background: #1a3550;
}

.header-box-right.is-open {
  background: #1f3c58;
}

.gear-icon {
  width: 42px;
  height: 42px;
}

.header-logo-pill {
  background: var(--navy);
  border-radius: 18px;
  padding: 4px 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 360px;
  max-width: 520px;
}

.header-logo {
  height: 68px;
  width: auto;
  display: block;
}

/* Settings Card */
.settings-wrapper {
  display: flex;
  justify-content: center;
  padding: 44px 16px 0;
}

.settings-menu-enter-active,
.settings-menu-leave-active {
  transition: opacity 0.25s ease, transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: top center;
}

.settings-menu-enter-from,
.settings-menu-leave-to {
  opacity: 0;
  transform: translateY(-14px) scale(0.97);
}

.settings-card {
  width: 100%;
  max-width: 1060px;
  background: var(--navy);
  border-radius: 22px;
  overflow: visible;
  display: grid;
  grid-template-columns: 24% 76%;
}

/* Mobile-only bars hidden on desktop */
.mobile-card-titlebar,
.mobile-section-bar {
  display: none;
}

/* Desktop Sidebar */
.settings-sidebar {
  display: grid;
  grid-template-rows: repeat(3, 1fr);
  border-right: 1.5px solid var(--navy-divider);
}

.sidebar-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 28px 18px;
  border-bottom: 1.5px solid var(--navy-divider);
}

.sidebar-cell:last-child {
  border-bottom: 0;
}

.sidebar-pill {
  background: var(--pill);
  border-radius: 999px;
  padding: 10px 24px;
  min-width: 146px;
  font-size: calc(13.5px * var(--ui-font-scale));
  font-weight: 600;
  text-align: center;
  transition: background 0.15s ease;
}

.sidebar-pill:hover {
  background: var(--pill-hover);
}

.sidebar-pill.is-active {
  background: var(--pill-active);
}

/* Right Content */
.settings-content {
  display: flex;
  flex-direction: column;
}

.content-row {
  padding: 22px 36px;
  border-bottom: 1.5px solid var(--navy-divider);
}

.content-row:last-child {
  border-bottom: 0;
}

.row-label {
  font-size: calc(14px * var(--ui-font-scale));
  font-weight: 600;
  color: #ffffff;
}

/* Language Row */
.row-language {
  padding: 24px 36px 28px;
}

.row-language .row-label {
  margin-bottom: 14px;
}

.language-select-area {
  position: relative;
  width: 100%;
  max-width: 660px;
}

.language-trigger {
  width: 100%;
  min-height: 38px;
  background: var(--pill);
  border-radius: 999px;
  padding: 6px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: calc(13px * var(--ui-font-scale));
  font-weight: 500;
  transition: background 0.15s ease;
}

.language-trigger:hover {
  background: var(--pill-hover);
}

.language-choice {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.flag-icon {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.chevron-down {
  width: 16px;
  height: 16px;
  opacity: 0.9;
  transition: transform 0.15s ease;
}

.chevron-down.is-open {
  transform: rotate(180deg);
}

.language-dropdown-menu {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  width: 210px;
  background: var(--navy);
  border: 1.5px solid var(--navy-divider);
  border-radius: 16px;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  z-index: 20;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.35);
}

.language-option {
  width: 100%;
  min-height: 32px;
  background: var(--pill);
  border-radius: 999px;
  padding: 5px 14px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: calc(13px * var(--ui-font-scale));
  font-weight: 500;
  text-align: left;
  transition: background 0.15s ease;
}

.language-option:hover {
  background: var(--pill-hover);
}

.language-option.is-active {
  background: var(--pill-active);
}

/* Inline Rows: Font Size & Theme */
.row-inline {
  display: flex;
  align-items: center;
  gap: 28px;
  padding-top: 22px;
  padding-bottom: 22px;
}

.row-theme {
  gap: 32px;
}

.segmented-group {
  background: var(--pill);
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
}

.segment-btn {
  background: transparent;
  border-radius: 999px;
  padding: 8px 22px;
  font-size: calc(13px * var(--ui-font-scale));
  font-weight: 600;
  transition: background 0.15s ease;
}

.segment-btn:hover {
  background: rgba(255, 255, 255, 0.08);
}

.segment-btn.is-active {
  background: var(--pill-active);
}

/* Confirm Row */
.row-confirm {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 36px 36px;
}

.confirm-btn {
  background: var(--orange);
  color: #ffffff;
  border-radius: 999px;
  padding: 10px 30px;
  font-size: calc(13.5px * var(--ui-font-scale));
  font-weight: 700;
  transition: background 0.15s ease;
}

.confirm-btn:hover {
  background: var(--orange-hover);
}

/* Mobile Layout */
@media (max-width: 768px) {
  .settings-preview-page {
    padding: 8px 10px 32px;
  }

  .top-header {
    border-radius: 12px;
    padding: 6px 8px;
    gap: 8px;
  }

  .header-box {
    width: 44px;
    height: 44px;
    border-radius: 10px;
  }

  .gear-icon {
    width: 26px;
    height: 26px;
  }

  .header-logo-pill {
    min-width: 0;
    padding: 2px 16px;
    border-radius: 12px;
  }

  .header-logo {
    height: 40px;
  }

  .settings-wrapper {
    padding: 32px 6px 0;
  }

  .settings-card {
    max-width: 340px;
    grid-template-columns: 1fr;
    border-radius: 22px;
  }

  .settings-sidebar {
    display: none;
  }

  .mobile-card-titlebar {
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    padding: 18px 20px;
    border-bottom: 1.5px solid var(--navy-divider);
  }

  .mobile-menu-btn {
    position: absolute;
    left: 20px;
    background: transparent;
    padding: 4px;
    display: grid;
    place-items: center;
  }

  .mobile-menu-btn svg {
    width: 22px;
    height: 22px;
  }

  .mobile-title {
    font-size: calc(15px * var(--ui-font-scale));
    font-weight: 600;
  }

  .mobile-section-bar {
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    padding: 14px 20px;
    border-bottom: 1.5px solid var(--navy-divider);
  }

  .mobile-back-chevron {
    position: absolute;
    left: 52px;
    background: transparent;
    padding: 2px;
    display: grid;
    place-items: center;
  }

  .mobile-back-chevron svg {
    width: 18px;
    height: 18px;
  }

  .mobile-section-title {
    font-size: calc(14px * var(--ui-font-scale));
    font-weight: 600;
  }

  .content-row {
    padding: 20px 24px 26px;
  }

  .row-language .row-label {
    margin-bottom: 12px;
  }

  .language-dropdown-menu {
    width: 100%;
  }

  .row-inline {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }

  .fontsize-group {
    background: transparent;
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }

  .fontsize-group .segment-btn {
    width: 100%;
    background: var(--pill);
    padding: 9px 16px;
  }

  .fontsize-group .segment-btn.is-active {
    background: var(--pill-active);
  }

  .theme-group {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
  }

  .theme-group .segment-btn {
    width: 100%;
    padding: 9px 12px;
  }

  .row-confirm {
    padding: 26px 24px;
  }

  .confirm-btn {
    padding: 10px 34px;
    font-size: calc(14px * var(--ui-font-scale));
  }
}
</style>
