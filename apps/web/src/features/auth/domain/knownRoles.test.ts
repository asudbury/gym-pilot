import type { User } from '@gym-pilot/types'
import { describe, expect, it } from 'vitest'
import type { AuthUser } from './authTypes'
import { keepKnownRoles } from './knownRoles'

const makeUser = (id: string, role: 'admin' | 'client') =>
  ({ id, name: id, slug: id, role, roles: [role] }) as AuthUser

describe('keepKnownRoles', () => {
  const current = makeUser('u1', 'admin')
  const next = makeUser('u1', 'client')

  it('keeps the known roles while the user list is loading', () => {
    expect(keepKnownRoles(next, current, []).roles).toEqual(['admin'])
  })

  it('uses the new roles once the user is in the list', () => {
    const users = [{ id: 'u1' } as User]
    expect(keepKnownRoles(next, current, users).roles).toEqual(['client'])
  })

  it("never carries over another user's roles", () => {
    const other = makeUser('u2', 'admin')
    expect(keepKnownRoles(next, other, []).roles).toEqual(['client'])
    expect(keepKnownRoles(next, null, []).roles).toEqual(['client'])
  })
})
