import type { SelectUser } from '~/server/database/schema/users'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { $fetch, setup } from '@nuxt/test-utils/e2e'
import handler from '~/server/api/tickets/payment/index.post'
import { getTestUsers } from '~/server/database/seed/users'
import { useDrizzle } from '~/server/utils/useDrizzle'
import { useTest } from '~/tests/utils/useTest'
import 'dotenv/config'

vi.mock('stripe', () => {
  return {
    default: vi.fn().mockImplementation(() => ({
      products: {
        retrieve: vi.fn().mockResolvedValue({
          id: 'prod_test',
          default_price: 'price_test',
        }),
      },
      checkout: {
        sessions: {
          create: vi.fn().mockResolvedValue({
            id: 'cs_test_123',
            url: 'https://checkout.stripe.com/pay/cs_test_123',
          }),
        },
      },
    })),
  }
})

let user: SelectUser

beforeAll(async () => {
  const { db } = useDrizzle()

  await setup({
    host: process.env.NUXT_PROJECT_URL,
  })

  const { userUser, notHashedPassword } = await getTestUsers(db)

  const res = await $fetch('/api/auth/signin', {
    method: 'POST',
    body: {
      email: userUser?.email,
      password: notHashedPassword,
    },
  })

  user = res.user as SelectUser
})

describe('POST /api/tickets/payment', () => {
  const { createMockEvent } = useTest()

  it('should create stripe session successfully', async () => {
    const { db } = useDrizzle()
    const ticket = await db.query.tickets.findFirst()

    if (!ticket) {
      console.warn('Skipping test: no ticket available')
      return
    }

    const event = createMockEvent({
      id: ticket.id,
    }, {
      auth: {
        userId: user.id,
      },
    }, 'POST')

    const result = await handler(event)

    expect(result).toHaveProperty('id')
    expect(result.id).toBe('cs_test_123')
  })
})
