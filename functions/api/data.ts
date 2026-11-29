import { jsonResponse } from '../lib/http'
import type {
  Env,
  LeaderboardRow,
  MatchRow,
  PartnershipRow,
  ParticipantRow,
} from '../types'

interface MatchCountRow {
  games: number
  players: number
  month_games: number
}

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const [
      leaderboardResult,
      partnershipResult,
      matchResult,
      participantResult,
      countResult,
    ] =
      await Promise.all([
        env.DB.prepare(`
          SELECT
            p.player_key,
            p.name,
            p.avatar_id,
            p.avatar_url,
            COUNT(*) AS games,
            SUM(CASE
              WHEN (mp.team = 'A' AND m.team_a_levels > m.team_b_levels)
                OR (mp.team = 'B' AND m.team_b_levels > m.team_a_levels)
              THEN 1 ELSE 0
            END) AS wins,
            SUM(CASE WHEN m.team_a_levels = m.team_b_levels THEN 1 ELSE 0 END) AS draws,
            SUM(CASE
              WHEN (mp.team = 'A' AND m.team_a_levels < m.team_b_levels)
                OR (mp.team = 'B' AND m.team_b_levels < m.team_a_levels)
              THEN 1 ELSE 0
            END) AS losses,
            SUM(CASE
              WHEN mp.team = 'A' AND m.team_a_levels > m.team_b_levels
                THEN m.team_a_levels
              WHEN mp.team = 'B' AND m.team_b_levels > m.team_a_levels
                THEN m.team_b_levels
              WHEN m.team_a_levels = m.team_b_levels THEN 0
              WHEN m.is_shutout = 1 OR m.is_comeback = 1 THEN -2
              ELSE -1
            END) AS total_points,
            SUM(CASE
              WHEN m.is_shutout = 1 AND (
                (mp.team = 'A' AND m.team_a_levels > m.team_b_levels)
                OR (mp.team = 'B' AND m.team_b_levels > m.team_a_levels)
              )
              THEN 1 ELSE 0
            END) AS shutout_wins,
            SUM(CASE
              WHEN m.is_shutout = 1 AND (
                (mp.team = 'A' AND m.team_a_levels < m.team_b_levels)
                OR (mp.team = 'B' AND m.team_b_levels < m.team_a_levels)
              )
              THEN 1 ELSE 0
            END) AS shutout_losses,
            SUM(CASE
              WHEN m.is_comeback = 1 AND (
                (mp.team = 'A' AND m.team_a_levels > m.team_b_levels)
                OR (mp.team = 'B' AND m.team_b_levels > m.team_a_levels)
              )
              THEN 1 ELSE 0
            END) AS comeback_wins,
            SUM(CASE
              WHEN m.is_comeback = 1 AND (
                (mp.team = 'A' AND m.team_a_levels < m.team_b_levels)
                OR (mp.team = 'B' AND m.team_b_levels < m.team_a_levels)
              )
              THEN 1 ELSE 0
            END) AS comeback_losses
          FROM match_players mp
          JOIN players p ON p.player_key = mp.player_key
          JOIN matches m ON m.id = mp.match_id
          GROUP BY p.player_key
        `).all<LeaderboardRow>(),
        env.DB.prepare(`
          SELECT
            p1.player_key AS player_one_key,
            p1.name AS player_one,
            p2.player_key AS player_two_key,
            p2.name AS player_two,
            COUNT(*) AS games,
            SUM(CASE
              WHEN (mp1.team = 'A' AND m.team_a_levels > m.team_b_levels)
                OR (mp1.team = 'B' AND m.team_b_levels > m.team_a_levels)
              THEN 1 ELSE 0
            END) AS wins,
            SUM(CASE WHEN m.team_a_levels = m.team_b_levels THEN 1 ELSE 0 END) AS draws,
            SUM(CASE
              WHEN (mp1.team = 'A' AND m.team_a_levels < m.team_b_levels)
                OR (mp1.team = 'B' AND m.team_b_levels < m.team_a_levels)
              THEN 1 ELSE 0
            END) AS losses,
            SUM(CASE
              WHEN mp1.team = 'A' AND m.team_a_levels > m.team_b_levels
                THEN m.team_a_levels
              WHEN mp1.team = 'B' AND m.team_b_levels > m.team_a_levels
                THEN m.team_b_levels
              WHEN m.team_a_levels = m.team_b_levels THEN 0
              WHEN m.is_shutout = 1 OR m.is_comeback = 1 THEN -2
              ELSE -1
            END) AS total_points
          FROM match_players mp1
          JOIN match_players mp2
            ON mp1.match_id = mp2.match_id
            AND mp1.team = mp2.team
            AND mp1.player_key < mp2.player_key
          JOIN players p1 ON p1.player_key = mp1.player_key
          JOIN players p2 ON p2.player_key = mp2.player_key
          JOIN matches m ON m.id = mp1.match_id
          GROUP BY p1.player_key, p2.player_key
        `).all<PartnershipRow>(),
        env.DB.prepare(`
          SELECT
            id, played_at, team_a_levels, team_b_levels,
            is_shutout, is_comeback, created_at
          FROM matches
          ORDER BY played_at DESC, created_at DESC
          LIMIT 50
        `).all<MatchRow>(),
        env.DB.prepare(`
          SELECT mp.match_id, mp.team, p.name
          FROM match_players mp
          JOIN players p ON p.player_key = mp.player_key
          WHERE mp.match_id IN (
            SELECT id FROM matches
            ORDER BY played_at DESC, created_at DESC
            LIMIT 50
          )
          ORDER BY p.name COLLATE NOCASE
        `).all<ParticipantRow>(),
        env.DB.prepare(`
          SELECT
            COUNT(*) AS games,
            (SELECT COUNT(*) FROM players) AS players,
            COALESCE(SUM(
              CASE
                WHEN strftime('%Y-%m', played_at) = strftime('%Y-%m', 'now')
                THEN 1 ELSE 0
              END
            ), 0) AS month_games
          FROM matches
        `).first<MatchCountRow>(),
      ])

    const partnerStats = new Map<
      string,
      Array<{
        name: string
        games: number
        wins: number
        totalPoints: number
        winRate: number
      }>
    >()
    for (const pair of partnershipResult.results ?? []) {
      const decisiveGames = pair.games - pair.draws
      const winRate = decisiveGames > 0 ? (pair.wins / decisiveGames) * 100 : 0
      const firstPlayerPairs = partnerStats.get(pair.player_one_key) ?? []
      firstPlayerPairs.push({
        name: pair.player_two,
        games: pair.games,
        wins: pair.wins,
        totalPoints: pair.total_points,
        winRate,
      })
      partnerStats.set(pair.player_one_key, firstPlayerPairs)

      const secondPlayerPairs = partnerStats.get(pair.player_two_key) ?? []
      secondPlayerPairs.push({
        name: pair.player_one,
        games: pair.games,
        wins: pair.wins,
        totalPoints: pair.total_points,
        winRate,
      })
      partnerStats.set(pair.player_two_key, secondPlayerPairs)
    }

    const leaderboard = (leaderboardResult.results ?? [])
      .map((row) => {
        const decisiveGames = row.games - row.draws
        const partners = (partnerStats.get(row.player_key) ?? []).sort(
          (left, right) =>
            right.games - left.games ||
            right.totalPoints - left.totalPoints ||
            left.name.localeCompare(right.name, 'zh-CN'),
        )
        const eligiblePartners = [...partners]
          .filter((partner) => partner.games >= 3)
          .sort(
            (left, right) =>
              right.winRate - left.winRate ||
              right.games - left.games ||
              left.name.localeCompare(right.name, 'zh-CN'),
          )
        return {
          playerKey: row.player_key,
          name: row.name,
          avatarId: row.avatar_id,
          avatarUrl: row.avatar_url,
          games: row.games,
          wins: row.wins,
          draws: row.draws,
          losses: row.losses,
          totalPoints: row.total_points,
          shutoutWins: row.shutout_wins,
          shutoutLosses: row.shutout_losses,
          comebackWins: row.comeback_wins,
          comebackLosses: row.comeback_losses,
          winRate: decisiveGames > 0 ? (row.wins / decisiveGames) * 100 : 0,
          partners,
          bestPartner: eligiblePartners.length > 1 ? eligiblePartners[0] : null,
          worstPartner:
            eligiblePartners.length > 1
              ? eligiblePartners[eligiblePartners.length - 1]
              : null,
        }
      })
      .sort(
        (left, right) =>
          right.winRate - left.winRate ||
          right.wins - left.wins ||
          right.games - left.games,
      )

    const participantsByMatch = new Map<string, { A: string[]; B: string[] }>()
    for (const participant of participantResult.results ?? []) {
      const teams = participantsByMatch.get(participant.match_id) ?? { A: [], B: [] }
      teams[participant.team].push(participant.name)
      participantsByMatch.set(participant.match_id, teams)
    }

    const matches = (matchResult.results ?? []).map((match) => {
      const teams = participantsByMatch.get(match.id) ?? { A: [], B: [] }
      return {
        id: match.id,
        playedAt: match.played_at,
        teamA: teams.A,
        teamB: teams.B,
        teamAScore:
          match.team_a_levels > match.team_b_levels
            ? match.team_a_levels
            : match.team_a_levels < match.team_b_levels
              ? match.is_shutout === 1 || match.is_comeback === 1 ? -2 : -1
              : 0,
        teamBScore:
          match.team_b_levels > match.team_a_levels
            ? match.team_b_levels
            : match.team_b_levels < match.team_a_levels
              ? match.is_shutout === 1 || match.is_comeback === 1 ? -2 : -1
              : 0,
        isShutout: match.is_shutout === 1,
        isComeback: match.is_comeback === 1,
      }
    })

    return jsonResponse({
      leaderboard,
      matches,
      stats: {
        games: countResult?.games ?? 0,
        players: countResult?.players ?? 0,
        monthGames: countResult?.month_games ?? 0,
      },
    })
  } catch (error) {
    console.error('Failed to load the shared Guandan scoreboard', error)
    return jsonResponse({ error: '暂时无法读取记分数据，请稍后重试。' }, 500)
  }
}
