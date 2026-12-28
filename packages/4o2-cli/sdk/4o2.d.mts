// 4O2 text and byte client. Requires Fetch, Web Streams and Web Crypto.
export type Tier = 512 | 1024 | 2048 | 4096 | 5120
export type Mode = "" | "restricted" | "online" | "hold"
export type Style = "" | "steady" | "creative"

export interface Options {
  /** Canonical HTTPS or loopback origin, without a trailing slash. */
  base?: string
  token?: string
  signal?: AbortSignal
  op?: string
  channel?: string
  credit?: number
  type?: string
  /** Encoded wire value. For ask(), pass mode and style separately. */
  mode?: Mode | `${Mode}/${Exclude<Style, "">}`
}

/** A custom sender must enforce the destination, mode and HTTP success. */
export type Send = (name: string, body: NonNullable<RequestInit["body"]>, options?: Options) => Promise<Response>
export interface Reply {
  outputText: string
  /** Null when the transport did not return an operation ID. */
  op: string | null
}
export interface AskConfig extends Options {
  name?: string
  send?: Send
  /** Partial text for preview only. Wait for the promise before using the result. */
  onText?: (piece: string) => void
  /** Only anonymous shared text accepts a third tuple element. */
  tier?: Tier
  mode?: Mode
  style?: Style
  /** In-flight calls only. Keep one Map per user and permission scope. */
  cache?: false | Map<string, Promise<Reply>>
}
/** The default transport attaches status on HTTP failure and op when available. */
export interface RequestError extends Error {
  status?: number
  op?: string
}
export function ask(task: string, input: string, config?: AskConfig): Promise<Reply>
export namespace ask {
  /** Reference values. Omitting tier keeps the two-element request. */
  const defaults: { readonly tier: 2048, readonly mode: "", readonly style: "", readonly cache: false }
}

export interface Receipt {
  op: string
  state: "live" | "done" | "cancel" | "error" | "expired"
  deadline: number
  cost: number
  hold: number
  retired: number
}
export interface Funding {
  channel: string
  amount: number
  ends: number
}
export interface Balance {
  budget: number
  held: number
  spent: number
  closed: 0 | 1
  ends: number
}
export function operation(): string
export const invoke: Send
export function receipt(name: string, op: string, options?: Options): Promise<Receipt>
export function fund(name: string, credit: number, options?: Options): Promise<Funding>
export function balance(name: string, channel: string, options?: Options): Promise<Balance>
export function close(name: string, channel: string, options?: Options): Promise<Balance>
