/**
 * Outcome of one check. Missing evidence and an inapplicable rule have distinct states.
 *
 * Результат одной проверки. Нехватка данных и неприменимость правила отмечаются разными
 * статусами.
 */
export type Status = 'pass' | 'mismatch' | 'unverified' | 'not_applicable';

/**
 * One observation in the detailed report. A check may produce several rows for the same file.
 *
 * Одно наблюдение в полном отчёте. Проверка может дать несколько записей для одного файла.
 */
export interface Result {
  /**
   * Rule identifier in the S, R or D group.
   *
   * Код правила из группы S, R или D.
   */
  check: string;
  /**
   * Relative path, logical asset key or a dot for the whole delivery.
   *
   * Относительный путь, ключ ассета или точка для всей поставки.
   */
  file: string;
  /**
   * Outcome for this observation only.
   *
   * Статус данного наблюдения.
   */
  status: Status;
  /**
   * Diagnostic text, which may contain serialized observations.
   *
   * Диагностический текст, который может содержать сериализованные данные.
   */
  detail: string;
}

/**
 * Extracts a diagnostic from a caught error or another thrown value.
 *
 * Извлекает диагностическое сообщение из ошибки или другого выброшенного значения.
 */
export const message = (error: unknown) => error instanceof Error ? error.message : String(error);

/**
 * Creates a recorder that appends observations for one file or logical key to the supplied array.
 *
 * Создаёт функцию, которая добавляет в переданный массив результаты для одного файла или ключа.
 */
export const scoped = (results: Result[], file: string) => {
  return (check: string, status: Status, detail: string) => {
    results.push({ check, file, status, detail });
  };
};
