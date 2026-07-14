const VARIABLE_PATTERN = /{{\s*([a-zA-Z0-9_]+)\s*}}/g;

export function extractTemplateVariables(template: string): string[] {
  const matches = template.matchAll(VARIABLE_PATTERN);
  return [...new Set([...matches].map((match) => match[1]))];
}

export function validateTemplateVariables(
  template: string,
  variables: string[],
): { missingFromDeclared: string[]; missingFromTemplate: string[] } {
  const extracted = extractTemplateVariables(template);
  const declaredSet = new Set(variables);
  const extractedSet = new Set(extracted);

  return {
    missingFromDeclared: extracted.filter((variable) => !declaredSet.has(variable)),
    missingFromTemplate: variables.filter((variable) => !extractedSet.has(variable)),
  };
}

export function renderTemplate(
  template: string,
  data: Record<string, unknown>,
): string {
  return template.replace(VARIABLE_PATTERN, (_, variableName: string) => {
    const value = data[variableName];
    return value === undefined || value === null ? '' : String(value);
  });
}
