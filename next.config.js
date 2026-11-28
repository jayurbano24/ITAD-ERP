/** @type {import('next').NextConfig} */
const nextConfig = {
  // Configuración optimizada para Supabase y Vercel
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        port: '',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
  // Evitar errores de hidratación
  reactStrictMode: true,
  // OCR del recibo (tesseract + sharp) en Server Actions
  experimental: {
    serverComponentsExternalPackages: ['tesseract.js', 'sharp', 'pdf-parse', 'pdfjs-dist'],
    serverActions: {
      bodySizeLimit: '16mb',
    },
  },
  // Headers de seguridad (+ sin caché de chunks en desarrollo local)
  async headers() {
    const security = [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    ]

  if (process.env.NODE_ENV === 'development') {
      return [
        {
          source: '/_next/static/:path*',
          headers: [{ key: 'Cache-Control', value: 'no-store, must-revalidate' }],
        },
        { source: '/:path*', headers: security },
      ]
    }

    return [{ source: '/:path*', headers: security }]
  },
};

module.exports = nextConfig;

