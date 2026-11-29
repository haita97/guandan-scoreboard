import { isAvatarId } from '../../src/shared/avatars'
import { allowMatchWrite } from '../lib/rate-limit'
import { jsonResponse } from '../lib/http'
import type { Env } from '../types'

const MAX_BODY_BYTES = 300 * 1024
const MAX_AVATAR_URL_LENGTH = 220 * 1024

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isValidPlayerKey(value: unknown): value is string {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > 32 ||
    value !== value.trim().normalize('NFC').toLowerCase()
  ) {
    return false
  }

  for (const character of value) {
    const code = character.codePointAt(0) ?? 0
    if (code <= 31 || code === 127) {
      return false
    }
  }

  return true
}

export const onRequestPatch: PagesFunction<Env> = async ({ request, env }) => {
  const contentType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (contentType !== 'application/json') {
    return jsonResponse({ error: '请求格式需为 JSON。' }, 415)
  }

  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > MAX_BODY_BYTES) {
    return jsonResponse({ error: '提交内容过大。' }, 413)
  }

  let body: unknown
  try {
    const text = await request.text()
    if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
      return jsonResponse({ error: '提交内容过大。' }, 413)
    }
    body = JSON.parse(text) as unknown
  } catch {
    return jsonResponse({ error: '提交的数据不是有效 JSON。' }, 400)
  }

  if (
    !isRecord(body) ||
    !isValidPlayerKey(body.playerKey)
  ) {
    return jsonResponse({ error: '玩家无效。' }, 400)
  }

  const isAvatarSelection = isAvatarId(body.avatarId) && body.avatarUrl === null
  const isPhotoUpload =
    typeof body.avatarUrl === 'string' &&
    body.avatarUrl.length <= MAX_AVATAR_URL_LENGTH &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/]*={0,2}$/.test(body.avatarUrl)
  if (!isAvatarSelection && !isPhotoUpload) {
    return jsonResponse({ error: '头像选项无效。' }, 400)
  }

  try {
    if (!(await allowMatchWrite(env.DB, request))) {
      return jsonResponse(
        { error: '提交过于频繁，请稍等一分钟再试。' },
        429,
      )
    }

    const player = await env.DB
      .prepare('SELECT player_key FROM players WHERE player_key = ?')
      .bind(body.playerKey)
      .first<{ player_key: string }>()
    if (!player) {
      return jsonResponse({ error: '找不到这位牌友。' }, 404)
    }

    if (isPhotoUpload) {
      await env.DB
        .prepare('UPDATE players SET avatar_url = ? WHERE player_key = ?')
        .bind(body.avatarUrl, body.playerKey)
        .run()
      return jsonResponse({ avatarUrl: body.avatarUrl })
    }

    await env.DB
      .prepare('UPDATE players SET avatar_id = ?, avatar_url = NULL WHERE player_key = ?')
      .bind(body.avatarId, body.playerKey)
      .run()
    return jsonResponse({ avatarId: body.avatarId, avatarUrl: null })
  } catch (error) {
    console.error('Failed to update a player avatar', error)
    return jsonResponse({ error: '暂时无法更新头像，请稍后重试。' }, 500)
  }
}
