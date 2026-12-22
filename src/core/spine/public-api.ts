/**
 * A path component or Spine name subject to S08. Only clips, events and skins allow preview
 * exceptions.
 *
 * Часть пути или имя Spine для S08. Исключения предпросмотра применимы только к клипам, событиям
 * и скинам.
 */
type PublicName =
  | { kind: 'folder' | 'file'; name: string }
  | { kind: 'clip' | 'event' | 'skin'; name: string; previewOnly?: boolean };

/**
 * An object the game can address by name. Attachment lookup also depends on skin and slot.
 *
 * Объект, доступный игре по имени. Поиск вложения также зависит от скина и слота.
 */
export type Binding =
  | { kind: 'bone' | 'slot' | 'constraint'; name: string }
  | { kind: 'attachment'; name: string; skin: string; slot: string };

/**
 * Observed names and objects alongside the declarations that define expected integration points.
 *
 * Имена и объекты из экспорта вместе с описанием ожидаемых точек привязки.
 */
export interface SpineApi {
  /**
   * Names checked by S08, including explicit preview exceptions.
   *
   * Имена для S08 с явными исключениями предпросмотра.
   */
  names: readonly PublicName[];
  /**
   * Observed objects, including internal ones.
   *
   * Объекты экспорта, включая внутренние.
   */
  bindings: readonly Binding[];
  /**
   * Required objects supplied by the caller.
   *
   * Обязательные объекты по данным вызывающего кода.
   */
  declared: readonly Binding[];
}

/**
 * One public API violation with the original object retained for diagnosis.
 *
 * Одно нарушение публичного API с исходным объектом для диагностики.
 */
export type Finding =
  | { check: 'S08'; object: PublicName }
  | { check: 'S09' | 'S10'; object: Binding };

/**
 * Checks the part after any required marker for lowercase spelling, whitespace and an extra
 * dollar sign at the start.
 *
 * Проверяет часть имени после обязательного маркера на регистр, пробелы и лишний знак доллара в
 * начале.
 */
const validName = (name: string): boolean => {
  return name.length > 0 && !name.startsWith('$') && !/\s/u.test(name) && name === name.toLowerCase();
};

/**
 * Matches kind and exact name, then checks skin and slot for attachments.
 *
 * Сравнивает тип и точное имя, а для вложений также скин и слот.
 */
const sameBinding = (left: Binding, right: Binding): boolean => {
  if (left.kind !== right.kind || left.name !== right.name) return false;
  if (left.kind !== 'attachment') return true;
  return right.kind === 'attachment' && left.skin === right.skin && left.slot === right.slot;
};

/**
 * Returns S08–S10 violations without renaming or normalizing input. Only marked or explicitly
 * declared bindings are subject to S09.
 *
 * Возвращает нарушения S08–S10, сохраняя исходное написание имён. S09 применяется к помеченным и
 * явно заявленным точкам привязки.
 */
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
