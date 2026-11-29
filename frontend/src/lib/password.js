/**
 * The same password rules as the server (backend/app/security.py), checked live while typing.
 * Returns the list of rules that are NOT met. The page only shows those, in red.
 */
const COMMON = new Set([
  'password', 'password1', 'password123', '12345678', '123456789', '1234567890', 'qwerty123',
  'azerty123', 'iloveyou', 'admin123', 'welcome1', 'abc12345', 'motdepasse', 'aui12345',
  'alakhawayn', 'ifrane123', 'morocco123', 'maroc123', 'p@ssw0rd', 'passw0rd', 'qwertyuiop',
])

export function passwordProblems(password, email = '', fullName = '') {
  const problems = []
  if (password.length < 8) problems.push('length')
  if (password.length > 100) problems.push('tooLong')
  if (!/[A-Za-zÀ-ɏ؀-ۿ]/.test(password)) problems.push('letter')
  if (!/\d/.test(password)) problems.push('number')
  if (!/[^\w\s]|_/.test(password)) problems.push('symbol')
  if (password !== password.trim()) problems.push('spaces')
  const lower = password.toLowerCase()
  if (COMMON.has(lower) || /^(.)\1{7,}$/.test(lower)) problems.push('common')
  const userPart = email.includes('@') ? email.split('@')[0].toLowerCase() : ''
  const nameParts = fullName.toLowerCase().split(/[\s.\-_]+/).filter((p) => p.length >= 3)
  if ((userPart.length >= 3 && lower.includes(userPart)) || nameParts.some((p) => lower.includes(p))) problems.push('personal')
  return problems
}
