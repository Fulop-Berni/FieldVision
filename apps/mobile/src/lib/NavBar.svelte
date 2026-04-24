<script lang="ts">
  let { page }: { page: 'home' | 'map' } = $props()
</script>

<header class="navbar">
  <a class="brand" href="#/">FieldVision</a>
  <nav class="nav-links" aria-label="Fő navigáció">
    <a href="#/" class="nav-tab" class:active={page === 'home'}>Home</a>
    <a href="#/map" class="nav-tab" class:active={page === 'map'}>Parcella</a>
  </nav>
</header>
