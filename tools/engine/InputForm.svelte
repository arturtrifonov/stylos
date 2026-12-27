<script>
  import Button from "../../packages/ui/src/components/button/Button.svelte";
  import ButtonIcon from "../../packages/ui/src/components/button-icon/ButtonIcon.svelte";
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
    <Button labelText="Reset" type="reset" />
    <ButtonIcon accessibleName="Add item" type="submit" name="action" value="add" descriptionIds="hint">
      {#snippet icon()}<svg aria-hidden="true"></svg>{/snippet}
    </ButtonIcon>
    <span id="hint">Adds one item</span>
  </fieldset>
</form>
