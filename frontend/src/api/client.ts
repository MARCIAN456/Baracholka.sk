// Jednoduchý HTTP klient nad fetch: pridáva JWT token, posiela JSON/form dáta
// a chyby z FastAPI prevádza na ApiError so slovenskou správou.

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api/v1').replace(/\/$/, '')

const TOKEN_KEY = 'baracholka_token'

export const tokenStorage = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  status: number
  fieldErrors: Record<string, string>

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

// Volá sa pri 401 na požiadavke s tokenom (napr. vypršaný JWT) – AuthContext odhlási používateľa.
let unauthorizedHandler: (() => void) | null = null
export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

// Preklad známych správ backendu do slovenčiny.
const MESSAGES: Record<string, string> = {
  'Incorrect email or password': 'Nesprávny e-mail alebo heslo.',
  'User with this email exists': 'Používateľ s týmto e-mailom už existuje.',
  'Please add your IBAN first': 'Pred pridaním inzerátu si v profile nastav IBAN.',
  'Item not found': 'Inzerát sa nenašiel.',
  'Not found item': 'Inzerát sa nenašiel.',
  'Item is sold': 'Tento inzerát je už predaný.',
  'You cant buy your own item': 'Vlastný inzerát si nemôžeš kúpiť.',
  'Delivery is already paid': 'Táto objednávka je už zaplatená.',
  'Please fill in delivery info': 'Najprv vyplň údaje o doručení.',
  'You cant pay for product more than one time': 'Tento tovar si už zaplatil.',
  'Payment for this item is already being processed': 'Platba za tento tovar sa práve spracúva.',
  'Payment provider error, please try again': 'Chyba platobnej brány, skús to znova.',
  'Invalid Packeta pickup point': 'Neplatné výdajné miesto Packeta.',
  'Item has payments and cannot be deleted': 'Inzerát má platby, nedá sa zmazať.',
  'Sold item cannot be edited': 'Predaný inzerát sa nedá upraviť.',
  'Item is under moderation': 'Inzerát čaká na schválenie, zatiaľ sa nedá upraviť.',
  'Item under moderation': 'Inzerát ešte nie je schválený, nedá sa kúpiť.',
  'Not enough permission': 'Na túto akciu nemáš oprávnenie.',
  'You have no access': 'Na túto akciu nemáš oprávnenie.',
  'Delivery not found': 'Objednávka sa nenašla.',
}

interface ValidationIssue {
  loc?: (string | number)[]
  msg?: string
}

export function errorFromResponse(status: number, body: unknown): ApiError {
  const detail = (body as { detail?: unknown } | null)?.detail

  if (status === 422 && Array.isArray(detail)) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of detail as ValidationIssue[]) {
      const field = issue.loc?.[issue.loc.length - 1]
      if (field !== undefined && issue.msg) fieldErrors[String(field)] = issue.msg
    }
    return new ApiError(status, 'Skontroluj vyplnené údaje.', fieldErrors)
  }
  if (status === 429) return new ApiError(status, 'Príliš veľa požiadaviek. Skús to o chvíľu.')
  if (typeof detail === 'string') return new ApiError(status, MESSAGES[detail] ?? detail)
  if (status === 401) return new ApiError(status, 'Prihlásenie vypršalo. Prihlás sa znova.')
  if (status >= 500) return new ApiError(status, 'Chyba servera. Skús to neskôr.')
  return new ApiError(status, 'Niečo sa pokazilo.')
}

type QueryValue = string | number | boolean | undefined | null

export function buildQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  json?: unknown
  body?: URLSearchParams | FormData
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {}
  const token = tokenStorage.get()
  if (token) headers.Authorization = `Bearer ${token}`

  let body: BodyInit | undefined = options.body
  if (options.json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.json)
  }

  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, { method: options.method ?? 'GET', headers, body })
  } catch {
    throw new ApiError(0, 'Server nie je dostupný. Beží backend na porte 8000?')
  }

  if (response.status === 204) return undefined as T

  let data: unknown = null
  const text = await response.text()
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    if (response.status === 401 && token) unauthorizedHandler?.()
    throw errorFromResponse(response.status, data)
  }
  return data as T
}
