<script lang="ts">
  import { goto } from '$app/navigation'
  import '$lib/forms/formStyles.css'
  import { login } from '$lib/authApi'
  import { authStore } from '$lib/authStore.svelte'

  let email = $state('')
  let password = $state('')
  let busy = $state(false)
  let err = $state<string | null>(null)

  async function submit(e: SubmitEvent): Promise<void> {
    e.preventDefault()
    if (busy) return
    err = null
    busy = true
    try {
      const result = await login({ email: email.trim(), password })
      authStore.setSession(result)
      void goto('/', { replaceState: true })
    } catch (e) {
      err = (e as Error).message
    } finally {
      busy = false
    }
  }
</script>

<svelte:head>
  <title>Bejelentkezés — FieldVision</title>
</svelte:head>

<div class="auth-shell">
  <main class="auth-card">
    <header class="auth-head">
      <span class="auth-logo" aria-hidden="true">🌾</span>
      <h1 class="auth-title">Bejelentkezés</h1>
      <p class="auth-sub">Lépj be a FieldVision platformba.</p>
    </header>

    <form class="fv-form auth-form" onsubmit={submit}>
      {#if err}
        <p class="fv-form-err" role="alert">{err}</p>
      {/if}

      <label class="fv-form-row">
        <span>E-mail</span>
        <input
          type="email"
          autocomplete="email"
          bind:value={email}
          required
          placeholder="pl. anna@gazdasag.hu"
        />
      </label>

      <label class="fv-form-row">
        <span>Jelszó</span>
        <input
          type="password"
          autocomplete="current-password"
          bind:value={password}
          required
        />
      </label>

      <div class="fv-form-actions auth-actions">
        <button
          type="submit"
          class="fv-form-btn fv-form-btn--primary"
          disabled={busy || !email.trim() || !password}
        >
          {busy ? 'Bejelentkezés…' : 'Bejelentkezés'}
        </button>
      </div>

      <p class="auth-foot">
        Még nincs fiókod? <a href="/register">Regisztráció</a>
      </p>
    </form>
  </main>
</div>

<style>
  .auth-shell {
    min-height: 100svh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1.5rem;
    background: linear-gradient(135deg, #2d6a4f 0%, #40916c 100%);
  }

  .auth-card {
    width: 100%;
    max-width: 26rem;
    background: #fff;
    border-radius: 16px;
    padding: 1.75rem 1.85rem 1.65rem;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.25);
  }

  .auth-head {
    text-align: center;
    margin-bottom: 1.2rem;
  }

  .auth-logo {
    display: inline-block;
    font-size: 2rem;
    line-height: 1;
    margin-bottom: 0.45rem;
  }

  .auth-title {
    margin: 0 0 0.35rem;
    font-size: 1.4rem;
    font-weight: 800;
    color: #1a202c;
  }

  .auth-sub {
    margin: 0;
    color: #4a5568;
    font-size: 0.9rem;
  }

  .auth-form {
    gap: 0.85rem;
  }

  .auth-actions {
    margin-top: 0.65rem;
    justify-content: stretch;
  }

  .auth-actions :global(.fv-form-btn) {
    flex: 1;
    padding: 0.65rem 1rem;
    font-size: 0.95rem;
  }

  .auth-foot {
    margin: 0.5rem 0 0;
    text-align: center;
    font-size: 0.88rem;
    color: #4a5568;
  }

  .auth-foot a {
    color: #2d6a4f;
    font-weight: 700;
  }
</style>
