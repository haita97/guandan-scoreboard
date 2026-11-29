import { AVATARS } from '../../src/shared/avatars'
import { allowMatchWrite } from '../lib/rate-limit'
import { jsonResponse } from '../lib/http'
import { validateNewMatch } from '../lib/validation'
import type { Env } from '../types'

const MAX_BODY_BYTES = 8 * 1024

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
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

  const validation = validateNewMatch(body)
  if ('error' in validation) {
    return jsonResponse({ error: validation.error }, 400)
  }

  try {
    const allowed = await allowMatchWrite(env.DB, request)
    if (!allowed) {
      return jsonResponse(
        { error: '提交过于频繁，请稍等一分钟再试。' },
        429,
      )
    }

    const { input } = validation
    const matchId = crypto.randomUUID()
    const participants = [
      ...input.teamA.map((name) => ({ name, team: 'A' as const })),
      ...input.teamB.map((name) => ({ name, team: 'B' as const })),
    ]
    const winningScore = input.isShutout || input.isComeback ? 2 : 1
    const teamAScore = input.losingTeam === 'A' ? 0 : winningScore
    const teamBScore = input.losingTeam === 'B' ? 0 : winningScore

    const statements: D1PreparedStatement[] = [
      env.DB.prepare(`
        INSERT INTO matches (
          id, played_at, team_a_levels, team_b_levels, is_shutout, is_comeback
        )
        VALUES (?, ?, ?, ?, ?, ?)
      `).bind(
        matchId,
        input.playedAt,
        teamAScore,
        teamBScore,
        input.isShutout ? 1 : 0,
        input.isComeback ? 1 : 0,
      ),
      ...participants.map(({ name }) => {
        const playerKey = name.toLowerCase()
        const avatarIndex =
          Array.from(playerKey).reduce((sum, character) => sum + character.charCodeAt(0), 0) %
          AVATARS.length
        return env.DB.prepare(`
          INSERT OR IGNORE INTO players (player_key, name, avatar_id)
          VALUES (?, ?, ?)
        `).bind(playerKey, name, AVATARS[avatarIndex].id)
      }),
      ...participants.map(({ name, team }) =>
        env.DB.prepare(`
          INSERT INTO match_players (match_id, player_key, team)
          VALUES (?, ?, ?)
        `).bind(matchId, name.toLowerCase(), team),
      ),
    ]

    await env.DB.batch(statements)
    return jsonResponse({ id: matchId }, 201)
  } catch (error) {
    console.error('Failed to save a Guandan match', error)
    return jsonResponse({ error: '暂时无法保存对局，请稍后重试。' }, 500)
  }
}
