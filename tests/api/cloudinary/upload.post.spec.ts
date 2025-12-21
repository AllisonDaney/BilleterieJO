import { describe, expect, it, vi, beforeEach } from 'vitest'
import handler from '~/server/api/cloudinary/upload.post'
import { useTest } from '~/tests/utils/useTest'
import 'dotenv/config'

vi.mock('h3', async () => {
  const actual = await vi.importActual<typeof import('h3')>('h3')
  return {
    ...actual,
    readBody: (event: any) => Promise.resolve(event.body),
  }
})

vi.mock('ofetch', () => ({
  ofetch: vi.fn(),
}))

describe('POST /api/cloudinary/upload', () => {
  const { createMockEvent } = useTest()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should upload file to Cloudinary and return secure URL', async () => {
    const mockSecureUrl = 'https://res.cloudinary.com/test/image/upload/v123456/test-folder/test-image.jpg'

    const { ofetch } = await import('ofetch')
    vi.mocked(ofetch).mockResolvedValue({
      secure_url: mockSecureUrl,
    })

    const event = createMockEvent({
      file: 'data:image/png;base64,iVBORw0KGgoAAAANS...',
      folder: 'test-folder',
      publicId: 'test-image',
    }, {}, 'POST')

    const result = await handler(event)

    expect(result).toHaveProperty('url', mockSecureUrl)
    expect(ofetch).toHaveBeenCalledOnce()

    const callArgs = vi.mocked(ofetch).mock.calls[0]
    expect(callArgs[0]).toContain('api.cloudinary.com')
    expect(callArgs[1]?.method).toBe('POST')
    expect(callArgs[1]?.headers).toHaveProperty('Content-Type', 'application/x-www-form-urlencoded')
  })

  it('should include required Cloudinary parameters in request', async () => {
    const { ofetch } = await import('ofetch')
    vi.mocked(ofetch).mockResolvedValue({
      secure_url: 'https://res.cloudinary.com/test/image.jpg',
    })

    const event = createMockEvent({
      file: 'data:image/png;base64,test',
      folder: 'my-folder',
      publicId: 'my-image',
    }, {}, 'POST')

    await handler(event)

    const callArgs = vi.mocked(ofetch).mock.calls[0]
    const body = callArgs[1]?.body as string

    expect(body).toContain('file=data%3Aimage')
    expect(body).toContain('folder=my-folder')
    expect(body).toContain('public_id=my-image')
    expect(body).toContain('api_key=')
    expect(body).toContain('timestamp=')
    expect(body).toContain('signature=')
  })
})
