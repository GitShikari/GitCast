import { DurableObject } from 'cloudflare:workers'

export class Stream extends DurableObject {
  async update(manifest) {
    await this.ctx.storage.put('latest', manifest)
  }

  async latest() {
    return this.ctx.storage.get('latest')
  }
}

const headers = {
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'Content-Type': 'application/vnd.apple.mpegurl'
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname
    const stream = env.STREAM.getByName('live')
    if (path === '/live.m3u8' && ['GET', 'HEAD'].includes(request.method)) {
      const body = await stream.latest()
      return new Response(request.method === 'HEAD' ? null : body ?? null,
        { status: body ? 200 : 404, headers })
    }
    if (path !== '/publish' || request.method !== 'POST') {
      return new Response(null, { status: 404 })
    }
    if (!env.GITCAST_TOKEN || request.headers.get('Authorization') !== 'Bearer ' + env.GITCAST_TOKEN) {
      return new Response(null, { status: 401 })
    }
    const { sha, playlist } = await request.json().catch(() => null) ?? {}
    const invalid = () => new Response(null, { status: 400 })
    if (typeof sha !== 'string' || !/^[a-f0-9]{40}$/.test(sha) ||
        typeof playlist !== 'string' || playlist.length > 32768 ||
        !playlist.startsWith('#EXTM3U\n')) return invalid()

    const lines = playlist.split('\n')
    const segment = /^[a-f0-9]{12}-[0-9]+\.ts$/
    if (!lines.some(line => segment.test(line))) return invalid()
    const prefix = 'https://raw.githubusercontent.com/' + env.REPO + '/' + sha + '/'
    for (const [i, line] of lines.entries()) {
      if (segment.test(line)) lines[i] = prefix + line
      else if (line && (!line.startsWith('#EXT') || /URI\s*=/i.test(line))) return invalid()
    }
    await stream.update(lines.join('\n'))
    return new Response(null, { status: 204 })
  }
}
