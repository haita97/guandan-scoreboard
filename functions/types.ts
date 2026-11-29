export interface Env {
  DB: D1Database
}

export interface LeaderboardRow {
  player_key: string
  name: string
  avatar_id: string
  avatar_url: string | null
  games: number
  wins: number
  draws: number
  losses: number
  total_points: number
  shutout_wins: number
  shutout_losses: number
  comeback_wins: number
  comeback_losses: number
}

export interface PartnershipRow {
  player_one_key: string
  player_one: string
  player_two_key: string
  player_two: string
  games: number
  wins: number
  draws: number
  losses: number
  total_points: number
}

export interface MatchRow {
  id: string
  played_at: string
  team_a_levels: number
  team_b_levels: number
  is_shutout: number
  is_comeback: number
  created_at: string
}

export interface ParticipantRow {
  match_id: string
  team: 'A' | 'B'
  name: string
}
