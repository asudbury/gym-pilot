import { describe, expect, it } from 'vitest'
import { validateNewPassword } from './newPasswordValidation'

const allRulesMet = { length: true, lower: true, upper: true }

describe('validateNewPassword', () => {
  it('refuses short passwords and clears both fields', () => {
    expect(validateNewPassword('short', 'short', allRulesMet)).toEqual({
      message: 'Password must be at least 8 characters long.',
      clearPassword: true,
    })
  })

  it('refuses passwords that break a rule but keeps the password', () => {
    expect(
      validateNewPassword('longenough', 'longenough', {
        ...allRulesMet,
        upper: false,
      }),
    ).toEqual({
      message: 'Your password does not meet the required criteria.',
      clearPassword: false,
    })
  })

  it('refuses a confirmation that does not match', () => {
    expect(
      validateNewPassword('LongEnough1!', 'LongEnough2!', allRulesMet)?.message,
    ).toBe('The passwords do not match.')
  })

  it('accepts a valid, confirmed password', () => {
    expect(
      validateNewPassword('LongEnough1!', 'LongEnough1!', allRulesMet),
    ).toBeNull()
  })
})
