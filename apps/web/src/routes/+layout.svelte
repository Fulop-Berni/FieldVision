<script lang="ts">
  import '../app.css'
  import AppShell from '$lib/AppShell.svelte'

  let { children } = $props()
</script>

<svelte:head>
  <title>FieldVision — Mezőgazdasági parcellák</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
  <link
    href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,400..700;1,14..32,400..700&display=swap"
    rel="stylesheet"
  />
</svelte:head>

<div class="app-root">
  <AppShell>{@render children()}</AppShell>
</div>
