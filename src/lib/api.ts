import { useCallback, useEffect, useRef, useState } from 'react'

export class ApiError extends Error {
  status: number
  data: Record<string, unknown>
  constructor(status: number, message: string, data: Record<string, unknown>) {
    super(message)
    this.status = status
    this.data = data
  }
}

export async function api<T>(path: string, init?: { method?: string; body?: unknown; signal?: AbortSignal }): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method: init?.method ?? (init?.body ? 'POST' : 'GET'),
      headers: init?.body ? { 'content-type': 'application/json' } : undefined,
      body: init?.body ? JSON.stringify(init.body) : undefined,
      credentials: 'include',
      signal: init?.signal,
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError(0, '连不上服务器，检查一下网络或内网 VPN', {})
  }
  const data = await res.json().catch(() => ({}))
  if (res.status === 401 && data.loginUrl) window.location.href = String(data.loginUrl)
  if (!res.ok) throw new ApiError(res.status, String(data.error ?? `请求失败（${res.status}）`), data)
  return data as T
}

export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(Boolean(path))
  const seq = useRef(0)

  const load = useCallback(async () => {
    if (!path) return
    const id = ++seq.current
    setLoading(true)
    try {
      const d = await api<T>(path)
      if (id === seq.current) { setData(d); setError(null) }
    } catch (e) {
      if (id === seq.current) setError((e as Error).message)
    } finally {
      if (id === seq.current) setLoading(false)
    }
  }, [path])

  useEffect(() => { void load() }, [load])
  return { data, error, loading, reload: load, setData }
}

export async function* sse(path: string, body: unknown, signal: AbortSignal) {
  const res = await fetch(`/api${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal, credentials: 'include',
  })
  if (!res.ok || !res.body) {
    const d = await res.json().catch(() => ({}))
    throw new Error(String(d.error ?? `请求失败（${res.status}）`))
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) return
    buf += value
    const chunks = buf.split('\n\n')
    buf = chunks.pop() ?? ''
    for (const chunk of chunks) {
      const event = chunk.match(/^event: (.*)$/m)?.[1] ?? 'message'
      const data = chunk.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n')
      yield { event, data: data ? JSON.parse(data) : null }
    }
  }
}

export async function uploadCover(placeId: number, file: File) {
  const res = await fetch(`/api/places/${placeId}/cover`, { method: 'POST', body: file, headers: { 'content-type': file.type }, credentials: 'include' })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error ?? `上传失败（${res.status}）`)
  return data.cover as string
}
