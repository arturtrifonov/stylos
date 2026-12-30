<script>
  import { analyzeContrast, compareContrast, contrastReport, nearestContrastStep } from "@stylos/engine";
  let { system, published, definition, edits, disabled } = $props();
  let dialog, open = $state(false), limit = $state(20);
  // Only calculate component cases while this dialog is open.
  const results = $derived(open ? analyzeContrast(system, definition.contrast) : []);
  const report = $derived(contrastReport(results, $edits.contrast));
  const rows = $derived(new Map(results.map(row => [row.id, row])));
  const missing = $derived(results.filter(row => row.status === "requires-context"));
  const changes = $derived(open && published ? compareContrast(analyzeContrast(published.system, definition.contrast), results) : []);
  function suggestion(row, level) {
    const pair = { foreground: row.ink, background: row.surface, use: row.use };
    return nearestContrastStep(system, row.mode, pair, "foreground", level);
  }
</script>

<button class="plain" onclick={() => { open = true; dialog.showModal(); }}>Contrast</button>
<dialog class="color-picker" aria-label="Project contrast" bind:this={dialog} onclose={() => { open = false; limit = 20; }}>
  <div class="line"><h2>Project contrast</h2><button class="plain" onclick={() => dialog.close()}>Done</button></div>
  <p>These settings apply to both themes. Blocking affects publication only. You can always save your draft.</p>
  {#each ["aa", "aaa"] as level (level)}
    <div class="line policy">
      <strong>{level.toUpperCase()}</strong>
      <div class="segment" role="group" aria-label={level.toUpperCase()}>
        {#each ["off", "warn", "block"] as choice (choice)}
          <button {disabled} aria-pressed={$edits.contrast[level] === choice}
            onclick={() => edits.policy({ ...$edits.contrast, [level]:choice })}>{choice}</button>
        {/each}
      </div>
    </div>
  {/each}
  <h3>{report.notices.length} findings · {report.notices.filter(r => r.action === "block").length} blocking</h3>
  {#if published}
    <p>Compared with Published · {changes.filter(c => c.change === "new").length} new failures · {changes.filter(c => c.change === "fixed").length} fixed</p>
  {/if}
  <details>
    <summary>{missing.length} cases need background context</summary>
    {#each missing as row (row.id)}<p>{row.mode} · {row.component ?? row.ink} · {row.part}</p>{/each}
  </details>
  {#each report.notices.slice(0,limit) as notice (notice.id)}
    {@const row = rows.get(notice.id)}
    {@const level = notice.checks.at(-1).level}
    {@const step = suggestion(row, level)}
    <div class="finding">
      <div class="line">
        <strong>{row.mode} · {row.component ?? "Semantic"} · {row.part}</strong>
        <span class:warning={notice.action === "block"}>{(Math.floor(row.ratio * 100) / 100).toFixed(2)}:1 · {notice.checks.map(c => c.level.toUpperCase()).join(", ")} · {notice.action}</span>
      </div>
      {#if row.component}<span>{row.ink} on {row.surface} · {Object.values(row.at ?? {}).join(" · ")}</span>{/if}
      {#if step}<div>Try {step.path} for {level.toUpperCase()} · {step.ratio.toFixed(2)}:1</div>{/if}
    </div>
  {/each}
  {#if report.notices.length > limit}<button class="plain" onclick={() => limit += 20}>Show more</button>{/if}
</dialog>

<style>
  h3 { margin: 20px 0 8px }
  .policy { max-width: 290px; margin-top: 6px }
  details, .finding { font-size: 14px; padding: 10px 0; border-top: 1px solid var(--line) }
  details { cursor: pointer }
  .finding > span { display: block; color: var(--sub); margin-block: 4px }
</style>
