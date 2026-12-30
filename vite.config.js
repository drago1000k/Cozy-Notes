/* global process */
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function sanitizeEnvValue(value) {
  if (typeof value !== 'string') return ''
  return value.trim().replace(/^["']|["']$/g, '').trim()
}

function localApiMiddleware() {
  return {
    name: 'local-api-middleware',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      for (const key of [
        'RESEND_API_KEY',
        'REPORT_TO_EMAIL',
        'REPORT_FROM_EMAIL',
        'CLOUDINARY_CLOUD_NAME',
        'VITE_CLOUDINARY_CLOUD_NAME',
        'CLOUDINARY_API_KEY',
        'CLOUDINARY_API_SECRET',
        'FIREBASE_PROJECT_ID',
        'VITE_FIREBASE_PROJECT_ID',
        'TURNSTILE_SECRET_KEY',
        'GMAIL_USER',
        'GMAIL_APP_PASSWORD',
        'OTP_SIGNING_SECRET',
      ]) {
        const cleaned = sanitizeEnvValue(env[key])
        if (cleaned && !process.env[key]) {
          process.env[key] = cleaned
        }
      }

      const routes = {
        '/api/delete-image': 'api/delete-image.js',
        '/api/report': 'api/report.js',
        '/api/verify-turnstile': 'api/verify-turnstile.js',
        '/api/send-signup-code': 'api/send-signup-code.js',
        '/api/verify-signup-code': 'api/verify-signup-code.js',
      }

      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url || '').split('?')[0]
        const relativeTarget = routes[pathname]
        if (!relativeTarget) {
          return next()
        }

        try {
          const fileUrl = pathToFileURL(path.resolve(process.cwd(), relativeTarget)).href
          const mod = await import(fileUrl)
          const handler = mod.default

          let rawBody = ''
          for await (const chunk of req) {
            rawBody += chunk
          }

          const contentType = req.headers['content-type'] || ''
          if (contentType.includes('application/json')) {
            try {
              req.body = rawBody ? JSON.parse(rawBody) : {}
            } catch {
              req.body = rawBody
            }
          } else {
            req.body = rawBody
          }

          const wrappedRes = {
            setHeader: (k, v) => res.setHeader(k, v),
            getHeader: (k) => res.getHeader(k),
            status: (code) => {
              res.statusCode = code
              return wrappedRes
            },
            json: (data) => {
              if (!res.headersSent) res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify(data))
            },
            send: (data) => {
              if (typeof data === 'object' && data !== null) {
                if (!res.headersSent) res.setHeader('Content-Type', 'application/json')
                res.end(JSON.stringify(data))
              } else {
                res.end(data ?? '')
              }
            },
            end: (data) => res.end(data),
          }

          await handler(req, wrappedRes)
        } catch (err) {
          console.error('[local-api-middleware]', pathname, err)
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Local API handler error.', detail: err?.message }))
          }
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    localApiMiddleware(),
  ],
})