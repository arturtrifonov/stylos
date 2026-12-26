<script>
  import { Button, ButtonInner, DropdownItemDefault, Icon, InputText, Label, Select, registerIcons } from "@stylos/ui";
  import mailIcon from "@stylos/ui/icons/mail";

  registerIcons(mailIcon);

  const roles = { viewer: "Viewer", editor: "Editor", owner: "Owner" };
  let email = $state("");
  let role = $state("editor");
  let people = $state([{ email: "mira@example.com", role: "owner" }, { email: "jonas@example.com", role: "viewer" }]);
  let asked = $state(false);
  let isDark = $state(false);

  const isWrong = $derived(asked && !/^\S+@\S+$/.test(email));

  function invite(event) {
    event.preventDefault();
    asked = true;
    if (!/^\S+@\S+$/.test(email) || !role) return;
    people.push({ email, role });
    [email, asked] = ["", false];
  }

  $effect(() => { document.documentElement.dataset.theme = isDark ? "dark" : "light"; });
</script>

{#snippet add()}<Icon name="add" />{/snippet}
{#snippet mail()}<Icon name="mail" />{/snippet}
{#snippet close()}<Icon name="close" />{/snippet}

<main>
  <h1 class="stylos-heading-h2">Invite people</h1>

  <form onsubmit={invite} novalidate>
    <InputText labelText="Email" name="email" type="email" bind:value={email} isRequired hasPlaceholder placeholderText="name@example.com"
      hasLeadingIcon leadingIcon={mail} validation={isWrong ? "error" : "off"} hasAdditionalText={isWrong} additionalText="This is not an email address" />
    <Select labelText="Role" name="role" bind:value={role} inputText={roles[role] ?? ""} hasClearButton isRequired hasPlaceholder placeholderText="Choose a role"
      validation={asked && !role ? "error" : "off"}>
      {#each Object.entries(roles) as [value, labelText] (value)}<DropdownItemDefault {value} {labelText} />{/each}
    </Select>
    <div class="row">
      <Button type="submit" labelText="Invite" hasLeadingIcon leadingIcon={add} />
      <Button variant="ghost" tone="base" labelText="Clear" onclick={() => { [email, asked] = ["", false]; }} />
    </div>
  </form>

  <section class="people" aria-labelledby="people">
    <Label labelText="People with access" labelTextId="people" hasAdditionalText additionalText="They see everything in this workspace" />
    <ul>
      {#each people as person (person.email)}
        <li class="stylos-text-base-medium">
          <span>{person.email}, {roles[person.role]}</span>
          <ButtonInner accessibleName={`Remove ${person.email}`} icon={close} onclick={() => { people = people.filter((one) => one !== person); }} />
        </li>
      {/each}
    </ul>
  </section>

  <div class="row">
    <Button variant="outline" tone="base" size="small" labelText={isDark ? "Light theme" : "Dark theme"} onclick={() => { isDark = !isDark; }} />
  </div>
</main>
