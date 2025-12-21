import type { SelectUser } from '~/server/database/schema/users'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import handler from '~/server/api/tickets/payment/success.post'
import signinHandler from '~/server/api/auth/signin.post'
import { getTestUsers } from '~/server/database/seed/users'
import { useDrizzle } from '~/server/utils/useDrizzle'
import { useTest } from '~/tests/utils/useTest'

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
  const { createMockEvent } = useTest()
  const { userUser, notHashedPassword } = await getTestUsers(db)

  const signinEvent = createMockEvent({
    email: userUser?.email,
    password: notHashedPassword,
  }, {}, 'POST')

  const res = await signinHandler(signinEvent)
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
      
      expect.fail('Should have thrown 404 error')
    }
    catch (error: any) {
      expect(error.statusCode || error.cause?.statusCode).toBe(404)
      expect(error.message || error.cause?.message).toBe('Ticket non trouvé')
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
      
      expect.fail('Should have thrown 404 error')
    }
    catch (error: any) {
      expect(error.statusCode || error.cause?.statusCode).toBe(404)
      expect(error.message || error.cause?.message).toBe('Utilisateur non trouvé')
    }
  })
})