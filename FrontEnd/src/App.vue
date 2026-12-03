<script setup>
import { ref, onMounted, onUnmounted } from "vue";
import StockAidLogin from "./components/StockAidLogin.vue";
import HomeScreen from "./components/UgyfelRogzites.vue"; // your home screen
import { currentUser, logout } from "./api.js";

const user = ref(null);
const checking = ref(true);

// Oldal betöltésekor: ha van érvényes token, nem kell újra belépni
onMounted(async () => {
  user.value = await currentUser();
  checking.value = false;
  window.addEventListener("auth-expired", onExpired);
});
onUnmounted(() => window.removeEventListener("auth-expired", onExpired));

function onExpired() {
  user.value = null;
}

async function onLogout() {
  await logout();
  user.value = null;
}
</script>

<template>
  <template v-if="!checking">
    <HomeScreen v-if="user" :user="user" @logout="onLogout" />
    <StockAidLogin v-else @login="user = $event" />
  </template>
</template>
