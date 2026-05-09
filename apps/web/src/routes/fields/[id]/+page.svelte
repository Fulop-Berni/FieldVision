<script lang="ts">
  import FieldDetailPage from '$lib/FieldDetailPage.svelte'
  import { page } from '$app/state'

  const id = $derived(decodeURIComponent(page.params.id ?? ''))
</script>

{#key id}
  <FieldDetailPage fieldId={id} />
{/key}
