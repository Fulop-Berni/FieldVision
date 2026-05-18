<script lang="ts">
  import EquipmentDetailPage from '$lib/EquipmentDetailPage.svelte'
  import { page } from '$app/state'

  const id = $derived(decodeURIComponent(page.params.id ?? ''))
</script>

{#key id}
  <EquipmentDetailPage equipmentId={id} />
{/key}
