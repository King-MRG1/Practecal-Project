export function formDataToObject(formData) {
  const result = {};
  for (const [key, value] of formData.entries()) {
    if (Object.hasOwn(result, key)) {
      result[key] = Array.isArray(result[key]) ? [...result[key], value] : [result[key], value];
    } else {
      result[key] = value;
    }
  }
  return result;
}

export function readForm(form) {
  const data = formDataToObject(new FormData(form));
  const groups = new Map();
  for (const input of form.querySelectorAll('input[type="checkbox"][name]')) {
    if (!groups.has(input.name)) groups.set(input.name, []);
    groups.get(input.name).push(input);
  }
  for (const [name, inputs] of groups) {
    if (inputs.length === 1) data[name] = inputs[0].checked;
    else data[name] = inputs.filter((input) => input.checked).map((input) => input.value);
  }
  return data;
}
