import { describe, expect, it } from 'vitest'
import handler from '~/server/api/auth/signup.post'
import { useTest } from '~/tests/utils/useTest'

describe('POST /api/auth/signup', () => {
  const { createMockEvent } = useTest()

  it('should register a new user and return success message', async () => {
    const randomEmail = `user_${Math.random().toString(36).substring(2, 8)}@example.com`
    
    const event = createMockEvent({
      firstname: 'John',
      lastname: 'Doe',
      email: randomEmail,
      password: 'Password123!',
      confirmPassword: 'Password123!',
    }, {}, 'POST')

    const res = await handler(event)

    expect(res).toHaveProperty('statusCode', 200)
    expect(res).toHaveProperty('message', 'Inscription réussie.')
  })

  it('should fail if the email is already taken', async () => {
    const reusedEmail = `taken_${Math.random().toString(36).substring(2, 8)}@example.com`
    
    const firstEvent = createMockEvent({
      firstname: 'Alice',
      lastname: 'Dupont',
      email: reusedEmail,
      password: 'SecurePass456!',
      confirmPassword: 'SecurePass456!',
    }, {}, 'POST')
    
    await handler(firstEvent)

    try {
      const secondEvent = createMockEvent({
        firstname: 'John',
        lastname: 'Doe',
        email: reusedEmail,
        password: 'Password123!',
        confirmPassword: 'Password123!',
      }, {}, 'POST')

      await handler(secondEvent)
      
      expect.fail('Should have thrown an error for duplicate email')
    }
    catch (error: any) {
      expect(error.cause).toBeDefined()
      expect(error.cause.statusCode).toBe(400)
      expect(error.cause.message).toBe('Cette adresse email est déjà utilisée.')
    }
  })

  it('should return 400 if the form is invalid', async () => {
    try {
      const event = createMockEvent({
        firstname: '',
        lastname: '',
        email: 'not-an-email',
        password: 'short',
        confirmPassword: 'not-matching',
      }, {}, 'POST')

      await handler(event)
      
      expect.fail('Should have thrown an error for invalid form')
    }
    catch (error: any) {
      expect(error.cause).toBeDefined()
      expect(error.cause.statusCode).toBe(400)
      expect(error.cause.message).toBe('Les informations sont invalides.')
    }
  })
})