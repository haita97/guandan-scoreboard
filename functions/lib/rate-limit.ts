export async function allowMatchWrite(
  db: D1Database,
  request: Request,
): Promise<boolean> {
  const address = request.headers.get('CF-Connecting-IP') ?? 'local'
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(address),
  )
  const ipHash = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
  const now = Math.floor(Date.now() / 1000)
  const recentAttempts = await db
    .prepare(
      'SELECT COUNT(*) AS count FROM write_attempts WHERE ip_hash = ? AND created_at > ?',
    )
    .bind(ipHash, now - 60)
    .first<{ count: number }>()

  if ((recentAttempts?.count ?? 0) >= 10) {
    return false
  }

  await db.batch([
    db.prepare('DELETE FROM write_attempts WHERE created_at < ?').bind(now - 86400),
    db.prepare('INSERT INTO write_attempts (ip_hash, created_at) VALUES (?, ?)').bind(
      ipHash,
      now,
    ),
  ])
  return true
}
