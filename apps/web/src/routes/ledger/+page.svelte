<script lang="ts">
  import { onMount } from 'svelte'
  import {
    getProof,
    unlockLedger,
    verifyChain,
    type ChainVerifyResult,
    type InclusionProof,
  } from '$lib/ledgerClient'
  import { ledgerUnlockStore } from '$lib/ledger/unlockStore.svelte'

  let password = $state('')
  let unlockBusy = $state(false)
  let verifyBusy = $state(false)
  let proofBusy = $state(false)
  let verifyResult = $state<ChainVerifyResult | null>(null)
  let proofResult = $state<InclusionProof | null>(null)
  let proofEventId = $state('')
  let err = $state<string | null>(null)
  let unlocked = $derived(ledgerUnlockStore.hasSession)

  onMount(() => {
    if (unlocked) void runVerify()
  })

  async function onUnlock(): Promise<void> {
    if (!password.trim()) return
    unlockBusy = true
    err = null
    try {
      await unlockLedger(password.trim())
      password = ''
      await runVerify(true)
    } catch (e) {
      err = (e as Error).message
    } finally {
      unlockBusy = false
    }
  }

  function onLogoutLedger(): void {
    ledgerUnlockStore.clear()
    verifyResult = null
    proofResult = null
  }

  async function runVerify(withAead = false): Promise<void> {
    if (!unlocked && !withAead) return
    verifyBusy = true
    err = null
    try {
      verifyResult = await verifyChain(withAead ? password || undefined : undefined)
    } catch (e) {
      err = (e as Error).message
    } finally {
      verifyBusy = false
    }
  }

  async function onProof(): Promise<void> {
    const id = proofEventId.trim()
    if (!id) return
    proofBusy = true
    err = null
    proofResult = null
    try {
      proofResult = await getProof(id)
    } catch (e) {
      err = (e as Error).message
    } finally {
      proofBusy = false
    }
  }
</script>

