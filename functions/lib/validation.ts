export interface NewMatchInput {
  playedAt: string
  teamA: string[]
  teamB: string[]
  losingTeam: 'A' | 'B'
  isShutout: boolean
  isComeback: boolean
}

type ValidationResult =
  | { input: NewMatchInput }
  | { error: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizePlayerName(name: string): string {
  return name.trim().normalize('NFC')
}

function containsControlCharacters(value: string): boolean {
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0
    if (code <= 31 || code === 127) {
      return true
    }
  }
  return false
}

function parseTeam(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length !== 2) {
    return null
  }

  const names: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') {
      return null
    }
    const name = normalizePlayerName(item)
    if (
      name.length === 0 ||
      name.length > 32 ||
      containsControlCharacters(name)
    ) {
      return null
    }
    names.push(name)
  }

  return names
}

function isValidDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.toISOString().slice(0, 10) === value
}

export function validateNewMatch(value: unknown): ValidationResult {
  if (!isRecord(value)) {
    return { error: '提交的数据格式不正确。' }
  }

  const teamA = parseTeam(value.teamA)
  const teamB = parseTeam(value.teamB)
  if (!teamA || !teamB) {
    return { error: '两队都需要填写两位成员，姓名不能超过 32 个字符。' }
  }

  const playerKeys = [...teamA, ...teamB].map((name) => name.toLowerCase())
  if (new Set(playerKeys).size !== 4) {
    return { error: '同一场对局中，四位成员不能重复。' }
  }

  if (!isValidDate(value.playedAt)) {
    return { error: '请选择有效的对局日期。' }
  }

  if (value.losingTeam !== 'A' && value.losingTeam !== 'B') {
    return { error: '请选择本局输队。' }
  }

  if (typeof value.isShutout !== 'boolean' || typeof value.isComeback !== 'boolean') {
    return { error: '特殊计分选项无效。' }
  }

  if (value.isShutout && value.isComeback) {
    return { error: '光头与绝地反击不能同时选择。' }
  }

  return {
    input: {
      playedAt: value.playedAt,
      teamA,
      teamB,
      losingTeam: value.losingTeam,
      isShutout: value.isShutout,
      isComeback: value.isComeback,
    },
  }
}
