import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AVATARS } from './shared/avatars'
import type { AvatarId } from './shared/avatars'
import './App.css'

interface LeaderboardEntry {
  playerKey: string
  name: string
  avatarId: AvatarId
  avatarUrl: string | null
  games: number
  wins: number
  draws: number
  losses: number
  totalPoints: number
  shutoutWins: number
  shutoutLosses: number
  comebackWins: number
  comebackLosses: number
  winRate: number
  partners: PartnerInsight[]
  bestPartner: PartnerInsight | null
  worstPartner: PartnerInsight | null
}

interface PartnerInsight {
  name: string
  games: number
  wins: number
  totalPoints: number
  winRate: number
}

interface MatchRecord {
  id: string
  playedAt: string
  teamA: string[]
  teamB: string[]
  teamAScore: number
  teamBScore: number
  isShutout: boolean
  isComeback: boolean
}

interface ScoreboardData {
  leaderboard: LeaderboardEntry[]
  matches: MatchRecord[]
  stats: {
    games: number
    players: number
    monthGames: number
  }
}

interface MatchForm {
  playedAt: string
  teamAPlayerOne: string
  teamAPlayerTwo: string
  teamBPlayerOne: string
  teamBPlayerTwo: string
  losingTeam: '' | 'A' | 'B'
  isShutout: boolean
  isComeback: boolean
}

type LeaderboardMode = 'winRate' | 'points'

