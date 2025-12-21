import type { SelectUser } from '~/server/database/schema/users'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { $fetch, setup } from '@nuxt/test-utils/e2e'
import { randomUUID } from 'node:crypto'
import handler from '~/server/api/tickets/payment/success.post'
import { getTestUsers } from '~/server/database/seed/users'
import { useDrizzle } from '~/server/utils/useDrizzle'
import { useTest } from '~/tests/utils/useTest'
import 'dotenv/config'

vi.mock('~/server/utils/useQRCode', () => ({
  useQRCode: () => ({
    generateQRCodeWithUrl: vi.fn().mockResolvedValue('data:image/png;base64,test'),
  }),
}))

vi.mock('~/server/utils/useCloudinary', () => ({
  useCloudinary: () => ({
    uploadFile: vi.fn().mockResolvedValue('https://res.cloudinary.com/test/qr-code.png'),
  }),
}))

vi.mock('~/server/utils/useEmail', () => ({
  useEmail: () => ({
    sendEmail: vi.fn().mockResolvedValue({ success: true }),
  }),
}))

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

describe('POST /api/tickets/payment/success', () => {
  const { createMockEvent } = useTest()

  it('should return 404 if ticket not found', async () => {
    try {
      const event = createMockEvent({
        ticketId: randomUUID(),
        userId: user.id,
      }, {}, 'POST')

      await handler(event)
    }
    catch (error: any) {
      expect(error.statusCode).toBe(404)
      expect(error.message).toBe('Ticket non trouvé')
    }
  })

  it('should return 404 if user not found', async () => {
    const { db } = useDrizzle()
    const ticket = await db.query.tickets.findFirst()

    if (!ticket) {
      console.warn('Skipping test: no ticket available')
      return
    }

    try {
      const event = createMockEvent({
        ticketId: ticket.id,
        userId: randomUUID(),
      }, {}, 'POST')

      await handler(event)
    }
    catch (error: any) {
      expect(error.statusCode).toBe(404)
      expect(error.message).toBe('Utilisateur non trouvé')
    }
  })
})
