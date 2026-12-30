<script>
  import { onMount } from 'svelte';
  import Cited from './Cited.svelte';
  import { thumb } from './images.mjs';
  import { requested } from './nav.js';

  export let title = '';
  export let summary = '';     // teaser shown when collapsed
  export let tags = [];        // what's inside, shown when collapsed
  export let preview = '';     // photo filename shown beside the teaser
  export let previewPosition = '';
  export let highlights = [];
  export let skillCategories = [];  // array of {category, items}
  export let orgs = [];
  export let sectionId = '';

  let open = false;
  const toggle = () => (open = !open);

  $: if ($requested.id === sectionId) open = true;
  onMount(() => {
    if (location.hash === `#${sectionId}`) open = true;
  });

  // hidden="until-found" lets the browser's own find-in-page search the closed
  // sections; a match fires beforematch and the section opens.
  function collapse(node, isOpen) {
    const update = (o) => (o ? node.removeAttribute('hidden') : node.setAttribute('hidden', 'until-found'));
    const reveal = () => (open = true);
    node.addEventListener('beforematch', reveal);
    update(isOpen);
    return { update, destroy: () => node.removeEventListener('beforematch', reveal) };
  }
</script>

<section class="section" class:open id={sectionId}>
  <h2 class="section-title">
    <button type="button" on:click={toggle} aria-expanded={open} aria-controls="{sectionId}-body">
      <span>{title}</span>
      <span class="toggle" aria-hidden="true"></span>
    </button>
  </h2>

  {#if !open}
    <div class="teaser" class:has-preview={preview}>
      <div>
        <p><Cited text={summary} /></p>
        {#if tags.length}
          <ul class="tags">{#each tags as tag}<li>{tag}</li>{/each}</ul>
        {/if}
      </div>
      {#if preview}
        <button type="button" class="photo" on:click={toggle} tabindex="-1" aria-hidden="true">
          <img src={thumb(preview)} alt="" loading="lazy" style={previewPosition ? `object-position: ${previewPosition}` : ''} />
        </button>
      {/if}
    </div>
  {/if}

  <div class="section-body" id="{sectionId}-body" use:collapse={open}>
    <div class="section-content">
      <slot />

      {#if highlights.length > 0}
        <ul class="bullets">{#each highlights as item}<li>{item}</li>{/each}</ul>
      {/if}

      {#each skillCategories as group}
        <div class="skill-group">
          <h3>{group.category}</h3>
          <ul>{#each group.items as skill}<li>{skill}</li>{/each}</ul>
        </div>
      {/each}

      {#if orgs.length > 0}
        <ul class="org-list">{#each orgs as org}<li>{org}</li>{/each}</ul>
      {/if}
    </div>
  </div>
</section>
