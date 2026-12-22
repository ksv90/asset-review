type PublicName =
  | { kind: 'folder' | 'file'; name: string }
  | { kind: 'clip' | 'event' | 'skin'; name: string; previewOnly?: boolean };

export type Binding =
  | { kind: 'bone' | 'slot' | 'constraint'; name: string }
  | { kind: 'attachment'; name: string; skin: string; slot: string };

export interface SpineApi {
  names: readonly PublicName[];
  bindings: readonly Binding[];
  declared: readonly Binding[];
}

export type Finding =
  | { check: 'S08'; object: PublicName }
  | { check: 'S09' | 'S10'; object: Binding };

const validName = (name: string): boolean => {
  return name.length > 0 && !name.startsWith('$') && !/\s/u.test(name) && name === name.toLowerCase();
};

const sameBinding = (left: Binding, right: Binding): boolean => {
  if (left.kind !== right.kind || left.name !== right.name) return false;
  if (left.kind !== 'attachment') return true;
  return right.kind === 'attachment' && left.skin === right.skin && left.slot === right.slot;
};

export const reviewPublicApi = (api: SpineApi): Finding[] => {
  const findings: Finding[] = [];

  for (const object of api.names) {
    if ('previewOnly' in object && object.previewOnly) continue;
    if (!validName(object.name)) findings.push({ check: 'S08', object });
  }

  for (const object of api.bindings) {
    const marked = object.name.startsWith('$');
    if (!marked && !api.declared.some(item => sameBinding(item, object))) continue;
    if (!marked || !validName(object.name.slice(1))) findings.push({ check: 'S09', object });
  }

  for (const object of api.declared) {
    if (!api.bindings.some(item => sameBinding(item, object))) findings.push({ check: 'S10', object });
  }
  return findings;
};
