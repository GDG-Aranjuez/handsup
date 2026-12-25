<script lang="ts">
  import { page } from '$app/state';
  import { base } from '#lib/paths';
  import { t } from '#lib/i18n/index.svelte';
</script>

<main
  class="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center"
  data-testid="error-page"
>
  <p class="text-lg font-semibold" role="alert">{t(page.status === 404 ? 'error.notFound' : 'err.generic')}</p>
  {#if page.status !== 404}
    <button class="btn-primary" onclick={() => location.reload()}>{t('common.retry')}</button>
  {/if}
  <a class="btn-ghost" href="{base}/">{t('common.back')}</a>
</main>
