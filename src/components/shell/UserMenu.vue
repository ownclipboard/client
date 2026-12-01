<script setup lang="ts">
/**
 * The account menu, and the account switcher.
 *
 * Several accounts can be signed in at once. The list is only drawn when there
 * is more than one, so a browser with a single account sees what it always saw.
 */
import { ref } from "vue";
import { useRouter } from "vue-router";
import {
  ArrowRightStartOnRectangleIcon,
  ChevronUpDownIcon,
  Cog6ToothIcon,
  CpuChipIcon,
  CreditCardIcon,
  MoonIcon,
  PlusIcon,
  SunIcon
} from "@heroicons/vue/20/solid";
import { useAuthUser } from "../../stores/auth.store";
import { isDark, toggleTheme } from "../../stores/theme.store";
import { activeId, allAccounts, type StoredAccount } from "../../accounts";
import { switchAccount } from "../../session";
import DropdownMenu from "../ui/DropdownMenu.vue";
import DropdownItem from "../ui/DropdownItem.vue";
import Divider from "../ui/Divider.vue";
import Badge from "../ui/Badge.vue";

const authUser = useAuthUser();
const $router = useRouter();

const accounts = ref<StoredAccount[]>(allAccounts());
const current = ref(activeId());

/**
 * Read again as the menu opens. The list is shared with every other tab, and a
 * background account can have been marked finished since this page loaded.
 */
function refresh() {
  accounts.value = allAccounts();
  current.value = activeId();
}

/**
 * An account whose token the api has refused cannot be switched to — there is
 * nothing to switch with. It goes to the sign-in form instead, named, so the
 * row is a way back rather than a dead end.
 */
function pick(account: StoredAccount) {
  if (account.publicId === current.value) return;
  if (account.expired) return $router.push({ name: "add-account", query: { username: account.username } });
  switchAccount(account.publicId);
}

/** The right hand note on a row. The account in front says so; the rest say what they are. */
function describe(account: StoredAccount) {
  if (account.publicId === current.value) return "Current";
  if (account.expired) return "Signed out";
  return account.plan === "pro" ? "Pro" : "Free";
}
</script>

<template>
  <DropdownMenu align="left" width="w-full" placement="top" block>
    <template #trigger>
      <button
        type="button"
        class="flex w-full items-center gap-2.5 rounded-md border border-transparent px-2 py-1.5 text-left transition-colors hover:border-line hover:bg-raised"
        aria-label="Account menu"
        @click="refresh"
      >
        <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-info text-[11px] font-semibold uppercase text-white">
          {{ authUser.data?.username?.slice(0, 2) }}
        </span>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-[13px] font-medium text-fg">{{ authUser.data?.username }}</span>
          <span class="block truncate text-[11px] text-faint">{{ authUser.data?.email || (authUser.data?.plan ? `${authUser.data.plan} plan` : "No plan") }}</span>
        </span>
        <Badge v-if="authUser.data?.plan === 'pro'" variant="accent" uppercase>Pro</Badge>
        <ChevronUpDownIcon class="h-4 w-4 shrink-0 text-faint" />
      </button>
    </template>

    <template v-if="accounts.length > 1">
      <DropdownItem v-for="account in accounts" :key="account.publicId" :hint="describe(account)" @click="pick(account)">
        <template #icon>
          <span
            class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-info text-[9px] font-semibold uppercase text-white"
            :class="account.expired ? 'opacity-40 grayscale' : ''"
          >
            {{ account.username.slice(0, 2) }}
          </span>
        </template>
        {{ account.username }}
      </DropdownItem>
      <Divider />
    </template>

    <DropdownItem :to="{ name: 'add-account' }"><template #icon><PlusIcon /></template>Add account</DropdownItem>
    <Divider />

    <DropdownItem :to="{ name: 'settings' }"><template #icon><Cog6ToothIcon /></template>Settings</DropdownItem>
    <DropdownItem :to="{ name: 'devices' }"><template #icon><CpuChipIcon /></template>Devices</DropdownItem>
    <DropdownItem :to="{ name: 'pricing' }"><template #icon><CreditCardIcon /></template>Plan and billing</DropdownItem>
    <DropdownItem @click="toggleTheme">
      <template #icon><SunIcon v-if="isDark" /><MoonIcon v-else /></template>
      {{ isDark ? "Light theme" : "Dark theme" }}
    </DropdownItem>
    <Divider />
    <DropdownItem danger @click="authUser.signOut"><template #icon><ArrowRightStartOnRectangleIcon /></template>Sign out</DropdownItem>
  </DropdownMenu>
</template>
