const rtlLocales = ["ar"] as const;
export const locales = ["en", "fr", ...rtlLocales] as const;

export type Locale  = (typeof locales)[number]
export const defaultLocal: Locale = "en";


export function hasLocale(value: string): value is Locale {
	return (locales as readonly string[]).includes(value)
}

export function getLocaleDir(value: Locale): "ltr" | "rtl" {
	return (rtlLocales as readonly string[]).includes(value) ? "rtl" : "ltr"
}