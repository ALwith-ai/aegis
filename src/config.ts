import { mkdir, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { dirname, join, resolve } from "node:path"

import type { Language } from "./i18n"
export type Config = {
  autoUpdate: boolean
  releaseRepo: string
  language?: Language
  baseUrl: string
  model: string
  gatewayUrl?: string
  promptFile?: string
  updateUrl?: string
}
export const configPath = process.env.AEGIS_CONFIG || join(homedir(), ".config", "aegis", "config.json")
export function httpsUrl(value: string) {
  const url = new URL(value)
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("HTTPS URL required")
  return url.toString()
}
export async function readConfig(path = configPath): Promise<Config> {
  const file = Bun.file(path)
  const parsed: unknown = (await file.exists()) ? await file.json() : {}
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid configuration")
  const raw = parsed as Record<string, unknown>
  for (const key of ["baseUrl", "model", "gatewayUrl", "promptFile", "updateUrl"]) {
    const value = raw[key]
    if (value !== undefined && (typeof value !== "string" || !value.trim())) throw new Error(`Invalid ${key}`)
  }
  const { language } = raw
  if (language !== undefined && !(typeof language === "string" && ["zh", "en", "id"].includes(language)))
    throw new Error("Invalid language")
  const config: Config = {
    baseUrl: "https://api.deepseek.com/anthropic",
    model: "deepseek-flash",
    releaseRepo: "alwith-ai/aegis",
    autoUpdate: true,
    ...raw
  }
  if (typeof config.autoUpdate !== "boolean") throw new Error("Invalid autoUpdate")
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(config.releaseRepo)) throw new Error("Invalid releaseRepo")
  config.baseUrl = httpsUrl(config.baseUrl)
  if (config.gatewayUrl) config.gatewayUrl = httpsUrl(config.gatewayUrl)
  if (config.updateUrl) config.updateUrl = httpsUrl(config.updateUrl)
  if (config.promptFile) config.promptFile = resolve(dirname(path), config.promptFile)
  return config
}
/** Remembers the language chosen in the menu, merging into the existing configuration file. */
export async function writeLanguage(lang: Language, path = configPath) {
  const file = Bun.file(path)
  const parsed: unknown = (await file.exists()) ? await file.json() : {}
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid configuration")
  const raw = parsed as Record<string, unknown>
  if (raw.language === lang) return
  await mkdir(dirname(path), { recursive: true, mode: 0o700 })
  await writeFile(path, JSON.stringify({ ...raw, language: lang }, null, 2) + "\n", { mode: 0o600 })
}
