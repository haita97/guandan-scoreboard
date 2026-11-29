import { allowMatchWrite } from '../../lib/rate-limit'
import { jsonResponse } from '../../lib/http'
import type { Env } from '../../types'

const MATCH_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const onRequestDelete: PagesFunction<Env> = async ({
  params,
  request,
  env,
}) => {
  const matchId = params.id
  if (typeof matchId !== 'string' || !MATCH_ID_PATTERN.test(matchId)) {
    return jsonResponse({ error: '对局编号无效。' }, 400)
  }

  try {
    const allowed = await allowMatchWrite(env.DB, request)
    if (!allowed) {
      return jsonResponse(
        { error: '操作过于频繁，请稍等一分钟再试。' },
        429,
      )
    }

    const results = await env.DB.batch([
      env.DB.prepare('DELETE FROM matches WHERE id = ?').bind(matchId),
      env.DB.prepare(`
        DELETE FROM players
        WHERE NOT EXISTS (
          SELECT 1
          FROM match_players
          WHERE match_players.player_key = players.player_key
        )
      `),
    ])
    if ((results[0]?.meta.changes ?? 0) === 0) {
      return jsonResponse({ error: '找不到这条对局记录。' }, 404)
    }

    return jsonResponse({ id: matchId })
  } catch (error) {
    console.error('Failed to delete a Guandan match', error)
    return jsonResponse({ error: '暂时无法删除对局，请稍后重试。' }, 500)
  }
}
