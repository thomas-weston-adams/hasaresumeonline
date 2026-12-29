<script>
  export let stats = [];
  // Each stat: { number, label }
</script>

<ul class="stats">
  {#each stats as stat}
    <li><span class="stat-number">{stat.number}</span><span class="stat-label">{stat.label}</span></li>
  {/each}
</ul>
