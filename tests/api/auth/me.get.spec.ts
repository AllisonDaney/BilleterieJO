import type { SelectUser } from '~/server/database/schema/users'
import crypto from 'node:crypto'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import handler from '~/server/api/auth/me.get'
import signinHandler from '~/server/api/auth/signin.post'
import { getTestUsers } from '~/server/database/seed/users'
import { useDrizzle } from '~/server/utils/useDrizzle'
import { useTest } from '~/tests/utils/useTest'

let user: SelectUser

beforeAll(async () => {
  const { db } = useDrizzle()
  const { createMockEvent } = useTest()
  const { userUser, notHashedPassword } = await getTestUsers(db)

  const signinEvent = createMockEvent({
    email: userUser?.email,
    password: notHashedPassword,
  }, {}, 'POST')

  const res = await signinHandler(signinEvent)
  user = res.user as SelectUser
})

describe('GET /api/auth/me', () => {
  const { createMockEvent } = useTest()

  it('should return the current authenticated user without password or securityKey', async () => {
    const event = createMockEvent({}, {
      auth: {
        userId: user.id,
      },
    })

    const res = await handler(event)
    const userResponse = res.user as SelectUser

    expect(res.statusCode).toBe(200)
    expect(userResponse).toBeDefined()
    expect(userResponse).not.toHaveProperty('password')
    expect(userResponse).not.toHaveProperty('securityKey')
    expect(userResponse).toHaveProperty('email')
    expect(userResponse).toHaveProperty('firstname')
    expect(userResponse).toHaveProperty('lastname')
    expect(userResponse?.role).toBeDefined()
    expect(userResponse?.role).toHaveProperty('name')
    expect(userResponse?.role).toHaveProperty('slug')
  })

  it('should return 401 if token is missing', async () => {
    try {
      const event = {
        context: {
          auth: {
            userId: crypto.randomUUID(),
          },
        },
        waitUntil: vi.fn(),
      } as any

      await handler(event)
      
      expect.fail('Should have thrown 401 error')
    }
    catch (error: any) {
      expect(error.statusCode).toBe(401)
    }
  })
})