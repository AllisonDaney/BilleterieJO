import type { SelectUser } from '~/server/database/schema/users'
import { randomUUID, createHash, randomBytes } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import * as jose from 'jose'
import { eq } from 'drizzle-orm'
import handler from '~/server/api/tickets/verify.get'
import signinHandler from '~/server/api/auth/signin.post'
import { getTestUsers } from '~/server/database/seed/users'
import { useDrizzle } from '~/server/utils/useDrizzle'
import { useTest } from '~/tests/utils/useTest'
import { usersTickets } from '~/server/database/schema/users_tickets'

let user: SelectUser
let userTicket: any

function getJwtSecret() {
  return process.env.NUXT_JWT_SECRET || 'test-jwt-secret-key-minimum-32-chars'
}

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

  // Get or create a user ticket
  userTicket = await db.query.usersTickets.findFirst({
    where: (usersTickets, { eq }) => eq(usersTickets.userId, user.id),
  })

  // If no ticket exists, create one
  if (!userTicket) {
    const ticket = await db.query.tickets.findFirst()
    if (ticket) {
      const userSecurityKey = user.securityKey || ''
      const ticketKey = randomBytes(32).toString('hex')
      const timestamp = Date.now()
      const data = `${userSecurityKey}:${ticketKey}:${user.id}:${ticket.id}:${timestamp}`
      const ticketSecurityKey = createHash('sha256').update(data).digest('hex')

      const [createdTicket] = await db.insert(usersTickets).values({
        userId: user.id,
        ticketId: ticket.id,
        qrCodeUrl: 'https://example.com/qr-test.png',
        securityKey: ticketSecurityKey,
        timestamp: new Date(timestamp),
        isUsed: false,
      }).returning()

      userTicket = createdTicket
    }
  }
})

async function generateTicketToken(userId: string, ticketId: string, timestamp: number, hash: string) {
  const payload = { userId, ticketId, timestamp, hash }
  return await new jose.SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .sign(new TextEncoder().encode(getJwtSecret()))
}

describe('GET /api/tickets/verify', () => {
  const { createMockEvent } = useTest()

  it('should return error if no token', async () => {
    const event = createMockEvent({}, {}, 'GET', {}, {})
    const res = await handler(event)

    expect(res.error).toBe(true)
    expect(res.message).toBe("Le ticket n'est pas valide")
    expect(res.description).toBe("Aucun code de ticket n'a été fourni.")
  })

  it('should return error if token is invalid', async () => {
    const event = createMockEvent({}, {}, 'GET', {}, { token: 'invalid-token' })
    const res = await handler(event)

    expect(res.error).toBe(true)
    expect(res.message).toBe("Le ticket n'est pas valide")
    expect(res.description).toBe('Le code fourni est incorrect ou a expiré.')
  })

  it('should return error if ticket does not exist in database', async () => {
    const fakeToken = await generateTicketToken(
      randomUUID(),
      randomUUID(),
      Date.now(),
      'fake-hash',
    )

    const event = createMockEvent({}, {}, 'GET', {}, { token: fakeToken })
    const res = await handler(event)

    expect(res.error).toBe(true)
    expect(res.message).toBe("Le ticket n'est pas valide")
    expect(res.description).toBe("Ce ticket n'existe pas ou ne correspond pas à nos enregistrements.")
  })

  it('should return error if ticket is already used', async () => {
    const { db } = useDrizzle()

    // Mark ticket as used
    await db.update(usersTickets)
      .set({ isUsed: true })
      .where(eq(usersTickets.id, userTicket.id))

    const validToken = await generateTicketToken(
      userTicket.userId,
      userTicket.ticketId,
      new Date(userTicket.timestamp).getTime(),
      userTicket.securityKey,
    )

    const event = createMockEvent({}, {}, 'GET', {}, { token: validToken })
    const res = await handler(event)

    expect(res.error).toBe(true)
    expect(res.message).toBe("Le ticket n'est pas valide")
    expect(res.description).toBe('Ce ticket a déjà été utilisé.')
  })

  it('should verify ticket successfully and mark it as used', async () => {
    const { db } = useDrizzle()

    // Make sure ticket is not used
    await db.update(usersTickets)
      .set({ isUsed: false })
      .where(eq(usersTickets.id, userTicket.id))

    const validToken = await generateTicketToken(
      userTicket.userId,
      userTicket.ticketId,
      new Date(userTicket.timestamp).getTime(),
      userTicket.securityKey,
    )

    const event = createMockEvent({}, {}, 'GET', {}, { token: validToken })
    const res = await handler(event)

    expect(res.error).toBe(false)
    expect(res.message).toBe('Le ticket est valide')
    expect(res.description).toBe('Bienvenue ! Ce ticket a bien été vérifié et marqué comme utilisé.')

    // Verify ticket was marked as used
    const updatedTicket = await db.query.usersTickets.findFirst({
      where: (usersTickets, { eq }) => eq(usersTickets.id, userTicket.id),
    })
    expect(updatedTicket?.isUsed).toBe(true)
  })
})