<script module>
  import { defineMeta } from "@storybook/addon-svelte-csf";
  import Preview from "../../examples/Preview.svelte";
  const { Story } = defineMeta({ title: "Examples/Studio", component: Preview });
</script>

<Story name="Team" args={{ scene: "Team" }} />
<Story name="Toolbar" args={{ scene: "Toolbar" }} />
<Story name="Components" args={{ scene: "Components" }} />
