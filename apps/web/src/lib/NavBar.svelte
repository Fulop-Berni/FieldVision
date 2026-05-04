<script lang="ts">
  import { page } from '$app/state'

  const navPage = $derived.by(() => {
    const path = page.url.pathname
    if (path === '/saved' || path.startsWith('/saved/')) return 'saved' as const
    if (path === '/map' || path.startsWith('/map/')) return 'map' as const
    return 'home' as const
  })
</script>

<header class="navbar">
  <a class="brand" href="/"><span class="brand-mark" aria-hidden="true">🌾</span> FieldVision</a>
  <nav class="nav-links" aria-label="Fő navigáció">
    <a href="/" class="nav-tab" class:active={navPage === 'home'}>Kezdőlap</a>
    <a href="/map" class="nav-tab" class:active={navPage === 'map'}>Térkép</a>
    <a href="/saved" class="nav-tab" class:active={navPage === 'saved'}>Mentések</a>
  </nav>
</header>

<style>
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
  }

  .brand-mark {
    font-size: 1.2rem;
    line-height: 1;
    filter: drop-shadow(0 1px 2px rgba(60, 80, 50, 0.2));
  }
</style>