function today(): string {
  const date = new Date()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function emptyForm(): MatchForm {
  return {
    playedAt: today(),
    teamAPlayerOne: '',
    teamAPlayerTwo: '',
    teamBPlayerOne: '',
    teamBPlayerTwo: '',
    losingTeam: '',
    isShutout: false,
    isComeback: false,
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '发生未知错误，请稍后重试。'
}

function PlayerNamePicker({
  id,
  label,
  placeholder,
  value,
  options,
  onChange,
}: {
  id: string
  label: string
  placeholder: string
  value: string
  options: string[]
  onChange: (value: string) => void
}) {
  const [isOpen, setIsOpen] = useState(false)
  const pickerRef = useRef<HTMLDivElement>(null)
  const optionsId = `${id}-options`
  const query = value.trim().toLocaleLowerCase()
  const filteredOptions = options.filter((option) =>
    option.toLocaleLowerCase().includes(query),
  )

  useEffect(() => {
    if (!isOpen) return

    function closeOnOutsidePointer(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !pickerRef.current?.contains(event.target)
      ) {
        setIsOpen(false)
      }
    }

    document.addEventListener('pointerdown', closeOnOutsidePointer)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer)
  }, [isOpen])

  return (
    <div className="player-name-picker" ref={pickerRef}>
      <label className="visually-hidden" htmlFor={id}>{label}</label>
      <input
        id={id}
        autoComplete="off"
        maxLength={32}
        placeholder={placeholder}
        required
        value={value}
        aria-controls={optionsId}
        aria-expanded={isOpen}
        aria-autocomplete="list"
        onFocus={() => setIsOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setIsOpen(false)
        }}
        onChange={(event) => {
          onChange(event.target.value)
          setIsOpen(true)
        }}
      />
      <button
        className="player-name-picker-toggle"
        type="button"
        aria-label={`显示${label}候选`}
        aria-controls={optionsId}
        aria-expanded={isOpen}
        disabled={options.length === 0}
        onClick={() => setIsOpen((open) => !open)}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="m3.5 6 4.5 4 4.5-4" />
        </svg>
      </button>
      {isOpen && (
        <div className="player-name-options" id={optionsId} role="listbox" aria-label={`${label}候选`}>
          {filteredOptions.length === 0 ? (
            <p role="status">没有匹配的牌友，可直接输入新名字。</p>
          ) : (
            filteredOptions.map((option) => (
              <button
                key={option}
                type="button"
                role="option"
                aria-selected={value === option}
                onClick={() => {
                  onChange(option)
                  setIsOpen(false)
                }}
              >
                {option}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}

async function fetchScoreboard(): Promise<ScoreboardData> {
  const response = await fetch('/api/data')
  if (!response.ok) {
    throw new Error('暂时无法读取记分数据，请稍后重试。')
  }
  return (await response.json()) as ScoreboardData
}

function MatchResult({
  match,
  deleting,
  onDelete,
}: {
  match: MatchRecord
  deleting: boolean
  onDelete: () => void
}) {
  const result =
    match.teamAScore === match.teamBScore
      ? '平局'
      : match.teamAScore > match.teamBScore
        ? '红队胜'
        : '蓝队胜'
  const scoringReason = [
    match.isShutout ? '光头' : '',
    match.isComeback ? '绝地反击' : '',
  ].filter(Boolean).join(' · ')

  return (
    <article className="match-card">
      <div className="match-card-header">
        <div className="match-card-date">{match.playedAt}</div>
        <div className="match-card-actions">
          <span className={`match-result ${result === '平局' ? 'draw-result' : ''}`}>
            {result}
            {scoringReason && <small className="match-rule-badge">{scoringReason}</small>}
          </span>
          <button
            className="match-delete-button"
            type="button"
            disabled={deleting}
            onClick={onDelete}
          >
            {deleting ? '删除中…' : '删除'}
          </button>
        </div>
      </div>
      <div className="match-card-teams">
        <div className="match-team">
          <span className="team-dot red-dot" />
          <span className="team-name">红队</span>
          <span className="team-members">{match.teamA.join('、')}</span>
          <strong>{match.teamAScore} 分</strong>
        </div>
        <div className="match-team">
          <span className="team-dot blue-dot" />
          <span className="team-name">蓝队</span>
          <span className="team-members">{match.teamB.join('、')}</span>
          <strong>{match.teamBScore} 分</strong>
        </div>
      </div>
    </article>
  )
}

function PlayerCard({
  player,
  editing,
  saving,
  message,
  onEdit,
  onAvatarSelect,
  onAvatarUpload,
  onAvatarPreview,
}: {
  player: LeaderboardEntry
  editing: boolean
  saving: boolean
  message: string
  onEdit: () => void
  onAvatarSelect: (avatarId: AvatarId) => void
  onAvatarUpload: (file: File) => void
  onAvatarPreview: (player: LeaderboardEntry) => void
}) {
  const avatar = AVATARS.find((item) => item.id === player.avatarId) ?? AVATARS[0]

  return (
    <article className="player-card">
      <div className="player-card-top">
        <button
          className="player-avatar"
          type="button"
          aria-label={`放大查看${player.name}的头像`}
          onClick={() => onAvatarPreview(player)}
        >
          {player.avatarUrl
            ? <img src={player.avatarUrl} alt="" />
            : <span aria-hidden="true">{avatar.emoji}</span>}
        </button>
        <div className="player-card-identity">
          <strong>{player.name}</strong>
          <span>
            {player.games} 场 · 累计 {player.totalPoints} 分 · 胜率 {player.winRate.toFixed(1)}%
          </span>
        </div>
        <button
          className="avatar-edit-button"
          type="button"
          aria-expanded={editing}
          onClick={onEdit}
        >
          {editing ? '收起' : '换头像'}
        </button>
      </div>

      <div className="partner-insights">
        <div>
          <span className="insight-label">最佳搭档</span>
          <strong>{player.bestPartner?.name ?? '数据积累中'}</strong>
          {player.bestPartner && (
            <small>{player.bestPartner.winRate.toFixed(0)}% · 搭档 {player.bestPartner.games} 局</small>
          )}
        </div>
        <div>
          <span className="insight-label">最损队友</span>
          <strong>{player.worstPartner?.name ?? '数据积累中'}</strong>
          {player.worstPartner && (
            <small>{player.worstPartner.winRate.toFixed(0)}% · 搭档 {player.worstPartner.games} 局</small>
          )}
        </div>
      </div>

      <details className="partner-history">
        <summary>查看搭档战绩（{player.partners.length} 位）</summary>
        {player.partners.length === 0 ? (
          <p className="partner-history-empty">还没有搭档对局记录。</p>
        ) : (
          <ul>
            {player.partners.map((partner) => (
              <li key={partner.name}>
                <strong>{partner.name}</strong>
                <span>
                  共同胜 {partner.wins} 场 · 累计 {partner.totalPoints} 分 · 胜率 {partner.winRate.toFixed(1)}% · 共 {partner.games} 局
                </span>
              </li>
            ))}
          </ul>
        )}
      </details>

      {editing && (
        <div className="avatar-picker" aria-label={`${player.name}可选头像`}>
          {AVATARS.map((option) => (
            <button
              key={option.id}
              className={`avatar-option ${option.id === player.avatarId ? 'selected' : ''}`}
              type="button"
              aria-label={`将${player.name}头像设为${option.label}`}
              title={option.label}
              disabled={saving}
              onClick={() => onAvatarSelect(option.id)}
            >
              {option.emoji}
            </button>
          ))}
          <label className={`avatar-upload ${saving ? 'disabled' : ''}`}>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={saving}
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) onAvatarUpload(file)
              }}
            />
            <span aria-hidden="true">📷</span>
            <small>上传照片</small>
          </label>
        </div>
      )}
      {message && <p className="avatar-message" role="status">{message}</p>}
    </article>
  )
}

type SpecialWinCount =
  | 'shutoutWins'
  | 'shutoutLosses'
  | 'comebackWins'
  | 'comebackLosses'

function SpecialLeaderboard({
  title,
  countKey,
  players,
}: {
  title: string
  countKey: SpecialWinCount
  players: LeaderboardEntry[]
}) {
  const sortedPlayers = [...players]
    .filter((player) => player[countKey] > 0)
    .sort(
      (left, right) =>
        right[countKey] - left[countKey] ||
        left.name.localeCompare(right.name, 'zh-CN'),
    )
  const rankedPlayers: Array<{ player: LeaderboardEntry; rank: number }> = []
  let previousCount = -1
  let currentRank = 0

  for (const [index, player] of sortedPlayers.entries()) {
    if (player[countKey] !== previousCount) {
      currentRank = index + 1
      previousCount = player[countKey]
    }
    if (currentRank > 2) break
    rankedPlayers.push({ player, rank: currentRank })
  }

  return (
    <article className="special-ranking-card">
      <h3>{title}</h3>
      {rankedPlayers.length === 0 ? (
        <p className="special-ranking-empty">暂无记录</p>
      ) : (
        <ol className="special-ranking-list">
          {rankedPlayers.map(({ player, rank }) => (
            <li key={player.playerKey}>
              <span className="special-ranking-place">第 {rank} 名</span>
              <strong>{player.name}</strong>
              <span>{player[countKey]} 次</span>
            </li>
          ))}
        </ol>
      )}
    </article>
  )
}

function App() {
  const [data, setData] = useState<ScoreboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [leaderboardMode, setLeaderboardMode] = useState<LeaderboardMode>('winRate')
  const [formError, setFormError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [deletingMatchId, setDeletingMatchId] = useState('')
  const [deleteMatchError, setDeleteMatchError] = useState('')
  const [editingPlayerKey, setEditingPlayerKey] = useState('')
  const [savingAvatarKey, setSavingAvatarKey] = useState('')
  const [avatarMessage, setAvatarMessage] = useState('')
  const [previewPlayer, setPreviewPlayer] = useState<LeaderboardEntry | null>(null)
  const [form, setForm] = useState<MatchForm>(emptyForm)
  const avatarPreviewDialog = useRef<HTMLDialogElement>(null)

  const loadData = useCallback(async () => {
    try {
      setData(await fetchScoreboard())
    } catch (error) {
      setLoadError(errorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void fetchScoreboard()
      .then((result) => {
        if (active) {
          setData(result)
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(errorMessage(error))
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const dialog = avatarPreviewDialog.current
    if (previewPlayer && dialog && !dialog.open) {
      dialog.showModal()
    }
  }, [previewPlayer])

  function updateForm<K extends keyof MatchForm>(key: K, value: MatchForm[K]) {
    setForm((current) => ({ ...current, [key]: value }))
    setFormError('')
    setSuccessMessage('')
  }

  function updateSpecialRule(rule: 'isShutout' | 'isComeback', checked: boolean) {
    setForm((current) => ({
      ...current,
      isShutout: rule === 'isShutout' ? checked : checked ? false : current.isShutout,
      isComeback: rule === 'isComeback' ? checked : checked ? false : current.isComeback,
    }))
    setFormError('')
    setSuccessMessage('')
  }

  async function submitMatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (form.losingTeam === '') {
      setFormError('请选择本局输队。')
      return
    }
    setSaving(true)
    setFormError('')
    setSuccessMessage('')

    try {
      const response = await fetch('/api/matches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playedAt: form.playedAt,
          teamA: [form.teamAPlayerOne, form.teamAPlayerTwo],
          teamB: [form.teamBPlayerOne, form.teamBPlayerTwo],
          losingTeam: form.losingTeam,
          isShutout: form.isShutout,
          isComeback: form.isComeback,
        }),
      })

      if (!response.ok) {
        const result = (await response.json()) as { error?: string }
        throw new Error(result.error ?? '对局保存失败，请稍后重试。')
      }

      setForm(emptyForm())
      setSuccessMessage('这局已经记下，排行榜已更新。')
      setLoadError('')
      await loadData()
    } catch (error) {
      setFormError(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  async function deleteMatch(match: MatchRecord) {
    const teams = `${match.teamA.join('、')} vs ${match.teamB.join('、')}`
    if (!window.confirm(`确定删除 ${match.playedAt} 的对局（${teams}）吗？此操作无法撤销。`)) {
      return
    }

    setDeletingMatchId(match.id)
    setDeleteMatchError('')
    try {
      const response = await fetch(`/api/matches/${encodeURIComponent(match.id)}`, {
        method: 'DELETE',
      })
      if (!response.ok) {
        const result = (await response.json()) as { error?: string }
        throw new Error(result.error ?? '对局删除失败，请稍后重试。')
      }

      await loadData()
    } catch (error) {
      setDeleteMatchError(errorMessage(error))
    } finally {
      setDeletingMatchId('')
    }
  }

  async function updateAvatar(player: LeaderboardEntry, avatarId: AvatarId) {
    setSavingAvatarKey(player.playerKey)
    setAvatarMessage('')
    try {
      const response = await fetch('/api/players', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerKey: player.playerKey, avatarId, avatarUrl: null }),
      })
      if (!response.ok) {
        const result = (await response.json()) as { error?: string }
        throw new Error(result.error ?? '头像更新失败，请稍后重试。')
      }

      setAvatarMessage(`${player.name}的头像已更新。`)
      await loadData()
    } catch (error) {
      setAvatarMessage(errorMessage(error))
    } finally {
      setSavingAvatarKey('')
    }
  }

  async function resizeAvatar(file: File): Promise<string> {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('请选择 JPG、PNG 或 WebP 图片。')
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('照片不能超过 5MB。')
    }

    const source = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image()
      const objectUrl = URL.createObjectURL(file)
      image.onload = () => {
        URL.revokeObjectURL(objectUrl)
        resolve(image)
      }
      image.onerror = () => {
        URL.revokeObjectURL(objectUrl)
        reject(new Error('无法读取这张照片，请换一张图片。'))
      }
      image.src = objectUrl
    })

    const scale = Math.min(1, 256 / Math.max(source.naturalWidth, source.naturalHeight))
    const width = Math.max(1, Math.round(source.naturalWidth * scale))
    const height = Math.max(1, Math.round(source.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('当前浏览器无法处理照片。')
    context.drawImage(source, 0, 0, width, height)
    return canvas.toDataURL('image/jpeg', 0.82)
  }

  async function uploadAvatar(player: LeaderboardEntry, file: File) {
    setSavingAvatarKey(player.playerKey)
    setAvatarMessage('')
    try {
      const avatarUrl = await resizeAvatar(file)
      const response = await fetch('/api/players', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerKey: player.playerKey, avatarUrl }),
      })
      if (!response.ok) {
        const result = (await response.json()) as { error?: string }
        throw new Error(result.error ?? '照片上传失败，请稍后重试。')
      }

      setAvatarMessage(`${player.name}的照片头像已更新。`)
      await loadData()
    } catch (error) {
      setAvatarMessage(errorMessage(error))
    } finally {
      setSavingAvatarKey('')
    }
  }

  const players = data?.leaderboard ?? []
  const knownPlayerNames = players.map((player) => player.name)
  const matches = data?.matches ?? []
  const stats = data?.stats
  const rankedPlayers = [...players].sort((left, right) =>
    leaderboardMode === 'points'
      ? right.totalPoints - left.totalPoints ||
        right.winRate - left.winRate ||
        right.wins - left.wins ||
        right.games - left.games ||
        left.name.localeCompare(right.name, 'zh-CN')
      : right.winRate - left.winRate ||
        right.wins - left.wins ||
        right.games - left.games ||
        left.name.localeCompare(right.name, 'zh-CN'),
  )

  return (
    <div className="app-shell" id="home">
      <header className="site-header">
        <a className="brand" href="#home" aria-label="家里局首页">
          <span className="brand-mark" aria-hidden="true">掼</span>
          <span className="brand-copy">
            <strong>家里局</strong>
            <span>GUANDAN SCOREBOOK</span>
          </span>
        </a>
        <nav className="main-nav" aria-label="主导航">
          <a className="nav-link" href="#entry">记一局</a>
          <a className="nav-link" href="#leaderboard">排行榜</a>
          <a className="nav-link" href="#records">对局记录</a>
        </nav>
      </header>

      <main>
        <section className="welcome-panel" id="overview">
          <div className="welcome-copy">
            <span className="eyebrow"><span className="live-dot" /> 家庭共享记分本</span>
            <h1>好牌友，<br />每一局都记得。</h1>
            <p>记录每场对局的升级结果，<br className="desktop-break" />看看谁才是家里的常胜搭子。</p>
            <a className="primary-link" href="#entry">
              记录一局 <span aria-hidden="true">→</span>
            </a>
          </div>
          <div className="welcome-art" aria-hidden="true">
            <div className="card card-back"><span>♣</span></div>
            <div className="card card-middle"><span>♥</span><small>A</small></div>
            <div className="card card-front"><span>♠</span><small>7</small></div>
            <div className="art-caption">好手气<br />常相聚</div>
          </div>
          <div className="panel-spark spark-one" aria-hidden="true">✦</div>
          <div className="panel-spark spark-two" aria-hidden="true">✳</div>
        </section>

        <section className="stats-grid" aria-label="牌局统计">
          <article className="stat-card">
            <span className="stat-label">累计对局</span>
            <div className="stat-value">{stats?.games ?? (loading ? '…' : '—')}<span>场</span></div>
            <span className="stat-note">每一局，都是好回忆</span>
          </article>
          <article className="stat-card">
            <span className="stat-label">记分成员</span>
            <div className="stat-value">{stats?.players ?? (loading ? '…' : '—')}<span>位</span></div>
            <span className="stat-note">家里的牌友都在这里</span>
          </article>
          <article className="stat-card">
            <span className="stat-label">本月牌局</span>
            <div className="stat-value">{stats?.monthGames ?? (loading ? '…' : '—')}<span>场</span></div>
            <span className="stat-note">这个月的牌桌时光</span>
          </article>
        </section>

        {loadError && (
          <div className="load-error" role="alert">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => {
                setLoading(true)
                setLoadError('')
                void loadData()
              }}
            >
              重试
            </button>
          </div>
        )}

        <div className="content-grid">
          <section className="content-card leaderboard-card" id="leaderboard">
            <div className="section-heading">
              <div>
                <span className="section-kicker">BEST OF THE TABLE</span>
                <h2>家庭排行榜</h2>
              </div>
              <div className="ranking-switch" role="group" aria-label="排行榜排序方式">
                <button
                  type="button"
                  aria-pressed={leaderboardMode === 'winRate'}
                  onClick={() => setLeaderboardMode('winRate')}
                >
                  胜率榜
                </button>
                <button
                  type="button"
                  aria-pressed={leaderboardMode === 'points'}
                  onClick={() => setLeaderboardMode('points')}
                >
                  积分榜
                </button>
              </div>
            </div>
            <p className="section-description">按所选指标排序；胜率不计平局，积分为累计所得分数。</p>
            {loading ? (
              <div className="inline-state">正在读取共享记分数据…</div>
            ) : loadError ? (
              <div className="inline-state">排行榜暂不可用。</div>
            ) : players.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon cards-icon" aria-hidden="true">
                  <span>♠</span><span>♥</span>
                </div>
                <h3>牌桌还在等第一场</h3>
                <p>记下几局后，家人的胜率和战绩会显示在这里。</p>
                <a href="#entry">去记第一局 <span aria-hidden="true">→</span></a>
              </div>
            ) : (
              <div className="table-scroll">
                <table className="leaderboard-table">
                  <thead>
                    <tr>
                      <th scope="col">排名</th>
                      <th scope="col">牌友</th>
                      <th scope="col">胜率</th>
                      <th scope="col">积分</th>
                      <th scope="col">胜 / 平 / 负</th>
                      <th scope="col">对局</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankedPlayers.map((player, index) => (
                      <tr key={player.name}>
                        <td><span className={`rank-badge rank-${index + 1}`}>{index + 1}</span></td>
                        <td className="player-name">{player.name}</td>
                        <td className="win-rate">{player.winRate.toFixed(1)}%</td>
                        <td className="total-points">{player.totalPoints}</td>
                        <td>{player.wins} / {player.draws} / {player.losses}</td>
                        <td>{player.games}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="content-card records-card" id="records">
            <div className="section-heading">
              <div>
                <span className="section-kicker">AROUND THE TABLE</span>
                <h2>最近对局</h2>
              </div>
              <span className="record-count">{stats?.games ?? (loading ? '…' : '—')} 场</span>
            </div>
            {loading ? (
              <div className="inline-state">正在读取对局记录…</div>
            ) : loadError ? (
              <div className="inline-state">对局记录暂不可用。</div>
            ) : matches.length === 0 ? (
              <div className="record-empty">
                <span className="record-empty-mark" aria-hidden="true">♧</span>
                <div>
                  <strong>还没有对局记录</strong>
                  <p>下一场牌局，就从这里开始收藏。</p>
                </div>
              </div>
            ) : (
              <div className="match-list">
                {matches.slice(0, 5).map((match) => (
                  <MatchResult
                    key={match.id}
                    match={match}
                    deleting={deletingMatchId !== ''}
                    onDelete={() => void deleteMatch(match)}
                  />
                ))}
              </div>
            )}
            {deleteMatchError && <p className="match-delete-error" role="alert">{deleteMatchError}</p>}
            <div className="records-footer">
              <span>胜率 = 胜场 ÷（胜场 + 负场）</span>
              <span aria-hidden="true">✦</span>
            </div>
          </section>
        </div>

        <section className="content-card profiles-section">
          <div className="section-heading">
            <div>
              <span className="section-kicker">PLAYER PERSONALITIES</span>
              <h2>牌友画像</h2>
            </div>
            <span className="record-count">表情头像 · 自选</span>
          </div>
          <p className="section-description">
            光头榜与被剃光头榜、绝地反击榜与被绝地反击榜分别统计获胜方和落败方队员，展示各榜前两名；最佳搭档和“最损队友”需满足最低对局数后显示。
          </p>
          {loading ? (
            <div className="inline-state">正在整理牌友数据…</div>
          ) : loadError ? (
            <div className="inline-state">牌友数据暂不可用。</div>
          ) : players.length === 0 ? (
            <div className="profile-empty">记下对局后，这里会显示四类特殊榜单和牌友头像。</div>
          ) : (
            <>
              <div className="special-rankings">
                <SpecialLeaderboard
                  title="剃光头榜"
                  countKey="shutoutWins"
                  players={players}
                />
                <SpecialLeaderboard
                  title="被剃光头榜"
                  countKey="shutoutLosses"
                  players={players}
                />
                <SpecialLeaderboard
                  title="绝地反击榜"
                  countKey="comebackWins"
                  players={players}
                />
                <SpecialLeaderboard
                  title="被绝地反击榜"
                  countKey="comebackLosses"
                  players={players}
                />
              </div>
              <div className="player-cards">
                {players.map((player) => (
                  <PlayerCard
                    key={player.playerKey}
                    player={player}
                    editing={editingPlayerKey === player.playerKey}
                    saving={savingAvatarKey === player.playerKey}
                    message={avatarMessage && savingAvatarKey === '' && editingPlayerKey === player.playerKey ? avatarMessage : ''}
                    onEdit={() => {
                      setEditingPlayerKey((current) =>
                        current === player.playerKey ? '' : player.playerKey,
                      )
                      setAvatarMessage('')
                    }}
                    onAvatarSelect={(avatarId) => void updateAvatar(player, avatarId)}
                    onAvatarUpload={(file) => void uploadAvatar(player, file)}
                    onAvatarPreview={setPreviewPlayer}
                  />
                ))}
              </div>
            </>
          )}
        </section>

        <section className="content-card entry-card" id="entry">
          <div className="section-heading">
            <div>
              <span className="section-kicker">NEW GAME</span>
              <h2>记下这一局</h2>
            </div>
            <span className="period-pill">四人对局</span>
          </div>
          <p className="entry-intro">点选赢家，输家自动显示。普通胜局赢家记 +1 分，普通输局记 -1 分；光头或绝地反击时，赢家记 +2 分、输家记 -2 分。两项特殊规则不能同时选择。</p>

          <form className="match-form" onSubmit={submitMatch}>
            <label className="field-label date-field">
              对局日期
              <input
                type="date"
                required
                value={form.playedAt}
                onChange={(event) => updateForm('playedAt', event.target.value)}
              />
            </label>

            <div className="team-fields">
              <fieldset className="team-fieldset red-team">
                <legend><span className="team-dot red-dot" /> 红队成员</legend>
                <PlayerNamePicker
                  id="red-player-one"
                  label="红队第一位成员"
                  placeholder="第一位成员"
                  value={form.teamAPlayerOne}
                  options={knownPlayerNames}
                  onChange={(value) => updateForm('teamAPlayerOne', value)}
                />
                <PlayerNamePicker
                  id="red-player-two"
                  label="红队第二位成员"
                  placeholder="第二位成员"
                  value={form.teamAPlayerTwo}
                  options={knownPlayerNames}
                  onChange={(value) => updateForm('teamAPlayerTwo', value)}
                />
              </fieldset>

              <fieldset className="team-fieldset blue-team">
                <legend><span className="team-dot blue-dot" /> 蓝队成员</legend>
                <PlayerNamePicker
                  id="blue-player-one"
                  label="蓝队第一位成员"
                  placeholder="第一位成员"
                  value={form.teamBPlayerOne}
                  options={knownPlayerNames}
                  onChange={(value) => updateForm('teamBPlayerOne', value)}
                />
                <PlayerNamePicker
                  id="blue-player-two"
                  label="蓝队第二位成员"
                  placeholder="第二位成员"
                  value={form.teamBPlayerTwo}
                  options={knownPlayerNames}
                  onChange={(value) => updateForm('teamBPlayerTwo', value)}
                />
              </fieldset>
            </div>

            <div className="result-entry">
              <fieldset className="outcome-picker">
                <legend>本局结果</legend>
                <div className="outcome-columns">
                  <div className="outcome-column">
                    <span className="outcome-label">赢的队伍</span>
                    <div className="outcome-options">
                      <button
                        className={`outcome-option red-outcome ${form.losingTeam === 'B' ? 'selected' : ''}`}
                        type="button"
                        aria-pressed={form.losingTeam === 'B'}
                        onClick={() => updateForm('losingTeam', 'B')}
                      >
                        <span className="team-dot red-dot" aria-hidden="true" />
                        红队赢
                      </button>
                      <button
                        className={`outcome-option blue-outcome ${form.losingTeam === 'A' ? 'selected' : ''}`}
                        type="button"
                        aria-pressed={form.losingTeam === 'A'}
                        onClick={() => updateForm('losingTeam', 'A')}
                      >
                        <span className="team-dot blue-dot" aria-hidden="true" />
                        蓝队赢
                      </button>
                    </div>
                  </div>
                  <div className="outcome-column">
                    <span className="outcome-label">输的队伍</span>
                    <div className="loser-display" aria-live="polite">
                      {form.losingTeam === 'A'
                        ? '红队输'
                        : form.losingTeam === 'B'
                          ? '蓝队输'
                          : '选择赢家后自动显示'}
                    </div>
                  </div>
                </div>
              </fieldset>
              <div className="scoring-bonus-options" aria-label="特殊计分规则">
                <label className="shutout-field">
                  <input
                    type="checkbox"
                    checked={form.isShutout}
                    onChange={(event) => updateSpecialRule('isShutout', event.target.checked)}
                  />
                  <span>光头（赢家记 2 分）</span>
                </label>
                <label className="shutout-field">
                  <input
                    type="checkbox"
                    checked={form.isComeback}
                    onChange={(event) => updateSpecialRule('isComeback', event.target.checked)}
                  />
                  <span>绝地反击（赢家记 2 分）</span>
                </label>
              </div>
            </div>

            {formError && <p className="form-message error-message" role="alert">{formError}</p>}
            {successMessage && <p className="form-message success-message" role="status">{successMessage}</p>}
            <div className="form-footer">
              <span>公开记分板：所有访问者都能查看、记分和更改头像。</span>
              <button className="submit-button" type="submit" disabled={saving}>
                {saving ? '保存中…' : '保存本局'}
                {!saving && <span aria-hidden="true">→</span>}
              </button>
            </div>
          </form>
        </section>
      </main>

      <section className="content-card rules-section" aria-labelledby="rules-title">
        <div className="section-heading">
          <div>
            <span className="section-kicker">HOUSE RULES</span>
            <h2 id="rules-title">计分与判负规则</h2>
          </div>
          <span className="record-count">已确认 4 项</span>
        </div>
        <article className="house-rule">
          <span className="house-rule-mark" aria-hidden="true">✦</span>
          <div>
            <strong>输局扣分</strong>
            <p>普通输局记 -1 分；被剃光头或被绝地反击时输队记 -2 分。普通胜局赢家记 +1 分，特殊胜局赢家记 +2 分。</p>
          </div>
        </article>
        <article className="house-rule">
          <span className="house-rule-mark" aria-hidden="true">✦</span>
          <div>
            <strong>光头计 2 分</strong>
            <p>本局中，一方未取得胜利且级牌仍为 2 级时，获胜队记 +2 分，被剃光头的输队记 -2 分。</p>
          </div>
        </article>
        <article className="house-rule">
          <span className="house-rule-mark" aria-hidden="true">✦</span>
          <div>
            <strong>A3 判负规则</strong>
            <p>本局未能打出 A3 的一方，判定为本局负方。</p>
          </div>
        </article>
        <article className="house-rule">
          <span className="house-rule-mark" aria-hidden="true">✦</span>
          <div>
            <strong>绝地反击计 2 分</strong>
            <p>一方先升至 A 级后，另一方自 2 级起打并最终获胜时，获胜方记 +2 分，被绝地反击的输队记 -2 分。</p>
          </div>
        </article>
        <p className="rules-note">其他规则确定后再补充。</p>
      </section>

      <footer className="site-footer">
        <span>家里局 <span className="footer-dot">·</span> 把欢乐留在牌桌上</span>
        <span>公开访问 <span className="footer-dot">·</span> 请勿填写隐私信息</span>
      </footer>

      {previewPlayer && (
        <dialog
          ref={avatarPreviewDialog}
          className="avatar-preview-dialog"
          aria-labelledby="avatar-preview-title"
          onClose={() => setPreviewPlayer(null)}
        >
          <button
            className="avatar-preview-close"
            type="button"
            aria-label="关闭头像预览"
            onClick={() => avatarPreviewDialog.current?.close()}
          >
            ×
          </button>
          <div className="avatar-preview-image">
            {previewPlayer.avatarUrl ? (
              <img src={previewPlayer.avatarUrl} alt={`${previewPlayer.name}的头像`} />
            ) : (
              <span aria-hidden="true">
                {AVATARS.find((item) => item.id === previewPlayer.avatarId)?.emoji ?? AVATARS[0].emoji}
              </span>
            )}
          </div>
          <strong id="avatar-preview-title">{previewPlayer.name}</strong>
        </dialog>
      )}
    </div>
  )
}

export default App
