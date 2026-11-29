export const AVATARS = [
  { id: 'panda', emoji: '🐼', label: '熊猫' },
  { id: 'fox', emoji: '🦊', label: '狐狸' },
  { id: 'tiger', emoji: '🐯', label: '老虎' },
  { id: 'rabbit', emoji: '🐰', label: '兔子' },
  { id: 'dragon', emoji: '🐲', label: '小龙' },
  { id: 'bear', emoji: '🐻', label: '小熊' },
  { id: 'cat', emoji: '🐱', label: '猫咪' },
  { id: 'turtle', emoji: '🐢', label: '乌龟' },
  { id: 'sun', emoji: '🌞', label: '太阳' },
  { id: 'orange', emoji: '🍊', label: '橘子' },
  { id: 'rocket', emoji: '🚀', label: '火箭' },
  { id: 'mahjong', emoji: '🀄', label: '麻将' },
] as const

export type AvatarId = (typeof AVATARS)[number]['id']

export function isAvatarId(value: unknown): value is AvatarId {
  return AVATARS.some((avatar) => avatar.id === value)
}
