import 'dotenv/config'
import express      from 'express'
import helmet       from 'helmet'
import cors         from 'cors'
import morgan       from 'morgan'
import compression  from 'compression'

import { env }                       from './config/env'
import { globalRateLimit }           from './middleware/rateLimit'
import { maintenanceModeMiddleware }  from './middleware/maintenanceMode'
import { errorHandler }              from './middleware/errorHandler'

// ── Auth ──────────────────────────────────────────────────────────────────────
import { authRouter }       from './modules/auth/auth.router'
import { adminAuthRouter }  from './modules/admin-auth/admin-auth.router'

// ── Store (Phase 2) ───────────────────────────────────────────────────────────
import { productsRouter, adminProductsRouter } from './modules/products/products.router'
import { categoriesRouter }  from './modules/categories/categories.router'
import { cartRouter }        from './modules/cart/cart.router'
import { ordersRouter }      from './modules/orders/orders.router'
import { accountRouter }     from './modules/account/account.router'
import { bannersRouter }     from './modules/banners/banners.router'
import { settingsRouter }    from './modules/settings/settings.router'
import { couponsRouter }     from './modules/coupons/coupons.router'

// ── Admin (Phase 3) ───────────────────────────────────────────────────────────
import { adminOrdersRouter }   from './modules/orders/admin-orders.router'
import { brandsRouter }        from './modules/brands/brands.router'
import { customersRouter }     from './modules/customers/customers.router'
import { analyticsRouter }     from './modules/analytics/analytics.router'
import { adminUsersRouter }    from './modules/admin-users/admin-users.router'
import { notificationsRouter } from './modules/notifications/notifications.router'
import { auditRouter }         from './modules/audit/audit.router'
import { inventoryRouter }     from './modules/inventory/inventory.router'
import { uploadRouter }        from './modules/upload/upload.router'

export function createApp() {
  const app = express()

  app.set('trust proxy', 1)

  // Security
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))

  // CORS
  const allowedOrigins = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean)

  app.use(cors({
    origin: (origin, cb) => {
      // بدون origin = curl / server-to-server → مسموح
      if (!origin) return cb(null, true)
      // في الـ allowed list
      if (allowedOrigins.includes(origin)) return cb(null, true)
      // أي subdomain على vercel.app → مسموح (للـ preview deployments)
      if (origin.endsWith('.vercel.app')) return cb(null, true)
      cb(new Error(`CORS: ${origin} not allowed`))
    },
    credentials:    true,
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge:         86400,
  }))

  // Body + compression
  app.use(express.json({ limit: '10mb' }))
  app.use(express.urlencoded({ extended: true, limit: '10mb' }))
  app.use(compression())

  // Logging
  if (env.NODE_ENV !== 'test') {
    app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'))
  }

  // Rate limiting
  app.use(globalRateLimit)

  // Maintenance mode
  app.use(maintenanceModeMiddleware)

  // Health check
  app.get('/health', (_, res) => res.json({
    status:    'ok',
    timestamp: new Date().toISOString(),
    env:       env.NODE_ENV,
  }))

  // ── Store routes ───────────────────────────────────────────────────────────
  app.use('/api/auth',       authRouter)
  app.use('/api/products',   productsRouter)
  app.use('/api/categories', categoriesRouter)
  app.use('/api/cart',       cartRouter)
  app.use('/api/orders',     ordersRouter)
  app.use('/api/account',    accountRouter)
  app.use('/api/banners',    bannersRouter)
  app.use('/api/settings',   settingsRouter)
  app.use('/api/coupons',    couponsRouter)
  app.use('/api/brands',     brandsRouter)

  // ── Admin routes ───────────────────────────────────────────────────────────
  app.use('/api/admin/auth',          adminAuthRouter)
  app.use('/api/admin/products',      adminProductsRouter)
  app.use('/api/admin/categories',    categoriesRouter)
  app.use('/api/admin/brands',        brandsRouter)
  app.use('/api/admin/orders',        adminOrdersRouter)
  app.use('/api/admin/customers',     customersRouter)
  app.use('/api/admin/analytics',     analyticsRouter)
  app.use('/api/admin/banners',       bannersRouter)
  app.use('/api/admin/settings',      settingsRouter)
  app.use('/api/admin/coupons',       couponsRouter)
  app.use('/api/admin/users',         adminUsersRouter)
  app.use('/api/admin/notifications', notificationsRouter)
  app.use('/api/admin/audit-log',     auditRouter)
  app.use('/api/admin/inventory',     inventoryRouter)
  app.use('/api/admin/upload',        uploadRouter)

  // 404
  app.use((req, res) => res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: `${req.method} ${req.path} غير موجود` }
  }))

  // Error handler
  app.use(errorHandler)

  return app
}