<div class="fv-ledger-page">
  <header class="fv-ledger-head">
    <h1>Kriptográfiai eseménynapló</h1>
    <p class="fv-ledger-sub">
      Argon2id + AES-GCM lánc a műveletek, mezők és Stereo70 parcellahatárok
      auditálható másolatához. A FieldVision API mellett futó Python szolgáltatás.
    </p>
    <p class="fv-ledger-hint">
      Bejelentkezés után a napló általában automatikusan feloldódik (szerveren
      tárolt gazdasági kulcs). Ha nincs beállítva, kézi jelszó kell (pl. demo-pass).
      Eseményazonosítók: geometria mentés ID (térkép / geoportal), terület ID
      (/fields lista), művelet ID (/operations). A térképes varázsló két blokkot
      is írhat (határ, majd terület rekord).
    </p>
  </header>

  {#if err}
    <p class="fv-ledger-err" role="alert">{err}</p>
  {/if}

  <section class="fv-ledger-card">
    <h2>Napló feloldása</h2>
    {#if unlocked}
      <p class="fv-ledger-ok">
        Munkamenet aktív (bejelentkezéskor automatikus, vagy kézi feloldás) — új
        műveletek, mezők és geometria mentések automatikusan naplózódnak.
      </p>
      <button type="button" class="fv-ledger-btn fv-ledger-btn--ghost" onclick={onLogoutLedger}>
        Munkamenet törlése
      </button>
    {:else}
      <label class="fv-ledger-field">
        <span>Operátori jelszó (ledger kulcs)</span>
        <input
          type="password"
          bind:value={password}
          autocomplete="off"
          placeholder="Külön a FieldVision belépéstől"
        />
      </label>
      <button
        type="button"
        class="fv-ledger-btn"
        disabled={unlockBusy || !password.trim()}
        onclick={onUnlock}
      >
        {unlockBusy ? 'Feloldás…' : 'Feloldás'}
      </button>
    {/if}
  </section>

  <section class="fv-ledger-card">
    <h2>Lánc ellenőrzése</h2>
    <button
      type="button"
      class="fv-ledger-btn"
      disabled={verifyBusy}
      onclick={() => runVerify(!!unlocked)}
    >
      {verifyBusy ? 'Ellenőrzés…' : 'Verify chain'}
    </button>
    {#if verifyResult}
      <dl class="fv-ledger-dl">
        <div>
          <dt>Állapot</dt>
          <dd class:fv-bad={!verifyResult.ok} class:fv-ok={verifyResult.ok}>
            {verifyResult.ok ? 'OK' : 'HIBA'}
          </dd>
        </div>
        <div>
          <dt>Blokkok</dt>
          <dd>{verifyResult.block_count}</dd>
        </div>
        <div>
          <dt>Merkle gyökér</dt>
          <dd class="fv-mono">{verifyResult.merkle_root ?? '—'}</dd>
        </div>
        {#if verifyResult.aead_ok != null}
          <div>
            <dt>AEAD</dt>
            <dd class:fv-bad={!verifyResult.aead_ok} class:fv-ok={verifyResult.aead_ok}>
              {verifyResult.aead_ok ? 'OK' : 'HIBA'}
            </dd>
          </div>
        {/if}
      </dl>
      {#if verifyResult.errors.length}
        <ul class="fv-ledger-errors">
          {#each verifyResult.errors as line}
            <li>{line}</li>
          {/each}
        </ul>
      {/if}
    {/if}
  </section>

  <section class="fv-ledger-card">
    <h2>Merkle inclusion proof</h2>
    <label class="fv-ledger-field">
      <span>Művelet ID (UUID)</span>
      <input type="text" bind:value={proofEventId} placeholder="pl. operations lista ID" />
    </label>
    <button
      type="button"
      class="fv-ledger-btn"
      disabled={proofBusy || !proofEventId.trim()}
      onclick={onProof}
    >
      {proofBusy ? 'Lekérés…' : 'Proof lekérése'}
    </button>
    {#if proofResult}
      <dl class="fv-ledger-dl">
        <div>
          <dt>Blokk index</dt>
          <dd>{proofResult.block_index}</dd>
        </div>
        <div>
          <dt>Leaf hash</dt>
          <dd class="fv-mono">{proofResult.leaf_hash}</dd>
        </div>
        <div>
          <dt>Gyökér</dt>
          <dd class="fv-mono">{proofResult.root}</dd>
        </div>
      </dl>
      <pre class="fv-ledger-pre">{JSON.stringify(proofResult.proof, null, 2)}</pre>
    {/if}
  </section>
</div>

<style>
  .fv-ledger-page {
    max-width: 720px;
    padding: 1.5rem 1.25rem 3rem;
  }
  .fv-ledger-head h1 {
    margin: 0 0 0.35rem;
    font-size: 1.5rem;
  }
  .fv-ledger-sub {
    margin: 0;
    color: var(--fv-muted, #64748b);
    line-height: 1.45;
  }
  .fv-ledger-hint {
    margin: 0.65rem 0 0;
    font-size: 0.88rem;
    color: var(--fv-muted, #64748b);
    line-height: 1.45;
  }
  .fv-ledger-card {
    margin-top: 1.25rem;
    padding: 1.1rem 1.15rem;
    border: 1px solid var(--fv-border, #e2e8f0);
    border-radius: 12px;
    background: var(--fv-surface, #fff);
  }
  .fv-ledger-card h2 {
    margin: 0 0 0.75rem;
    font-size: 1.05rem;
  }
  .fv-ledger-field {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    margin-bottom: 0.75rem;
    font-size: 0.9rem;
  }
  .fv-ledger-field input {
    padding: 0.5rem 0.65rem;
    border: 1px solid var(--fv-border, #cbd5e1);
    border-radius: 8px;
  }
  .fv-ledger-btn {
    padding: 0.45rem 0.9rem;
    border-radius: 8px;
    border: none;
    background: #2f855a;
    color: #fff;
    cursor: pointer;
    font-weight: 600;
  }
  .fv-ledger-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .fv-ledger-btn--ghost {
    background: transparent;
    color: #334155;
    border: 1px solid #cbd5e1;
  }
  .fv-ledger-dl {
    display: grid;
    gap: 0.5rem;
    margin: 0.85rem 0 0;
  }
  .fv-ledger-dl div {
    display: grid;
    grid-template-columns: 7rem 1fr;
    gap: 0.5rem;
    font-size: 0.9rem;
  }
  .fv-ledger-dl dt {
    margin: 0;
    color: var(--fv-muted, #64748b);
  }
  .fv-ledger-dl dd {
    margin: 0;
  }
  .fv-mono {
    font-family: ui-monospace, monospace;
    font-size: 0.78rem;
    word-break: break-all;
  }
  .fv-ok {
    color: #2f855a;
    font-weight: 600;
  }
  .fv-bad {
    color: #c53030;
    font-weight: 600;
  }
  .fv-ledger-ok {
    color: #2f855a;
    margin: 0 0 0.65rem;
  }
  .fv-ledger-err {
    margin: 1rem 0 0;
    padding: 0.65rem 0.75rem;
    background: #fff5f5;
    border: 1px solid #feb2b2;
    border-radius: 8px;
    color: #c53030;
  }
  .fv-ledger-errors {
    margin: 0.75rem 0 0;
    padding-left: 1.2rem;
    font-size: 0.85rem;
    color: #c53030;
  }
  .fv-ledger-pre {
    margin: 0.75rem 0 0;
    padding: 0.65rem;
    background: #f8fafc;
    border-radius: 8px;
    font-size: 0.75rem;
    overflow-x: auto;
  }
</style>
