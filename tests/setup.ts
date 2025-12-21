// tests/setup.ts
import { vi } from 'vitest'

// Mock global de useRuntimeConfig
vi.stubGlobal('useRuntimeConfig', () => ({
  private: {
    NUXT_JWT_SECRET: process.env.NUXT_JWT_SECRET || 'test-jwt-secret-key-minimum-32-chars',
    CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud',
    CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || 'test-key',
    CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || 'test-secret',
  },
  public: {}
}))

// Mock h3
vi.mock('h3', async () => {
  const actual = await vi.importActual<any>('h3')
  return {
    ...actual,
    getRouterParam: (event: any, name: string) => {
      return event?.__routerParams?.[name]
    },
    getQuery: (event: any) => {
      const url = event?.req?.url || ''
      const searchParams = new URLSearchParams(url.split('?')[1])
      const query: Record<string, string> = {}
      for (const [key, value] of searchParams.entries()) {
        query[key] = value
      }
      return query
    },
    readBody: (event: any) => Promise.resolve(event.body),
  }
})