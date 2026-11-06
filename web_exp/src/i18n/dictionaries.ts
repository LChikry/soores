import "server-only";

import { notFound } from "next/navigation"
import { lang } from "next/root-params"
import { hasLocale, type Locale } from '@/i18n/locale-config'
import type en from "@/i18n/messages/en.json"

export type Messages = typeof en

export async function getLocale(): Promise<Locale> {
	const locale = await lang();
	if (!hasLocale(locale)) notFound()
	return locale
}

export async function getDictionary(): Promise<Messages> {
	const locale = await getLocale();
	const messages = await import(`@/i18n/messages/${locale}.json`)
	return messages.default;
}