<script>
  import InputText from "../../packages/ui/src/components/input-text/InputText.svelte";
  import Select from "../../packages/ui/src/components/select/Select.svelte";
  import Option from "../../packages/ui/src/components/dropdown-item-default/DropdownItemDefault.svelte";

  let availability = $state("default");
  export function change(next) { availability = next; }
</script>

<form>
  <fieldset>
    <InputText state={availability} name="text" validation="error" value="hello" />
    <Select state={availability} name="choice" validation="warning" value="a" hasClearButton>
      <Option value="a" labelText="Apple" />
      <Option value="b" labelText="Berry" />
    </Select>
  </fieldset>
</form>
