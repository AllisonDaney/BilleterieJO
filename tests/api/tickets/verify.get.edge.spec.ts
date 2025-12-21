import { describe, expect, it, vi } from 'vitest'
import { useTest } from '~/tests/utils/useTest'
import 'dotenv/config'

vi.mock('jose', () => ({
  jwtVerify: vi.fn().mockResolvedValue({}),
  decodeJwt: vi.fn().mockReturnValue(null),
}))

describe('gET /api/tickets/verify - Edge cases', () => {
  const { createMockEvent } = useTest()

  it('should return error if decoded token is null', async () => {
    const handler = (await import('~/server/api/tickets/verify.get')).default

    const event = createMockEvent({}, {}, 'GET', {}, { token: 'some-token' })
    const res = await handler(event)

    expect(res.error).toBe(true)
    expect(res.message).toBe("Le ticket n'est pas valide")
    expect(res.description).toBe('Impossible de lire les informations du ticket.')
  })
})
