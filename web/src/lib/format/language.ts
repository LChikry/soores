/**
 * A language's name in the interface language, starting with a capital: French and Arabic write them in lowercase
 * ("anglais"), which looks wrong as a value on its own.
 */
export function languageNamer(locale: string): (code: string) => string {
  const names = new Intl.DisplayNames([locale], { type: 'language' });
  return (code) => {
    const name = names.of(code) ?? code;
    return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
  };
}
